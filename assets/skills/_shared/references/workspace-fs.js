import { lstat, mkdir, readFile, readdir, realpath, rename, stat, writeFile } from "node:fs/promises"
import path from "node:path"

const DEFAULT_DIRECTORY = "openspec"
const WORKSPACE_MARKER = Symbol("OpenSpec workspace filesystem")

export function normalizeWorkspaceDirectory(value) {
  const configuredDirectory = typeof value === "string" ? value.trim() : ""
  const directory = configuredDirectory || DEFAULT_DIRECTORY
  const segments = directory.split(/[\\/]/)

  if (
    path.isAbsolute(directory) ||
    path.win32.isAbsolute(directory) ||
    path.win32.parse(directory).root !== "" ||
    segments.includes("..") ||
    directory.includes("\0")
  ) {
    throw new Error("OpenSpec directory 必须是项目内的相对路径")
  }

  return directory
}

export async function createWorkspaceFilesystem(projectDir, directoryValue) {
  const directory = normalizeWorkspaceDirectory(directoryValue)
  const projectRoot = await realpath(path.resolve(projectDir))

  return Object.freeze({
    [WORKSPACE_MARKER]: true,
    directory,
    projectRoot,
  })
}

export function isWorkspaceFilesystem(value) {
  return Boolean(value && value[WORKSPACE_MARKER] === true)
}

function resolveProjectPath(workspace, targetPath) {
  const absolutePath = path.isAbsolute(targetPath)
    ? path.resolve(targetPath)
    : path.resolve(workspace.projectRoot, targetPath)
  const relativePath = path.relative(workspace.projectRoot, absolutePath)
  if (relativePath === ".." || relativePath.startsWith(`..${path.sep}`) || path.isAbsolute(relativePath)) {
    throw new Error(`OpenSpec 路径超出项目目录：${relativePath}`)
  }

  return { absolutePath, relativePath }
}

async function lstatOrNull(filePath) {
  try {
    return await lstat(filePath)
  } catch (error) {
    if (error && error.code === "ENOENT") return null
    throw error
  }
}

function throwSymlinkError(relativePath) {
  const displayPath = relativePath.split(path.sep).join("/") || "."
  throw new Error(`OpenSpec 工作流路径不能是符号链接：${displayPath}`)
}

async function assertNoSymlinkComponents(workspace, relativePath) {
  let currentPath = workspace.projectRoot
  if (!relativePath) return

  for (const segment of relativePath.split(path.sep)) {
    currentPath = path.join(currentPath, segment)
    const info = await lstatOrNull(currentPath)
    if (!info) return
    if (info.isSymbolicLink()) throwSymlinkError(path.relative(workspace.projectRoot, currentPath))
  }
}

export async function pathExistsInWorkspace(workspace, targetPath) {
  const { absolutePath, relativePath } = resolveProjectPath(workspace, targetPath)
  await assertNoSymlinkComponents(workspace, relativePath)
  return (await lstatOrNull(absolutePath)) !== null
}

export async function readOptionalTextInWorkspace(workspace, filePath) {
  if (!(await pathExistsInWorkspace(workspace, filePath))) return null
  return readFile(resolveProjectPath(workspace, filePath).absolutePath, "utf8")
}

export async function statInWorkspace(workspace, filePath) {
  const { absolutePath, relativePath } = resolveProjectPath(workspace, filePath)
  await assertNoSymlinkComponents(workspace, relativePath)
  return stat(absolutePath)
}

async function readDirectoryEntries(workspace, dirPath) {
  if (!(await pathExistsInWorkspace(workspace, dirPath))) return []

  const absolutePath = resolveProjectPath(workspace, dirPath).absolutePath
  const entries = await readdir(absolutePath, { withFileTypes: true })
  return Promise.all(
    entries.map(async (entry) => {
      const entryPath = path.join(absolutePath, entry.name)
      const info = await lstatOrNull(entryPath)
      if (!info) throw new Error(`OpenSpec 目录项在扫描期间发生变化：${entry.name}`)
      if (info.isSymbolicLink()) {
        throwSymlinkError(path.relative(workspace.projectRoot, entryPath))
      }
      return { name: entry.name, isDirectory: info.isDirectory(), path: entryPath }
    }),
  )
}

export async function listDirectoriesInWorkspace(workspace, dirPath) {
  const entries = await readDirectoryEntries(workspace, dirPath)
  return entries
    .filter((entry) => entry.isDirectory)
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right))
}

export async function listFilesRecursiveInWorkspace(workspace, dirPath) {
  const entries = await readDirectoryEntries(workspace, dirPath)
  const files = await Promise.all(
    entries.map((entry) =>
      entry.isDirectory
        ? listFilesRecursiveInWorkspace(workspace, entry.path)
        : Promise.resolve([entry.path]),
    ),
  )
  return files.flat().sort((left, right) => left.localeCompare(right))
}

function assertCanonicalPathContained(workspace, candidatePath, relativePath) {
  const relative = path.relative(workspace.projectRoot, candidatePath)
  if (relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    throw new Error(`OpenSpec 写入或移动路径经由符号链接越界：${relativePath.split(path.sep).join("/")}`)
  }
}

async function assertMutationPathContained(workspace, targetPath) {
  const { absolutePath, relativePath } = resolveProjectPath(workspace, targetPath)
  let currentPath = workspace.projectRoot
  if (!relativePath) return absolutePath

  for (const segment of relativePath.split(path.sep)) {
    currentPath = path.join(currentPath, segment)
    const info = await lstatOrNull(currentPath)
    if (!info) return absolutePath

    let resolvedPath
    try {
      resolvedPath = await realpath(currentPath)
    } catch (error) {
      if (info.isSymbolicLink() && error && error.code === "ENOENT") {
        throw new Error(`OpenSpec 写入或移动路径包含失效符号链接：${relativePath.split(path.sep).join("/")}`)
      }
      throw error
    }
    assertCanonicalPathContained(workspace, resolvedPath, relativePath)
  }

  return absolutePath
}

export async function ensureDirectoryInWorkspace(workspace, dirPath) {
  const absolutePath = await assertMutationPathContained(workspace, dirPath)
  await mkdir(absolutePath, { recursive: true })
  await assertMutationPathContained(workspace, absolutePath)
}

export async function writeTextInWorkspace(workspace, filePath, content) {
  const absolutePath = resolveProjectPath(workspace, filePath).absolutePath
  await ensureDirectoryInWorkspace(workspace, path.dirname(absolutePath))
  await assertMutationPathContained(workspace, absolutePath)
  await writeFile(absolutePath, content.endsWith("\n") ? content : `${content}\n`, "utf8")
}

export async function moveWithinWorkspace(workspace, sourcePath, destinationPath) {
  const source = await assertMutationPathContained(workspace, sourcePath)
  const destination = await assertMutationPathContained(workspace, destinationPath)
  const sourceInfo = await lstatOrNull(source)
  if (sourceInfo?.isSymbolicLink()) {
    throwSymlinkError(path.relative(workspace.projectRoot, source))
  }

  await ensureDirectoryInWorkspace(workspace, path.dirname(destination))
  if (await pathExistsInWorkspace(workspace, destination)) {
    throw new Error(`OpenSpec 移动目标已存在：${path.relative(workspace.projectRoot, destination).split(path.sep).join("/")}`)
  }
  await assertMutationPathContained(workspace, source)
  await assertMutationPathContained(workspace, destination)
  await rename(source, destination)
}
