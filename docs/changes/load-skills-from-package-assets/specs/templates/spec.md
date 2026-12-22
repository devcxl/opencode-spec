## MODIFIED Requirements

### Requirement: 模板包资源加载与默认兜底

参考脚本 MUST 按以下顺序选择 artifact 模板，第一个存在的文件胜出；在宿主提供可验证的显式用户确认机制前，MUST NOT 检查或读取项目覆盖路径：

1. 当前安装的插件包内置目录 `assets/templates/<name>.md`
2. 硬编码的 `DEFAULT_TEMPLATES`

#### Scenario: 项目模板覆盖存在
- **WHEN** 项目目录 `.opencode/opencode-spec/templates/<name>.md` 存在
- **THEN** `getTemplate()` 不检查、不读取该路径，并继续加载插件包模板

#### Scenario: 使用插件包内置模板
- **WHEN** 插件包内含对应模板
- **THEN** `getTemplate()` 从当前插件包的 `assets/templates/` 返回该模板内容
- **AND** 插件初始化不需要将模板复制到临时目录

#### Scenario: 插件包内置模板缺失
- **WHEN** 插件包内置模板文件不存在
- **THEN** `getTemplate()` 回退到对应的 `DEFAULT_TEMPLATES` 内容

#### Scenario: 插件包内置模板读取失败
- **WHEN** 插件包内置模板文件存在但无法读取
- **THEN** `getTemplate()` 传播读取错误，不静默回退

## REMOVED Requirements

### Requirement: 插件启动时复制内置模板

插件启动时 MUST NOT 将 `assets/templates/` 复制到临时目录。参考脚本直接从当前安装的插件包读取内置模板。
