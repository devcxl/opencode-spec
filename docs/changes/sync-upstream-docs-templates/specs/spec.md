## Purpose
插件内置的 artifact 模板（proposal/design/spec/tasks）从插件包加载，缺失时使用硬编码默认模板。宿主提供可验证的显式用户确认契约前，不读取项目模板覆盖。

## ADDED Requirements

### Requirement: 插件包模板加载与默认兜底

参考脚本的 `getTemplate()` MUST 按顺序选择以下来源，第一个存在的文件胜出，并 MUST NOT 检查或读取项目覆盖路径，除非未来变更满足宿主确认要求：

1. 插件包内置目录 `assets/templates/<name>.md`
2. 硬编码的 `DEFAULT_TEMPLATES`

#### Scenario: 项目模板覆盖存在
- **WHEN** 项目目录 `.opencode/opencode-spec/templates/proposal.md` 存在
- **THEN** `getTemplate("proposal")` 不检查、不读取该文件，并继续选择插件包模板

#### Scenario: 插件包内置模板可用
- **WHEN** 插件包内包含 `assets/templates/proposal.md`
- **THEN** `getTemplate("proposal")` 返回插件内置模板内容（新格式）

#### Scenario: 插件内置模板也不可用
- **WHEN** 插件内置模板目录缺失（如脚本被单独拷贝运行）
- **THEN** `getTemplate("proposal")` 回退到硬编码 `DEFAULT_TEMPLATES` 内容

### Requirement: bootstrap 提示列出全部命令

`assets/prompts/bootstrap.md` 的 slash command 列表覆盖全部 12 个命令，按功能分类展示，控制注入长度。

#### Scenario: 会话注入 bootstrap
- **WHEN** 新会话首条用户消息被注入 bootstrap 内容
- **THEN** 列表中包含 `/opsx-propose`、`/opsx-explore`、`/opsx-apply`、`/opsx-archive` 以及 8 个扩展命令（new-change、continue-change、ff-change、update-change、verify-change、sync-specs、bulk-archive、onboard）

### Requirement: onboard 技能不依赖外部 CLI

`openspec-onboard` 技能的前置检查验证插件内置 JS 参考脚本存在，而非检查外部 `openspec` CLI。

#### Scenario: 检查内置脚本
- **WHEN** 用户运行 `/opsx-onboard`
- **THEN** 前置检查验证 `.opencode/skills/_shared/references/openspec-cli.js` 存在，不执行 `openspec --version`
