# Spec: extract-system-prompts-to-markdown

## Requirements

1. bootstrap 消息必须从 `assets/prompts/bootstrap.md` 加载，而非硬编码
2. 提供 `loadPrompt(packageRoot, name)` 函数，只从插件包资源加载，不得读取项目覆盖
3. `loadPrompt` 在文件不存在时返回空字符串；bootstrap 加载器必须显式报告必需资源缺失
4. 保留 `getBootstrapContent()` 的对外接口签名不变，调用方不受影响
5. `.opencode/opencode-spec/prompts/<name>.md` 当前不作为资源来源

## Behavior

- `loadPrompt(packageRoot, "bootstrap")` 只读取 `assets/prompts/bootstrap.md`
- 项目目录下即使存在 `.opencode/opencode-spec/prompts/bootstrap.md`，也不检查、不读取
- 插件内置 bootstrap 文件缺失时，`loadBootstrap()` 明确失败
- `src/plugin/bootstrap.ts` 改为调用 `loadPrompt("bootstrap")`
- 清理：`src/plugin/bootstrap.ts` 中的硬编码字符串移至 `assets/prompts/bootstrap.md`

## Acceptance Criteria

1. `assets/prompts/bootstrap.md` 文件存在，内容与原 hardcode 一致
2. `loadPrompt(packageRoot, "bootstrap")` 返回 `assets/prompts/bootstrap.md` 内容
3. 项目 prompt 覆盖路径不影响 bootstrap 加载，且不会被读取
4. `getBootstrapContent()` 行为不变，结果与之前一致
5. 所有现有测试通过
