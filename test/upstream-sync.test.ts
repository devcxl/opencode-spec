import { readdir, readFile } from "node:fs/promises"
import path from "node:path"

import { describe, expect, it } from "vitest"

const repoRoot = path.resolve(__dirname, "..")
const skillsRoot = path.join(repoRoot, "assets", "skills")
const lockPath = path.join(repoRoot, "assets", "upstream-openspec.lock.json")
const cliPath = path.join(skillsRoot, "_shared", "references", "openspec-cli.js")

interface UpstreamLock {
  repository: string
  version: string
  commit: string
  syncedAt: string
  skills: Record<string, { upstreamPath: string }>
  cli: Record<string, string>
  divergences: Array<{ capability: string; handling: string; reason: string }>
}

async function readLock(): Promise<UpstreamLock> {
  return JSON.parse(await readFile(lockPath, "utf8")) as UpstreamLock
}

async function localSkillNames(): Promise<string[]> {
  const entries = await readdir(skillsRoot, { withFileTypes: true })
  const names: string[] = []
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name === "_shared") continue
    try {
      await readFile(path.join(skillsRoot, entry.name, "SKILL.md"), "utf8")
      names.push(entry.name)
    } catch {
      // directory without SKILL.md is not a bundled skill
    }
  }
  return names.sort()
}

async function supportedSubcommands(): Promise<Set<string>> {
  const source = await readFile(cliPath, "utf8")
  return new Set([...source.matchAll(/case "([a-z-]+)":/g)].map((match) => match[1]))
}

function codeBlocks(content: string): string[] {
  return [...content.matchAll(/```[a-z]*\n([\s\S]*?)```/g)].map((match) => match[1])
}

describe("upstream OpenSpec sync baseline", () => {
  it("基线清单记录固定的上游版本与来源信息", async () => {
    const lock = await readLock()
    expect(lock.repository).toBe("Fission-AI/OpenSpec")
    expect(lock.version).toBe("2.4.2")
    expect(lock.commit).toBe("4f1cfc7")
    expect(Number.isNaN(Date.parse(lock.syncedAt))).toBe(false)
    expect(Object.keys(lock.skills).length).toBe(13)
    for (const [name, entry] of Object.entries(lock.skills)) {
      expect(entry.upstreamPath, name).toMatch(/^skills\/.+\/SKILL\.md$/)
    }
    expect(Object.values(lock.cli)).toContain("validate")
    expect(Object.values(lock.cli)).toContain("verify")
  })

  it("基线清单与 assets/skills 目录双向一致", async () => {
    const lock = await readLock()
    const local = await localSkillNames()
    const tracked = Object.keys(lock.skills).sort()

    const missingFromLock = local.filter((name) => !tracked.includes(name))
    const missingFromDisk = tracked.filter((name) => !local.includes(name))

    expect(missingFromLock).toEqual([])
    expect(missingFromDisk).toEqual([])
  })

  it("差异清单覆盖约定的不支持能力", async () => {
    const lock = await readLock()
    const capabilities = lock.divergences.map((entry) => entry.capability)
    for (const required of [
      "store",
      "workset",
      "preset",
      "lifecycle actions",
      "config profile",
      "custom schema",
      "multi-repo",
    ]) {
      expect(capabilities, `missing divergence: ${required}`).toContain(required)
    }
    for (const entry of lock.divergences) {
      expect(entry.handling.length).toBeGreaterThan(0)
      expect(entry.reason.length).toBeGreaterThan(0)
    }
  })

  it("SKILL.md 引用的 CLI 子命令均受支持", async () => {
    const supported = await supportedSubcommands()
    const names = await localSkillNames()
    for (const name of names) {
      const content = await readFile(path.join(skillsRoot, name, "SKILL.md"), "utf8")
      const referenced = [...content.matchAll(/openspec-cli\.js ([a-z][a-z-]*)/g)].map((match) => match[1])
      for (const subcommand of referenced) {
        expect(supported.has(subcommand), `${name} references unsupported subcommand: ${subcommand}`).toBe(true)
      }
    }
  })

  it("SKILL.md 代码块不直接执行上游 openspec CLI", async () => {
    const names = await localSkillNames()
    for (const name of names) {
      const content = await readFile(path.join(skillsRoot, name, "SKILL.md"), "utf8")
      for (const block of codeBlocks(content)) {
        for (const line of block.split("\n")) {
          expect(line, `${name} has direct upstream CLI call: ${line}`).not.toMatch(
            /^\s*(?:\$\s*)?(?:OPENSPEC_DIR=\S+\s+)?openspec(?:\s|$)/,
          )
        }
      }
    }
  })

  it("SKILL.md 不依赖运行时读取 references 文件", async () => {
    const names = await localSkillNames()
    for (const name of names) {
      const content = await readFile(path.join(skillsRoot, name, "SKILL.md"), "utf8")
      expect(content, `${name} references external reference files`).not.toMatch(/\breferences\/[\w-]+\.md/)
    }
  })
})
