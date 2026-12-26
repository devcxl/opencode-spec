## 1. 上游基线与差异清单

- [x] 1.1 新增 `assets/upstream-openspec.lock.json`：记录 `repository`、`version`（2.4.2）、`commit`（4f1cfc7）、`syncedAt`、`skills`（本地目录 → `{ upstreamPath }`，含新增 `openspec`）、`cli` 映射与 `divergences` 数组
- [x] 1.2 在 `divergences` 中记录 store、preset、lifecycle actions、config profile、custom schema、multi-repo 等不支持能力的处理方式与原因
- [x] 1.3 在 `docs/zh/architecture.md` 与 `docs/en/architecture.md` 说明上游基线清单位置与同步范围/差异记录方式

## 2. Skill 指令同步

- [x] 2.1 将 12 个既有 `assets/skills/openspec-*/SKILL.md` 主体同步到基线版本，保留 OpenCode frontmatter 与现有目录名/别名，补入上游 planning boundary、project root 检查、JSON 指令流程等更新
- [x] 2.2 新增 `assets/skills/openspec/SKILL.md` 总入口 skill，路由表覆盖全部核心 workflow skill
- [x] 2.3 将上游 `references/*.md` 中适用于本插件的指引（create-change、project-recovery、routing/help 等）内联进对应 SKILL.md，不保留运行必需的 `references/` 目录
- [x] 2.4 按设计映射表把所有命令行示例改写为 `.opencode/skills/_shared/references/openspec-cli.js <subcommand>`，删除或改写依赖 store/preset/lifecycle/config/custom schema 的上游命令
- [x] 2.5 保留本地语义差异：`archive` 仍由 agent 合并 delta specs 并显式传 `--specs-state`，`prepare-apply` 替代 `instructions apply`

## 3. CLI 子命令补齐

- [x] 3.1 在 `assets/skills/_shared/references/openspec-cli.js` 新增 `validate --change=<name>` 子命令，调用 `validateChange` 并沿用参数校验与 JSON 错误输出
- [x] 3.2 在 `assets/skills/_shared/references/openspec-cli.js` 新增 `verify --change=<name>` 子命令，调用 `verifyChange`
- [x] 3.3 在 `test/reference-scripts.test.ts` 增加 `validate`/`verify` 的通过、缺参、未知参数与目录隔离用例

## 4. 注册、文档与漂移检查

- [x] 4.1 更新 `test/plugin.test.ts`：注册数量断言为 13 核心 skill + 2 别名（15），校验 `openspec` 总入口已注册且路由表引用的 skill/别名可达
- [x] 4.2 增加离线漂移检查测试：lock 与 `assets/skills/*/SKILL.md` 集合双向一致、SKILL.md 代码块中的 CLI 子命令均受支持、不存在直接调用上游 `openspec` 的可执行示例与 `references/` 必需读取
- [x] 4.3 更新 `assets/prompts/bootstrap.md`、`README.md`、`README.zh.md`、`README.en.md` 与 `docs/{zh,en}/{usage,reference,architecture}.md`：skill 数量、总入口 skill 与 `validate`/`verify` 子命令
- [x] 4.4 运行 `npm run typecheck` 与 `npm test`，全部通过，并在 Verification Notes 记录结果

## Verification Notes
- 已新增 assets/upstream-openspec.lock.json（2.4.2 / 4f1cfc7、13 个 skills 映射、cli 映射、8 项 divergences）；双语 architecture 已补充上游同步基线说明
- 12 个既有 skill 已同步上游 2.4.2 主体并适配本地 CLI；新增 assets/skills/openspec/SKILL.md 路由技能；上游 references 指引已内联；所有示例改写为 .opencode/skills 占位符调用统一 CLI；archive/prepare-apply 本地语义保留
- openspec-cli.js 新增 validate（strict）与 verify 子命令；reference-scripts.test.ts 新增通过/缺参/未知参数/未完成任务/OPENSPEC_DIR 隔离用例
- plugin.test.ts 更新为 13 核心技能+2 别名（15）并验证 openspec 路由表可达；新增 test/upstream-sync.test.ts 离线漂移检查（6 用例）；bootstrap/README 三语/usage/reference/architecture 双语已更新；npm run typecheck 与 npm test 全部通过（5 个测试文件、67 个用例），git diff --check 无输出
