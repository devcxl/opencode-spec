import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"

import { afterEach, describe, expect, it } from "vitest"
import type { Plugin } from "@opencode/plugin"

import { loadBootstrap } from "../src/plugin/bootstrap.js"
import { loadPrompt } from "../src/plugin/prompts.js"
import { createOpencodeSpec } from "../src/plugin/server.js"

const tempDirs: string[] = []
const repoRoot = path.resolve(__dirname, "..")

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

async function makeTempDir() {
  const dir = await mkdtemp(path.join(tmpdir(), "opencode-spec-test-"))
  tempDirs.push(dir)
  return dir
}

describe("loadPrompt", () => {
  it("返回内置 prompt 文件内容（无项目覆盖时）", async () => {
    const pkgDir = await makeTempDir()
    const projDir = await makeTempDir()
    await mkdir(path.join(pkgDir, "assets", "prompts"), { recursive: true })
    await writeFile(path.join(pkgDir, "assets", "prompts", "bootstrap.md"), "builtin content\n")

    expect((await loadPrompt(pkgDir, "bootstrap")).trim()).toBe("builtin content")
  })

  it("不存在的 prompt 名称返回空字符串", async () => {
    expect(await loadPrompt(await makeTempDir(), "nonexistent")).toBe("")
  })
})

describe("loadBootstrap", () => {
  it("加载插件包内的 bootstrap.md", async () => {
    const pkgDir = await makeTempDir()
    await mkdir(path.join(pkgDir, "assets", "prompts"), { recursive: true })
    await writeFile(path.join(pkgDir, "assets", "prompts", "bootstrap.md"), "custom bootstrap\n")

    expect((await loadBootstrap(pkgDir)).trim()).toBe("custom bootstrap")
  })

  it("插件 context hook 不读取项目 bootstrap 覆盖", async () => {
    const projectDir = await makeTempDir()
    await mkdir(path.join(projectDir, ".opencode", "opencode-spec", "prompts", "bootstrap.md"), { recursive: true })

    const hooks = new Map<string, (event: { system: Array<{ type: string; text: string }>; messages: unknown[] }) => void>()
    const context = {
      location: { project: { id: "test", directory: projectDir, canonical: projectDir } },
      options: {},
      skill: { transform: async (callback: (editor: { add: () => void }) => void) => callback({ add() {} }) },
      command: {
        list: async () => ({ data: [] }),
        transform: async (callback: (editor: { add: () => void }) => void) => callback({ add() {} }),
      },
      session: {
        hook: async (name: string, callback: (event: { system: Array<{ type: string; text: string }>; messages: unknown[] }) => void) => {
          hooks.set(name, callback)
        },
      },
    } as unknown as Plugin.Context

    await createOpencodeSpec(repoRoot)(context)
    const event = { system: [] as Array<{ type: string; text: string }>, messages: [] }
    hooks.get("context")!(event)

    expect(event.system[0].text).toBe(await readFile(path.join(repoRoot, "assets", "prompts", "bootstrap.md"), "utf8"))
  })

  it("缺失 bootstrap 时明确失败，不注入其他项目内容", async () => {
    await expect(loadBootstrap(await makeTempDir())).rejects.toThrow("bootstrap")
  })
})
