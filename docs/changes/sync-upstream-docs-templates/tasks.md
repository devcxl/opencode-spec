## 1. 模板部署链路

- [x] 1.1 `assets/skills/_shared/references/openspec.js`：从插件包 `assets/templates/` 直接读取模板，不创建资源副本
- [x] 1.2 `getTemplate()`：使用包内模板，缺失时回退 `DEFAULT_TEMPLATES`；项目覆盖保持禁用
- [x] 1.3 `test/reference-scripts.test.ts`：覆盖项目模板不读取、包内模板可用、均缺失时回退 `DEFAULT_TEMPLATES`

## 2. 用户可见性同步

- [x] 2.1 `assets/prompts/bootstrap.md`：命令列表更新为全部 12 个（核心 4 + 扩展 8，分类展示）
- [x] 2.2 README.md / README.zh.md / README.en.md：同步为 13 技能 12 命令
- [x] 2.3 docs/zh/usage.md 与 docs/en/usage.md：同步技能与命令清单

## 3. 功能修复

- [x] 3.1 `assets/skills/openspec-onboard/SKILL.md`：移除 `openspec --version` CLI 前置检查，改为验证内置 JS 脚本存在
- [x] 3.2 `src/plugin/server.ts`：提取目录解析辅助函数，消除 env 副作用重复代码
- [x] 3.3 `test/plugin.test.ts`：新增测试（skills 临时目录含 templates / 目录解析优先级仍正确）

## 4. 验证

- [x] 4.1 运行 `npm run typecheck` 与 `npm test`，全部通过
- [x] 4.2 手动冒烟：`node assets/skills/_shared/references/openspec.js` 相关函数在新临时目录布局下正常工作

## Verification Notes
- 原项目覆盖优先行为已由 `require-explicit-trust-for-project-overrides` supersede；当前测试覆盖项目路径不读取、包内模板和默认兜底。
- bootstrap/README 三语/docs 双语已同步 12 命令 13 技能
- onboard 移除 CLI 检查；server.ts 提取 applyDirectoryCandidate；plugin 测试 15/15 通过
- 原验证记录对应临时复制与项目覆盖设计，当前实现已改为包内只读加载；新的全量验证结果记录在 `require-explicit-trust-for-project-overrides` tasks.md。
