# Tasks: extract-system-prompts-to-markdown

## Implementation
- [x] 1.1 新建 `assets/prompts/bootstrap.md`，内容为原 bootstrap 硬编码字符串
- [x] 1.2 新建 `src/plugin/prompts.ts`，实现仅从插件包加载的 `loadPrompt(packageRoot, name)` 函数
- [x] 1.3 改造 `src/plugin/bootstrap.ts`：移除硬编码字符串，改为调用 `loadPrompt("bootstrap")`
- [x] 1.4 更新 `src/plugin/server.ts`：将 `packageRoot` 传递给 bootstrap 模块用于解析内置 prompt 路径

## Verification
- [x] 2.1 单元测试覆盖包内 prompt 加载、项目覆盖不读取和缺失行为
- [x] 2.2 单元测试覆盖 `getBootstrapContent()` 返回值正确
- [x] 2.3 运行 `npm run typecheck` 无错误
- [x] 2.4 运行 `npm test` 全部通过

## Verification Notes
- 原项目覆盖行为已由 `require-explicit-trust-for-project-overrides` supersede；当前实现与回归测试仅允许加载包内 bootstrap，缺失时明确失败。
