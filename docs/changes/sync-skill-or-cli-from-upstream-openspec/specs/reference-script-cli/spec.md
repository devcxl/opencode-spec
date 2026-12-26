## ADDED Requirements

### Requirement: validate 子命令

统一 CLI MUST 提供 `validate --change=<name>` 子命令，返回既有 `validateChange` 的校验结果 JSON；参数错误或校验执行失败时 MUST 输出 JSON 错误并以非零状态退出。

#### Scenario: 校验存在的变更
- **WHEN** 执行 `validate --change=<name>` 且变更包含合法 planning artifacts
- **THEN** stdout 返回包含 `valid`、`errors`、`warnings`、`files`、`slug` 的 JSON，且 `valid` 为 true

#### Scenario: 缺少 artifacts
- **WHEN** 执行 `validate --change=<name>` 且变更缺少 proposal 或 tasks 等 artifact
- **THEN** 返回 `valid: false` 并在 `errors` 中列出缺失项

#### Scenario: 参数缺失
- **WHEN** 执行 `validate` 且未提供 `--change`
- **THEN** 输出 JSON 错误到 stderr 并以非零状态退出

### Requirement: verify 子命令

统一 CLI MUST 提供 `verify --change=<name>` 子命令，返回既有 `verifyChange` 的归档就绪校验结果 JSON。

#### Scenario: 存在未完成任务
- **WHEN** 执行 `verify --change=<name>` 且 tasks.md 存在未勾选任务
- **THEN** 返回 `readyToArchive: false`，`pendingTaskIds` 包含未完成任务 ID

#### Scenario: 所有任务完成且校验通过
- **WHEN** 执行 `verify --change=<name>` 且 artifacts 完整、任务全部完成
- **THEN** 返回 `readyToArchive: true` 且 `critical` 为空数组

### Requirement: 新子命令保持既有 CLI 契约

`validate` 与 `verify` MUST 复用统一 CLI 的 JSON 输出、参数校验与工作区隔离行为：逐次调用通过 `OPENSPEC_DIR` 选择目录，路径访问保持在项目工作区内，且不新增依赖。

#### Scenario: 目录隔离
- **WHEN** 以 `OPENSPEC_DIR='docs'` 执行 `validate` 或 `verify`
- **THEN** 仅读写该项目 `docs` 目录下的 change 数据

#### Scenario: 未知参数被拒绝
- **WHEN** 执行 `validate --change=<name> --unknown=1`
- **THEN** 返回 JSON 错误并以非零状态退出
