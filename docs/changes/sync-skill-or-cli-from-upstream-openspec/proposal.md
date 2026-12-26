## Why

插件内置的 12 个 workflow skills 与参考脚本停留在较早的上游 OpenSpec 版本。上游当前版本（`@fission-ai/openspec` 2.4.2，commit `4f1cfc7`）已经重写了多数 skill 指令（planning boundary、project root 检查、JSON 驱动的 artifact 流程、references 拆分等），并新增了与 skill 配套的 CLI 工作流语义。当前内置 skill 与上游存在大量指令漂移，且部分上游指令依赖本插件 CLI 尚不存在的子命令（如 `validate` / `verify`）。

同时，项目没有记录上游基线版本和有意保留的差异，下一次同步时无法判断哪些是上游更新、哪些是本地适配，容易在同步中丢失本插件约束（不依赖上游 CLI、包内只读资源、工作区文件系统边界、禁用项目覆盖）。

## What Changes

1. **建立上游同步基线**：新增上游基线清单，固定上游版本与 commit，记录每个内置 skill 与 CLI 子命令对应的上游来源，以及明确保留的差异（不支持 store、preset、lifecycle actions、config profile、自定义 schema、多仓等上游扩展能力）。
2. **同步 skill 指令**：按基线更新全部内置 skill 的 SKILL.md 内容，包括新增上游总入口 skill `openspec`；把上游调用 `openspec <subcommand>` 的示例改写为插件包内 `openspec-cli.js <subcommand>`；将上游 `references/*.md` 中本工作流必需的内容内联进 SKILL.md，避免依赖运行时读取包内额外文件。
3. **同步相关 CLI 能力**：把已存在但未暴露的校验逻辑以 `validate`、`verify` 子命令接入统一 CLI，并保持既有 JSON 输出结构、逐次调用 `OPENSPEC_DIR` 与工作区边界。
4. **同步文档与测试**：更新技能数量、skill 清单与 CLI 子命令文档，补充基线/漂移检查测试与 CLI 子命令测试。

## Capabilities

### New Capabilities

- `upstream-openspec-sync`: 固定上游 OpenSpec 基线版本，提供内置 skill/CLI 与上游来源的映射、有意差异清单与漂移检查方式。
- `bundled-workflow-skills`: 内置 workflow skill 指令与固定上游基线保持一致，并改写为适配本插件 CLI 与 OpenCode 技能加载方式的可执行指引。

### Modified Capabilities

- `reference-script-cli`: 在现有统一 CLI 上新增 `validate` 与 `verify` 子命令，供同步后的 verify/archive 流程调用。

## Impact

- 主要修改：`assets/skills/*/SKILL.md`、新增 `assets/skills/openspec/SKILL.md`、`assets/skills/_shared/references/openspec-cli.js`、`src/plugin/skills.ts`（如别名/技能数量变化）、`test/plugin.test.ts`、`test/reference-scripts.test.ts`。
- 新增基线清单文件（如 `assets/upstream-openspec.lock.json`）。
- 更新 `README.md`、`README.zh.md`、`README.en.md`、`assets/prompts/bootstrap.md` 与双语 usage/reference/architecture 文档中的 skill 数量与 CLI 子命令清单。
- 不引入新依赖，不依赖上游 `openspec` CLI，不改变目录配置与工作区隔离契约。
