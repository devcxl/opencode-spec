import { access, mkdtemp, mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { pathToFileURL } from "node:url"
import { execFile } from "node:child_process"
import { promisify } from "node:util"

import { afterEach, beforeEach, describe, expect, it } from "vitest"

import {
  getArtifactInstructions,
  getTemplate,
  resolveChangeLocation,
  writeText,
} from "../assets/skills/_shared/references/openspec.js"

const execFileAsync = promisify(execFile)
const tempDirs: string[] = []
const repoRoot = path.resolve(__dirname, "..")

beforeEach(() => {
  delete process.env.OPENSPEC_DIR
})

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

async function makeTempDir(prefix: string) {
  const dir = await mkdtemp(path.join(tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

async function exists(filePath: string) {
  try {
    await access(filePath)
    return true
  } catch {
    return false
  }
}

async function createWorkspace() {
  const projectDir = await makeTempDir("opencode-spec-scripts-project-")
  const skillRoot = path.join(projectDir, ".opencode", "skills")

  await mkdir(path.join(skillRoot, "_shared", "references"), { recursive: true })

  const files = [
    ["assets/skills/package.json", ".opencode/skills/package.json"],
    ["assets/skills/_shared/references/openspec.js", ".opencode/skills/_shared/references/openspec.js"],
    ["assets/skills/_shared/references/openspec-cli.js", ".opencode/skills/_shared/references/openspec-cli.js"],
    ["assets/skills/_shared/references/workspace-fs.js", ".opencode/skills/_shared/references/workspace-fs.js"],
  ] as const

  for (const [source, target] of files) {
    const content = await readFile(path.join(repoRoot, source), "utf8")
    const targetPath = path.join(projectDir, target)
    await mkdir(path.dirname(targetPath), { recursive: true })
    await writeFile(targetPath, content, "utf8")
  }

  return projectDir
}

const CLI_SCRIPT = ".opencode/skills/_shared/references/openspec-cli.js"

async function runCli(projectDir: string, args: string[], env: Record<string, string> = {}) {
  const scriptPath = path.join(projectDir, CLI_SCRIPT)
  return execFileAsync("node", [scriptPath, ...args], {
    cwd: projectDir,
    env: { ...process.env, ...env },
  })
}

async function runJson(projectDir: string, command: string, args: string[] = [], env: Record<string, string> = {}) {
  const { stdout } = await runCli(projectDir, [command, ...args], env)
  return JSON.parse(stdout) as Record<string, unknown>
}

async function prepareChange(projectDir: string, displayName: string) {
  const created = await runJson(projectDir, "new-change", [displayName])
  const slug = String(created.slug)
  const baseDir = path.join(projectDir, "openspec", "changes", slug)
  await writeFile(path.join(baseDir, "proposal.md"), "# Proposal\n", "utf8")
  await writeFile(path.join(baseDir, "design.md"), "# Design\n", "utf8")
  await writeFile(path.join(baseDir, "tasks.md"), "# Tasks\n\n## Implementation\n- [x] 1.1 完成实现\n", "utf8")
  return { baseDir, slug }
}

describe("reference scripts", () => {
  it("new-change 创建 .openspec.yaml 且初始状态中 proposal 为 ready", async () => {
    const projectDir = await createWorkspace()

    const created = await runJson(projectDir, "new-change", ["Demo Change"])
    expect(created.slug).toBe("demo-change")

    const yamlPath = path.join(projectDir, "openspec", "changes", "demo-change", ".openspec.yaml")
    expect(await exists(yamlPath)).toBe(true)
    const yamlContent = await readFile(yamlPath, "utf8")
    expect(yamlContent).toContain("schema: spec-driven")

    const status = await runJson(projectDir, "status", ["demo-change"])
    expect(status.slug).toBe("demo-change")
    const proposalArtifact = (status.artifacts as Array<{ id: string; state: string; status: string }>).find((a) => a.id === "proposal")
    expect(proposalArtifact?.status).toBe("ready")
    expect(proposalArtifact?.state).toBe("ready")
    expect(status.isPlanningComplete).toBe(false)
  })

  it("prepare-apply 通过统一 CLI 返回已完成任务的上下文", async () => {
    const projectDir = await createWorkspace()
    const { baseDir, slug } = await prepareChange(projectDir, "Prepared Change")
    await writeFile(path.join(baseDir, "specs", "spec.md"), "# Spec\n", "utf8")

    const result = await runJson(projectDir, "prepare-apply", [`--change=${slug}`])

    expect(result.state).toBe("all_done")
    expect(result.progress).toMatchObject({ complete: 1, remaining: 0, total: 1 })
    expect(result.contextFiles).toContain(`openspec/changes/${slug}/tasks.md`)
  })

  it("CLI 错误以 JSON 输出并以非零状态退出", async () => {
    const projectDir = await createWorkspace()
    const failure = await runCli(projectDir, ["unknown-command"]).then(
      () => undefined,
      (error: unknown) => error as Error & { code?: number; stderr?: string },
    )

    expect(failure).toBeDefined()
    expect(failure?.code).toBe(1)
    expect(JSON.parse(String(failure?.stderr))).toMatchObject({ error: expect.stringContaining("unknown-command") })
  })

  it("CLI 对缺少必需参数返回 JSON 用法错误", async () => {
    const projectDir = await createWorkspace()
    const failure = await runCli(projectDir, ["status"]).then(
      () => undefined,
      (error: unknown) => error as Error & { code?: number; stderr?: string },
    )

    expect(failure?.code).toBe(1)
    expect(JSON.parse(String(failure?.stderr))).toMatchObject({ error: expect.stringContaining("Usage:") })
  })

  it("instructions 从选项前后都能取得 artifact ID", async () => {
    const projectDir = await createWorkspace()
    await runJson(projectDir, "new-change", ["Ordered Arguments Change"])

    const result = await runJson(projectDir, "instructions", ["--change=ordered-arguments-change", "proposal"])

    expect(result.artifact).toBe("proposal")
  })

  it("archive 拒绝给布尔选项传值", async () => {
    const projectDir = await createWorkspace()
    await runJson(projectDir, "new-change", ["Boolean Flag Change"])

    await expect(
      runJson(projectDir, "archive", ["--change=boolean-flag-change", "--instructions=true"]),
    ).rejects.toThrow(/Unknown or invalid argument/)

    expect(await exists(path.join(projectDir, "openspec", "changes", "boolean-flag-change"))).toBe(true)
  })

  it("CLI 使用每次调用的 OPENSPEC_DIR 隔离项目数据", async () => {
    const projectDir = await createWorkspace()
    const openspecDir = "planning docs"
    const created = await runJson(projectDir, "new-change", ["Scoped Change"], { OPENSPEC_DIR: openspecDir })

    expect(created.path).toBe(`${openspecDir}/changes/scoped-change`)
    expect(await exists(path.join(projectDir, openspecDir, "changes", "scoped-change"))).toBe(true)
    expect(await exists(path.join(projectDir, "openspec"))).toBe(false)

    const status = await runJson(projectDir, "status", ["scoped-change"], { OPENSPEC_DIR: openspecDir })
    expect(status.slug).toBe("scoped-change")
  })

  it("CLI 拒绝绝对路径和含 .. 的 OPENSPEC_DIR，且不创建越界目录", async () => {
    for (const isAbsolute of [true, false]) {
      const projectDir = await createWorkspace()
      const outsideDir = `${projectDir}-outside`
      const directory = isAbsolute ? outsideDir : path.relative(projectDir, outsideDir)
      await rm(outsideDir, { recursive: true, force: true })

      const failure = await runCli(projectDir, ["new-change", "Escaping Change"], { OPENSPEC_DIR: directory }).then(
        () => undefined,
        (error: unknown) => error as Error & { code?: number; stderr?: string; stdout?: string },
      )

      expect(failure?.code).toBe(1)
      expect(JSON.parse(String(failure?.stderr))).toMatchObject({
        error: expect.stringContaining("项目内的相对路径"),
      })
      expect(await exists(outsideDir)).toBe(false)
    }
  })

  it("CLI 空 OPENSPEC_DIR 使用默认目录，且接受嵌套相对目录", async () => {
    const projectDir = await createWorkspace()
    await runJson(projectDir, "new-change", ["Default Directory"], { OPENSPEC_DIR: "" })
    await runJson(projectDir, "new-change", ["Nested Directory"], { OPENSPEC_DIR: "planning/specs" })

    expect(await exists(path.join(projectDir, "openspec", "changes", "default-directory"))).toBe(true)
    expect(await exists(path.join(projectDir, "planning", "specs", "changes", "nested-directory"))).toBe(true)
  })

  it("工作区目录解析器拒绝 NUL，并将空值规范为默认目录", async () => {
    const { normalizeWorkspaceDirectory } = await import(
      "../assets/skills/_shared/references/workspace-fs.js"
    )

    expect(() => normalizeWorkspaceDirectory("\0")).toThrow(/项目内的相对路径/)
    expect(() => normalizeWorkspaceDirectory("C:relative")).toThrow(/项目内的相对路径/)
    expect(normalizeWorkspaceDirectory("  ")).toBe("openspec")
    expect(normalizeWorkspaceDirectory("planning/specs")).toBe("planning/specs")
  })

  it("instructions 拒绝读取指向项目外的 workflow 文件符号链接", async () => {
    const projectDir = await createWorkspace()
    const { baseDir, slug } = await prepareChange(projectDir, "Linked Design Change")
    const outsideDir = await makeTempDir("opencode-spec-outside-file-")
    const secret = "OUTSIDE_SYMLINK_FILE_FIXTURE"
    const outsideFile = path.join(outsideDir, "design.md")
    await writeFile(outsideFile, secret, "utf8")
    await rm(path.join(baseDir, "design.md"))
    await symlink(outsideFile, path.join(baseDir, "design.md"), "file")

    const failure = await runCli(projectDir, ["instructions", "tasks", `--change=${slug}`]).then(
      () => undefined,
      (error: unknown) => error as Error & { code?: number; stderr?: string; stdout?: string },
    )

    expect(failure?.code).toBe(1)
    expect(String(failure?.stderr)).toContain(`openspec/changes/${slug}/design.md`)
    expect(String(failure?.stderr)).not.toContain(secret)
    expect(String(failure?.stdout)).not.toContain(secret)

    await expect(getArtifactInstructions(projectDir, slug, "tasks")).rejects.toThrow(
      `openspec/changes/${slug}/design.md`,
    )
  })

  it("instructions 拒绝递归遍历指向项目外的 workflow 目录符号链接", async () => {
    const projectDir = await createWorkspace()
    const { baseDir, slug } = await prepareChange(projectDir, "Linked Specs Change")
    const outsideDir = await makeTempDir("opencode-spec-outside-directory-")
    const secret = "OUTSIDE_SYMLINK_DIRECTORY_FIXTURE"
    await writeFile(path.join(outsideDir, "spec.md"), secret, "utf8")
    await rm(path.join(baseDir, "specs"), { recursive: true, force: true })
    await symlink(outsideDir, path.join(baseDir, "specs"), "dir")

    const failure = await runCli(projectDir, ["instructions", "tasks", `--change=${slug}`]).then(
      () => undefined,
      (error: unknown) => error as Error & { code?: number; stderr?: string; stdout?: string },
    )

    expect(failure?.code).toBe(1)
    expect(String(failure?.stderr)).toContain(`openspec/changes/${slug}/specs`)
    expect(String(failure?.stderr)).not.toContain(secret)
    expect(String(failure?.stdout)).not.toContain(secret)
  })

  it("new-change 拒绝通过 OpenSpec 根目录符号链接向项目外写入", async () => {
    const projectDir = await createWorkspace()
    const outsideDir = await makeTempDir("opencode-spec-outside-write-")
    await symlink(outsideDir, path.join(projectDir, "openspec"), "dir")

    const failure = await runCli(projectDir, ["new-change", "Escaping Scaffold"]).then(
      () => undefined,
      (error: unknown) => error as Error & { code?: number; stderr?: string },
    )

    expect(failure?.code).toBe(1)
    expect(String(failure?.stderr)).toContain("openspec")
    expect(await exists(path.join(outsideDir, "changes"))).toBe(false)
  })

  it("写入允许指向项目内目标的目录符号链接", async () => {
    const projectDir = await createWorkspace()
    const insideDir = path.join(projectDir, "workspace-target")
    await mkdir(insideDir)
    await symlink(insideDir, path.join(projectDir, "workspace-alias"), "dir")

    await writeText(path.join(projectDir, "workspace-alias", "artifact.md"), "# Safe alias", projectDir)

    expect(await readFile(path.join(insideDir, "artifact.md"), "utf8")).toBe("# Safe alias\n")
  })

  it("archive 拒绝通过 OpenSpec 根目录符号链接移动项目外的变更", async () => {
    const projectDir = await createWorkspace()
    const outsideDir = await makeTempDir("opencode-spec-outside-archive-")
    const slug = "outside-archive-change"
    const outsideChangeDir = path.join(outsideDir, "changes", slug)
    await mkdir(path.join(outsideChangeDir, "specs"), { recursive: true })
    await writeFile(path.join(outsideChangeDir, ".openspec.yaml"), "schema: spec-driven\n", "utf8")
    await writeFile(path.join(outsideChangeDir, "proposal.md"), "# Proposal\n", "utf8")
    await writeFile(path.join(outsideChangeDir, "design.md"), "# Design\n", "utf8")
    await writeFile(
      path.join(outsideChangeDir, "tasks.md"),
      "# Tasks\n\n## Implementation\n- [x] 1.1 complete\n",
      "utf8",
    )
    await writeFile(path.join(outsideChangeDir, "specs", "spec.md"), "# Delta\n", "utf8")
    await symlink(outsideDir, path.join(projectDir, "openspec"), "dir")

    const failure = await runCli(projectDir, ["archive", `--change=${slug}`, "--specs-state=synced"]).then(
      () => undefined,
      (error: unknown) => error as Error & { code?: number; stderr?: string },
    )

    expect(failure?.code).toBe(1)
    expect(String(failure?.stderr)).toContain("符号链接")
    expect(await exists(outsideChangeDir)).toBe(true)
    expect(await exists(path.join(outsideDir, "changes", "archive"))).toBe(false)
  })

  it("list 遇到损坏变更目录时降级为 invalid，不导致全局崩溃", async () => {
    const projectDir = await createWorkspace()
    await runJson(projectDir, "new-change", ["Good Change"])
    const brokenDir = path.join(projectDir, "openspec", "changes", "broken-change")
    await mkdir(brokenDir, { recursive: true })

    const listResult = await runJson(projectDir, "list")
    const active = listResult.active as Array<{ name: string; status: string; error?: string }>
    expect(active.length).toBe(2)
    const broken = active.find((c) => c.name === "broken-change")
    expect(broken?.status).toBe("invalid")
    expect(broken?.error).toBeDefined()
    const good = active.find((c) => c.name === "good-change")
    expect(good?.status).toBeDefined()
    expect(good?.status).not.toBe("invalid")
  })

  it("instructions 为 specs 返回模式路径而非锁死单一 spec.md", async () => {
    const projectDir = await createWorkspace()
    await runJson(projectDir, "new-change", ["Pattern Change"])
    const baseDir = path.join(projectDir, "openspec", "changes", "pattern-change")
    await writeFile(path.join(baseDir, "proposal.md"), "# Proposal\n", "utf8")

    const instructions = await runJson(projectDir, "instructions", [
      "specs",
      "--change=pattern-change",
    ])
    expect(String(instructions.resolvedOutputPath)).toContain("specs/**/*.md")
    expect(instructions.status).toBe("ready")
  })

  it("mark-tasks 会按机器任务 ID 勾选正确任务，并写入验证说明", async () => {
    const projectDir = await createWorkspace()
    await runJson(projectDir, "new-change", ["Task Change"])

    const baseDir = path.join(projectDir, "openspec", "changes", "task-change")
    await writeFile(path.join(baseDir, "design.md"), "# Design\n", "utf8")
    await writeFile(path.join(baseDir, "specs", "spec.md"), "# Spec\n", "utf8")
    await writeFile(
      path.join(baseDir, "tasks.md"),
      "# Tasks\n\n## Implementation\n- [ ] 1.1 第一项\n- [ ] 1.2 第二项\n",
      "utf8",
    )

    const result = await runJson(projectDir, "mark-tasks", [
      "--change=task-change",
      "--complete-ids=1.2",
      "--verification-summary=已跑单测",
    ])

    expect(result.pendingTaskIds).toEqual(["1.1"])
    const tasksContent = await readFile(path.join(baseDir, "tasks.md"), "utf8")
    expect(tasksContent).toContain("- [ ] 1.1 第一项")
    expect(tasksContent).toContain("- [x] 1.2 第二项")
    expect(tasksContent).toContain("## Verification Notes")
    expect(tasksContent).toContain("- 已跑单测")
  })

  it("archive 是 move-only：不覆盖 agent 已同步的主 spec，也不再声称已合并", async () => {
    const projectDir = await createWorkspace()
    const { baseDir, slug } = await prepareChange(projectDir, "Archive Change")
    await writeFile(path.join(baseDir, "specs", "spec.md"), "# Delta Spec\n", "utf8")

    const mainSpecDir = path.join(projectDir, "openspec", "specs", slug)
    await mkdir(mainSpecDir, { recursive: true })
    const mainSpecPath = path.join(mainSpecDir, "spec.md")
    await writeFile(mainSpecPath, "# Agent Merged Spec\n", "utf8")

    const archived = await runJson(projectDir, "archive", ["--change=" + slug, "--specs-state=synced"])

    expect(String(archived.archivedTo)).toMatch(new RegExp(`openspec/changes/archive/\\d{4}-\\d{2}-\\d{2}-${slug}`))
    expect(archived.specsState).toBe("synced")
    expect(archived.specsSkipped).toBe(false)
    expect(archived).not.toHaveProperty("specsMergedTo")
    expect(await readFile(mainSpecPath, "utf8")).toBe("# Agent Merged Spec\n")
    expect(await exists(baseDir)).toBe(false)
  })

  it("归档目标冲突时拒绝，且不改动 specs、不移动变更", async () => {
    const projectDir = await createWorkspace()
    const { baseDir, slug } = await prepareChange(projectDir, "Conflict Change")
    await writeFile(path.join(baseDir, "specs", "spec.md"), "# Delta Spec\n", "utf8")

    const mainSpecDir = path.join(projectDir, "openspec", "specs", slug)
    await mkdir(mainSpecDir, { recursive: true })
    const mainSpecPath = path.join(mainSpecDir, "spec.md")
    await writeFile(mainSpecPath, "# Agent Merged Spec\n", "utf8")

    const datePrefix = new Date().toISOString().slice(0, 10)
    await mkdir(path.join(projectDir, "openspec", "changes", "archive", `${datePrefix}-${slug}`), { recursive: true })

    await expect(runJson(projectDir, "archive", ["--change=" + slug, "--specs-state=synced"])).rejects.toThrow()
    expect(await readFile(mainSpecPath, "utf8")).toBe("# Agent Merged Spec\n")
    expect(await exists(baseDir)).toBe(true)
  })

  it("有 delta 但未声明 --specs-state 时拒绝归档", async () => {
    const projectDir = await createWorkspace()
    const { baseDir, slug } = await prepareChange(projectDir, "Undeclared Change")
    await writeFile(path.join(baseDir, "specs", "spec.md"), "# Delta Spec\n", "utf8")

    await expect(runJson(projectDir, "archive", ["--change=" + slug])).rejects.toThrow(/--specs-state/)
    expect(await exists(baseDir)).toBe(true)
    expect(await exists(path.join(projectDir, "openspec", "specs", slug))).toBe(false)
  })

  it("--specs-state=none 与 delta 冲突时拒绝归档", async () => {
    const projectDir = await createWorkspace()
    const { baseDir, slug } = await prepareChange(projectDir, "None Conflict Change")
    await writeFile(path.join(baseDir, "specs", "spec.md"), "# Delta Spec\n", "utf8")

    await expect(
      runJson(projectDir, "archive", ["--change=" + slug, "--specs-state=none"]),
    ).rejects.toThrow(/冲突|none/)
    expect(await exists(baseDir)).toBe(true)
  })

  it("--specs-state 取值无效时拒绝归档", async () => {
    const projectDir = await createWorkspace()
    const { baseDir, slug } = await prepareChange(projectDir, "Bad State Change")
    await writeFile(path.join(baseDir, "specs", "spec.md"), "# Delta Spec\n", "utf8")

    await expect(
      runJson(projectDir, "archive", ["--change=" + slug, "--specs-state=merged"]),
    ).rejects.toThrow(/--specs-state/)
    expect(await exists(baseDir)).toBe(true)
  })

  it("delta 与 skip_specs 标记冲突时拒绝归档", async () => {
    const projectDir = await createWorkspace()
    const { baseDir, slug } = await prepareChange(projectDir, "Marker Conflict Change")
    await writeFile(path.join(baseDir, "specs", "spec.md"), "# Delta Spec\n", "utf8")
    await writeFile(path.join(baseDir, ".openspec.yaml"), "skip_specs: true\n", "utf8")

    await expect(
      runJson(projectDir, "archive", ["--change=" + slug, "--specs-state=synced"]),
    ).rejects.toThrow(/冲突|skip_specs/)
    expect(await exists(baseDir)).toBe(true)
  })

  it("skip_specs: true 且无 delta 时可归档，且不写主 spec", async () => {
    const projectDir = await createWorkspace()
    const { baseDir, slug } = await prepareChange(projectDir, "Skip Specs Change")
    await writeFile(path.join(baseDir, ".openspec.yaml"), "skip_specs: true\n", "utf8")

    const archived = await runJson(projectDir, "archive", ["--change=" + slug])

    expect(archived.specsState).toBe("skipped")
    expect(archived.specsSkipped).toBe(true)
    expect(await exists(baseDir)).toBe(false)
    expect(await exists(path.join(projectDir, "openspec", "specs", slug))).toBe(false)
  })

  it("--specs-state=skipped 显式跳过时可归档，且不写主 spec", async () => {
    const projectDir = await createWorkspace()
    const { baseDir, slug } = await prepareChange(projectDir, "Explicit Skip Change")
    await writeFile(path.join(baseDir, "specs", "spec.md"), "# Delta Spec\n", "utf8")

    const archived = await runJson(projectDir, "archive", ["--change=" + slug, "--specs-state=skipped"])

    expect(archived.specsState).toBe("skipped")
    expect(archived.specsSkipped).toBe(true)
    expect(await exists(baseDir)).toBe(false)
    expect(await exists(path.join(projectDir, "openspec", "specs", slug))).toBe(false)
  })

  it("归档目标是符号链接时拒绝，不移动变更", async () => {
    const projectDir = await createWorkspace()
    const { baseDir, slug } = await prepareChange(projectDir, "Symlink Target Change")
    await writeFile(path.join(baseDir, "specs", "spec.md"), "# Delta Spec\n", "utf8")

    const datePrefix = new Date().toISOString().slice(0, 10)
    const archiveRoot = path.join(projectDir, "openspec", "changes", "archive")
    await mkdir(archiveRoot, { recursive: true })
    const outsideDir = path.join(projectDir, "outside-target")
    await mkdir(outsideDir, { recursive: true })
    await symlink(outsideDir, path.join(archiveRoot, `${datePrefix}-${slug}`), "dir")

    await expect(
      runJson(projectDir, "archive", ["--change=" + slug, "--specs-state=synced"]),
    ).rejects.toThrow(/符号链接/)
    expect(await exists(baseDir)).toBe(true)
  })

  it("未完成任务时归档被硬阻塞，且不存在 --allow-incomplete 逃逸", async () => {
    const projectDir = await createWorkspace()
    const { baseDir, slug } = await prepareChange(projectDir, "Incomplete Change")
    await writeFile(path.join(baseDir, "specs", "spec.md"), "# Delta Spec\n", "utf8")
    await writeFile(path.join(baseDir, "tasks.md"), "# Tasks\n\n## Implementation\n- [ ] 1.1 待办\n", "utf8")

    await expect(runJson(projectDir, "archive", ["--change=" + slug, "--specs-state=synced"])).rejects.toThrow(
      /归档失败|未完成/,
    )
    await expect(
      runJson(projectDir, "archive", ["--change=" + slug, "--specs-state=synced", "--allow-incomplete"]),
    ).rejects.toThrow(/Unknown or invalid argument/)
    expect(await exists(baseDir)).toBe(true)
  })

  it("archived change lookup does not match suffix-only slugs", async () => {
    const projectDir = await createWorkspace()
    const archiveDir = path.join(projectDir, "openspec", "changes", "archive", "2026-01-01-add-user-auth")
    await mkdir(archiveDir, { recursive: true })
    await writeFile(
      path.join(archiveDir, "proposal.md"),
      '---\nslug: "add-user-auth"\ncreatedAt: "2026-01-01T00:00:00.000Z"\n---\n\n# Proposal\n',
      "utf8",
    )

    await expect(resolveChangeLocation(projectDir, "add-user-auth")).resolves.toMatchObject({
      dirPath: archiveDir,
      slug: "add-user-auth",
      status: "archived",
    })
    await expect(resolveChangeLocation(projectDir, "user-auth")).resolves.toBeNull()
  })

  it("archive --instructions 返回正确的 JSON 结构", async () => {
    const projectDir = await createWorkspace()
    await runJson(projectDir, "new-change", ["Instruct Change"])

    const result = await runJson(projectDir, "archive", [
      "--change=instruct-change",
      "--instructions",
    ])

    expect(result).toHaveProperty("archive", "instruct-change")
    expect(result).toHaveProperty("context")
    expect(result).toHaveProperty("operationGuidance")
    expect(result).toHaveProperty("schema")
    expect(result).toHaveProperty("schemaName")
  })

  it("skip_specs: true 时 specs 状态为 skipped", async () => {
    const projectDir = await createWorkspace()
    await runJson(projectDir, "new-change", ["Skip Specs Change"])

    const baseDir = path.join(projectDir, "openspec", "changes", "skip-specs-change")
    await writeFile(path.join(baseDir, ".openspec.yaml"), "skip_specs: true\n", "utf8")

    const status = await runJson(projectDir, "status", ["skip-specs-change"])
    const specsArtifact = (status.artifacts as Array<{ id: string; state: string }>).find((a) => a.id === "specs")
    expect(specsArtifact?.state).toBe("skipped")
  })

  it("getTemplate 忽略项目模板并读取插件包模板", async () => {
    const projectDir = await createWorkspace()
    const customDir = path.join(projectDir, ".opencode", "opencode-spec", "templates")
    await mkdir(customDir, { recursive: true })
    await mkdir(path.join(customDir, "proposal.md"), { recursive: true })
    await runJson(projectDir, "new-change", ["Ignore Project Template"])

    const instructions = await getArtifactInstructions(projectDir, "ignore-project-template", "proposal")
    const template = instructions.template
    expect(template).toBe(await readFile(path.join(repoRoot, "assets", "templates", "proposal.md"), "utf8"))
  })

  it("getTemplate 三级回退：无用户自定义时直接读取插件包模板", async () => {
    const projectDir = await createWorkspace()
    const packagedTemplate = await readFile(path.join(repoRoot, "assets", "templates", "design.md"), "utf8")

    expect(await getTemplate("design")).toBe(packagedTemplate)
  })

  it("getTemplate 三级回退：均缺失时回退 DEFAULT_TEMPLATES", async () => {
    const projectDir = await createWorkspace()

    const openspecModule = await import(
      `${pathToFileURL(path.join(projectDir, ".opencode", "skills", "_shared", "references", "openspec.js")).href}?templates-default`
    )
    const template = await openspecModule.getTemplate("proposal")
    expect(template).toContain("## Why")
  })

  it("validate --change 返回有效变更的校验结果", async () => {
    const projectDir = await createWorkspace()
    const { baseDir, slug } = await prepareChange(projectDir, "Validate Change")
    await writeFile(path.join(baseDir, "specs", "spec.md"), "# Spec\n", "utf8")

    const result = await runJson(projectDir, "validate", [`--change=${slug}`])

    expect(result.slug).toBe(slug)
    expect(result.valid).toBe(true)
    expect(result.errors).toEqual([])
    expect(Array.isArray(result.warnings)).toBe(true)
    expect(result.files).toBeDefined()
  })

  it("validate --change 在缺少 artifacts 时返回 valid false 并列出缺失项", async () => {
    const projectDir = await createWorkspace()
    await runJson(projectDir, "new-change", ["Missing Artifacts Change"])

    const result = await runJson(projectDir, "validate", ["--change=missing-artifacts-change"])

    expect(result.valid).toBe(false)
    expect(result.errors).toEqual(
      expect.arrayContaining([expect.stringContaining("proposal.md"), expect.stringContaining("tasks.md")]),
    )
  })

  it("validate 缺参和未知参数返回 JSON 用法错误", async () => {
    const projectDir = await createWorkspace()
    await runJson(projectDir, "new-change", ["Validate Args Change"])

    for (const args of [["validate"], ["validate", "--change=validate-args-change", "--unknown=1"]]) {
      const failure = await runCli(projectDir, args).then(
        () => undefined,
        (error: unknown) => error as Error & { code?: number; stderr?: string },
      )
      expect(failure?.code).toBe(1)
      expect(JSON.parse(String(failure?.stderr))).toMatchObject({ error: expect.stringMatching(/Usage:|Unknown or invalid/) })
    }
  })

  it("verify --change 返回可归档状态并拒绝未知参数", async () => {
    const projectDir = await createWorkspace()
    const { baseDir, slug } = await prepareChange(projectDir, "Verify Change")
    await writeFile(path.join(baseDir, "specs", "spec.md"), "# Spec\n", "utf8")

    const ready = await runJson(projectDir, "verify", [`--change=${slug}`])
    expect(ready.slug).toBe(slug)
    expect(ready.readyToArchive).toBe(true)
    expect(ready.critical).toEqual([])

    const failure = await runCli(projectDir, ["verify", `--change=${slug}`, "--unknown=1"]).then(
      () => undefined,
      (error: unknown) => error as Error & { code?: number; stderr?: string },
    )
    expect(failure?.code).toBe(1)
    expect(JSON.parse(String(failure?.stderr))).toMatchObject({ error: expect.stringContaining("Unknown or invalid") })
  })

  it("verify --change 报告未完成任务", async () => {
    const projectDir = await createWorkspace()
    const { baseDir, slug } = await prepareChange(projectDir, "Pending Verify Change")
    await writeFile(path.join(baseDir, "specs", "spec.md"), "# Spec\n", "utf8")
    await writeFile(path.join(baseDir, "tasks.md"), "# Tasks\n\n## Implementation\n- [ ] 1.1 待办\n", "utf8")

    const result = await runJson(projectDir, "verify", [`--change=${slug}`])

    expect(result.readyToArchive).toBe(false)
    expect(result.pendingTaskIds).toEqual(["1.1"])
    expect(result.critical.join("\n")).toContain("1.1")
  })

  it("validate 与 verify 遵守逐次调用的 OPENSPEC_DIR 隔离", async () => {
    const projectDir = await createWorkspace()
    const openspecDir = "planning docs"
    await runJson(projectDir, "new-change", ["Scoped Verify Change"], { OPENSPEC_DIR: openspecDir })
    const scopedChangeDir = path.join(projectDir, openspecDir, "changes", "scoped-verify-change")
    await writeFile(path.join(scopedChangeDir, "proposal.md"), "# Proposal\n", "utf8")
    await writeFile(path.join(scopedChangeDir, "specs", "spec.md"), "# Spec\n", "utf8")
    await writeFile(path.join(scopedChangeDir, "design.md"), "# Design\n", "utf8")
    await writeFile(path.join(scopedChangeDir, "tasks.md"), "# Tasks\n\n## Implementation\n- [x] 1.1 完成\n", "utf8")

    const validated = await runJson(projectDir, "validate", ["--change=scoped-verify-change"], { OPENSPEC_DIR: openspecDir })
    expect(validated.valid).toBe(true)

    const verified = await runJson(projectDir, "verify", ["--change=scoped-verify-change"], { OPENSPEC_DIR: openspecDir })
    expect(verified.readyToArchive).toBe(true)

    const unscoped = await runCli(projectDir, ["validate", "--change=scoped-verify-change"]).then(
      () => undefined,
      (error: unknown) => error as Error & { code?: number },
    )
    expect(unscoped?.code).toBe(1)
  })

  it("getTemplate 读取插件包模板失败时传播 I/O 错误", async () => {
    const projectDir = await createWorkspace()
    const fakeReferencePath = path.join(
      projectDir,
      "fake-package",
      "assets",
      "skills",
      "_shared",
      "references",
      "openspec.js",
    )
    const bundledTemplatePath = path.join(projectDir, "fake-package", "assets", "templates", "proposal.md")
    await mkdir(path.dirname(fakeReferencePath), { recursive: true })
    await writeFile(fakeReferencePath, await readFile(path.join(repoRoot, "assets", "skills", "_shared", "references", "openspec.js")), "utf8")
    await writeFile(
      path.join(path.dirname(fakeReferencePath), "workspace-fs.js"),
      await readFile(path.join(repoRoot, "assets", "skills", "_shared", "references", "workspace-fs.js")),
      "utf8",
    )
    await mkdir(bundledTemplatePath, { recursive: true })

    const openspecModule = await import(`${pathToFileURL(fakeReferencePath).href}?templates-read-error`)
    await expect(openspecModule.getTemplate("proposal")).rejects.toThrow()
  })
})
