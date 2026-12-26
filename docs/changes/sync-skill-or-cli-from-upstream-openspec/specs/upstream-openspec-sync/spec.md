## Purpose

记录本插件内置 workflow skill 与参考脚本所对齐的上游 OpenSpec 基线，以及有意保留的差异，使每次上游同步都可追溯、可验证。

## ADDED Requirements

### Requirement: 固定上游基线版本

项目 MUST 维护一个上游基线清单文件（`assets/upstream-openspec.lock.json`），记录上游仓库、版本号、commit SHA、同步日期，以及每个内置 skill 对应的上游来源路径。

#### Scenario: 基线清单包含完整来源信息
- **WHEN** 读取 `assets/upstream-openspec.lock.json`
- **THEN** 包含 `repository`、`version`、`commit`、`syncedAt`、`skills` 映射与 `cli` 映射字段

#### Scenario: 内置 skill 未登记到基线
- **WHEN** `assets/skills/` 下存在某个 SKILL.md 目录未出现在基线清单的 `skills` 映射中
- **THEN** 漂移检查测试失败并指出缺失的 skill 名称

#### Scenario: 基线清单登记了不存在的 skill
- **WHEN** 基线清单的 `skills` 映射包含 `assets/skills/` 下不存在的目录
- **THEN** 漂移检查测试失败并指出多余的条目

### Requirement: 显式记录有意差异

基线清单 MUST 在 `divergences` 字段中列出本插件有意不支持的上游能力（至少包括 store、preset、lifecycle actions、config profile、custom schema、multi-repo），并说明原因。

#### Scenario: 查看差异清单
- **WHEN** 读取基线清单的 `divergences`
- **THEN** 每一项包含上游能力名称、本插件处理方式与简要原因

#### Scenario: 内置 skill 不要求未支持的上游能力
- **WHEN** 同步后的任一内置 SKILL.md 被执行
- **THEN** 不包含必须使用 store、preset、lifecycle actions、config profile、custom schema 或多仓命令才能完成本插件工作流的强制步骤
