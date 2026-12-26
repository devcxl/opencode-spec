## Context

当前内置 skills（`assets/skills/openspec-*`）共 12 个，均为早期同步的旧版指令，整体约 1,730 行；上游 `Fission-AI/OpenSpec` 2.4.2 的 skill 指令为 13 个（新增总入口 `openspec`）并包含 `references/*.md`，整体约 2,798 行。插件通过 `loadSkills()` 只读取每个 skill 目录下的 `SKILL.md` 并把 `.opencode/skills/` 占位符改写为包内路径，同时在内存中注入 `OPENSPEC_DIR`。统一 CLI 目前只暴露 `list`、`new-change`、`status`、`instructions`、`prepare-apply`、`mark-tasks`、`archive`，但 `openspec.js` 已实现 `validateChange` 与 `verifyChange` 两个未暴露的导出。

约束来自 ADR 0001 与 ADR 0002：不依赖上游 `openspec` CLI；不读取项目 prompt/template 覆盖；参考脚本只能访问当前项目工作区；不改变包内只读资源加载模型。

## Goals / Non-Goals

**Goals:**
- 用一个固定上游版本（2.4.2，commit `4f1cfc7`）的基线清单管理内置 skills 与 CLI 来源。
- 让 12 个既有内置 skill 与新增的总入口 skill `openspec` 的内容同步到该基线，并改写为调用插件包内统一 CLI 的可执行指引。
- 把上游当前 workflow skill 依赖的 `validate`、`verify` 能力接入统一 CLI。
- 用离线测试保证基线清单、skill 内容、CLI 子命令三者不漂移。

**Non-Goals:**
- 不实现上游的 store、workset、preset、lifecycle actions、config profile、自定义 schema、多仓、全局 install/update、`doctor`/`show`/`context`/`schemas`/`templates` 等命令。
- 不为 `instructions` 增加上游 `create` / `apply` / `archive` 这类上下文与操作指引聚合语义（本地用 `instructions <artifact>` 与 `prepare-apply`）。
- 不引入上游 CLI 运行时依赖、不联网执行同步、不新增 npm 依赖。
- 不翻译 skill 正文，不实现项目级 skill/prompt/template 覆盖。
- 不改变 `archive` 由 agent 合并 delta specs 的既有语义。

## Decisions

### D1: 基线清单放在 `assets/upstream-openspec.lock.json`

结构包含：`repository`（`Fission-AI/OpenSpec`）、`version`（`2.4.2`）、`commit`（`4f1cfc7`）、`syncedAt`、`skills`（本地目录名 → `{ upstreamPath }`）、`cli`（上游命令 → 本地子命令或 `unsupported`）、`divergences`（数组，每项含 `capability`、`handling`、`reason`）。

放在 `assets/` 使其随 npm 包发布，测试和用户都可核对。不选择放 `docs/`，因为运行时包不应依赖未发布的文档目录。

### D2: 同步范围与 skill 命名

- 同步上游全部 13 个 skill 主体：12 个既有 skill + 新增 `assets/skills/openspec/SKILL.md`（总入口/路由）。
- 保留现有目录名 `openspec-apply`、`openspec-archive`，避免破坏已注册 id；通过现有 `SKILL_ALIASES` 继续注册上游标准名 `openspec-apply-change`、`openspec-archive-change`。其余目录与上游同名。
- 注册结果由 12 核心 + 2 别名（14）变为 13 核心 + 2 别名（15）。
- `openspec` 路由表中的 skill 名按上游写法（如 `openspec-apply-change`），测试验证这些名称都能在注册结果中找到。

### D3: 上游 references 内联进 SKILL.md

`loadSkills()` 只把 `SKILL.md` 的 body 作为 skill content 注入，不注册同目录 `references/` 文件，OpenCode 运行时不保证 agent 能按相对路径读取包内文件。因此同步时把上游 `references/*.md` 中适用于本工作流的内容（创建 change、项目恢复、路由、帮助等）合并进对应 SKILL.md，不在包内保留运行时必需的 `references/` 目录。代价是单个 skill 变长，但保证 skill 自包含且无需改动加载器。

### D4: CLI 调用映射

同步 skill 时按下表改写命令示例：

| 上游用法 | 插件内用法 |
|---|---|
| `openspec list --json` | `node .opencode/skills/_shared/references/openspec-cli.js list` |
| `openspec new change <name>` | `... new-change "<name>"` |
| `openspec status --change <name> --json` | `... status "<name>"` |
| `openspec instructions <id> --change <name> --json` | `... instructions <id> --change="<name>"` |
| `openspec instructions apply --change <name>` | `... prepare-apply --change="<name>"` |
| `openspec validate --change <name>` | `... validate --change="<name>"`（本次新增） |
| `openspec verify --change <name>` | `... verify --change="<name>"`（本次新增） |
| `openspec archive ...` | `... archive --change="<name>" --specs-state=<synced\|skipped\|none>` |
| `openspec init/update/store/preset/config/schemas/lifecycle/...` | 删除或改写为插件已有流程；差异记入 `divergences` |

所有示例统一使用 `.opencode/skills/` 占位符，由 `renderScriptCalls` 在内存中改写并注入 `OPENSPEC_DIR`，skill 源文件不写入真实包路径。

### D5: `validate` / `verify` 子命令只做分发

在 `openspec-cli.js` 的 switch 中增加两个 case，使用现有 `validateArguments` 校验 `--change` 必填、拒绝未知参数：`validate` 以 `{ strict: true }` 模式返回 `validateChange(workspace, name, { strict: true })`，缺失 planning artifacts 计为 `errors`；`verify` 返回 `verifyChange(workspace, name)` 的结果。未提供 `--change` 或参数非法时沿用 `runJsonCli` 的 JSON 错误与非零退出。校验规则与 `verifyChange` 的 `readyToArchive` 判定逻辑不变。不选在 CLI 里新增 `--specs`/`--all` 模式，因为本插件没有主 specs 全量校验语义。

### D6: 漂移检查用离线测试

在 `test/reference-scripts.test.ts`（或新测试文件）增加：
- 读取 lock 与 `assets/skills/*/SKILL.md` 目录集合双向比对；
- 扫描每个 SKILL.md 中的 `openspec-cli.js <subcommand>`，确认子命令在 CLI 支持列表内；
- 确认 SKILL.md 不包含直接以 `openspec ` 开头的可执行示例，也不包含对 `references/` 文件的必需读取指令；
- 校验 `divergences` 覆盖约定的上游能力清单。

测试不访问网络、不拉取上游仓库，避免 CI 依赖外部网络；上游内容比对由同步时人工核对，测试负责防本地清单/命令漂移。

### D7: 文档与数量同步

更新 README 三语版、`assets/prompts/bootstrap.md`、`docs/{zh,en}/{usage,reference,architecture}.md` 的 skill 数量与清单（13 核心技能），补充 `openspec` 总入口 skill 与 `validate`/`verify` 子命令说明，更新 `test/plugin.test.ts` 注册数量断言（15 skills）。

## Risks / Trade-offs

- **上游 skill 体积与信息密度变化**：同步后单个 SKILL.md 变长，注入上下文增大；通过只内联本插件适用的 references 段落控制长度。
- **上游能力泄漏**：上游 2.4.2 大量步骤默认存在 store/lifecycle/config，机械同步会引入不可用命令；必须逐 skill 审计，差异写入 `divergences`，漂移测试兜底。
- **命名与路由不一致**：上游路由表使用 `openspec-apply-change` 等标准名，而本地主 id 是 `openspec-apply`；依赖现有别名机制，测试需覆盖别名可达性。
- **archive 语义差异**：上游 `openspec archive` 可做确定性合并，本插件要求 agent 合并并显式传 `--specs-state`；同步 archive skill 时必须保留本地流程。
- **测试脆弱性**：对 SKILL.md 文本做关键词/命令扫描容易误伤说明性文字；规则限定在代码块中的命令行示例。
- **回滚**：回退 `assets/skills`、`openspec-cli.js`、lock、文档与测试即可，无用户数据迁移。
