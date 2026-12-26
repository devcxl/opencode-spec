## Purpose

定义内置 workflow skill 与固定上游 OpenSpec 基线之间的同步约束，确保 skill 指令既跟随上游更新，又在插件包内自包含且可通过统一参考脚本执行。

## ADDED Requirements

### Requirement: Skill 指令与固定上游基线保持一致

除有意差异与本地适配外，每个内置 skill 的 SKILL.md 主体 MUST 与基线清单指定的上游版本内容保持一致，并使用 OpenCode 兼容的 frontmatter（`name`、`description`、`compatibility: opencode`）。

#### Scenario: 上游 skill 已同步
- **WHEN** 检查任一登记在基线清单中的内置 skill
- **THEN** 其主体结构、步骤与 guardrails 对应基线上游版本的对应 skill，且差异仅限于本插件适配内容

#### Scenario: 本地适配不改变 frontmatter 契约
- **WHEN** 插件加载内置 skill
- **THEN** frontmatter 可被 `loadSkills` 正常解析，且源文件保持不变

### Requirement: CLI 调用统一改写为插件包内入口

内置 skill 中的命令行示例 MUST 使用 `.opencode/skills/_shared/references/openspec-cli.js` 占位路径调用本插件统一 CLI，MUST NOT 要求用户安装或调用上游 `openspec` 可执行文件；上游子命令 MUST 映射到本插件已提供的子命令。

#### Scenario: Skill 不包含上游 CLI 直接调用
- **WHEN** 扫描同步后的内置 SKILL.md 命令行示例
- **THEN** 不存在以 `openspec ` 作为可执行命令的示例（说明性文字除外）

#### Scenario: 渲染后路径被重写
- **WHEN** `loadSkills` 渲染同步后的 skill
- **THEN** 内容中的 `.opencode/skills/` 占位符被替换为插件包内路径，并注入逐次调用的 `OPENSPEC_DIR`

#### Scenario: 子命令映射有效
- **WHEN** skill 示例调用某个 `openspec-cli.js` 子命令
- **THEN** 该子命令存在于 `openspec-cli.js` 支持的命令列表中

### Requirement: 新增总入口 skill `openspec`

插件 MUST 内置并注册上游总入口 skill `openspec`，其路由表 MUST 覆盖全部已注册的核心 workflow skill。

#### Scenario: 总入口 skill 被注册
- **WHEN** 插件完成 skills 注册
- **THEN** 注册结果中存在 id 为 `openspec` 的 skill，且其内容包含 workflow skill 路由表

#### Scenario: 路由表技能均存在
- **WHEN** 校验 `openspec` skill 路由表中的每个 skill 名称
- **THEN** 每个名称都能在注册结果中找到对应核心 skill 或其上游标准别名

### Requirement: Skill 自包含，不依赖运行时额外 reference 文件

内置 SKILL.md MUST 内联其工作流所需的全部指令；MUST NOT 依赖只能通过相对路径读取的 `references/*.md` 文件才能执行。

#### Scenario: Skill 不引用未打包加载的 reference 文件
- **WHEN** 扫描同步后的内置 SKILL.md
- **THEN** 不包含指向 `references/` 目录的必需读取步骤，且删除 `assets/skills` 下任意 `references/` 子目录后 skill 指令仍然完整

#### Scenario: 上游 references 内容保留
- **WHEN** 上游基线中某个 skill 通过 `references/*.md` 提供创建 change、项目恢复、生命周期说明等必需指引
- **THEN** 同步后的 SKILL.md 已包含这些指引中适用于本插件的部分
