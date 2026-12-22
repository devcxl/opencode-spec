## Context

当前状态：
- Skills 与模板从已安装插件包读取，不创建临时资源副本
- `getTemplate()` 读取包内 `assets/templates/`，缺失时回退 `DEFAULT_TEMPLATES`；不读取项目覆盖
- bootstrap.md / README / docs 描述 4 命令，实际 12 命令
- `server.ts` 中目录解析逻辑在插件工厂函数和 config 钩子中出现两次，依赖写 `process.env.OPENSPEC_DIR` 作为参考脚本（独立 node 进程）的唯一通信渠道

## Goals / Non-Goals

**Goals:**
- 让插件内置模板可被参考脚本直接读取
- 在宿主提供可验证的显式用户确认前，不检查或读取项目模板覆盖
- 所有文档（bootstrap/README/docs）与实际命令技能清单一致
- 简化 server.ts 目录解析，消除重复代码
- onboard 技能不依赖外部 CLI

**Non-Goals:**
- 不重构 `_openspecDir` 模块级状态机制（env 同步渠道保留，仅清理代码）
- 不处理 `docs/specs/` 空目录等 P2 级技术债
- 不更新三语 docs 中的 architecture/reference/release 文档（仅 usage.md）

## Decisions

**D1: 模板部署方式 — 从插件包只读加载**
- 选择：参考脚本根据自身包内路径直接读取 `assets/templates/`，不复制到临时目录或用户项目
- 理由：模板已随插件包发布；直接读取减少副本与生命周期管理

**D2: getTemplate 资源选择**
- 插件包模板 → `DEFAULT_TEMPLATES`
- 项目模板当前不读取：宿主命令回调不能证明授权由用户显式发起；不得用模型可触发的命令或 CLI 参数替代宿主确认

**D3: 参考脚本定位内置模板**
- openspec.js 位于 `<package>/assets/skills/_shared/references/openspec.js`，向上推导至 `<package>/assets/`，拼接 `templates/`
- 仅在包内模板缺失时回退 `DEFAULT_TEMPLATES`；读取错误仍显式传播

**D4: server.ts 目录解析提取**
- 提取 `resolveDirectoryPrecedence()` 辅助函数，集中处理 env > options > config 优先级
- 保留 env 写入（参考脚本需要），但只写一次、集中处理

**D5: onboard 前置检查**
- 用 `test -f` 验证 `.opencode/skills/_shared/references/openspec-cli.js` 存在
- 移除 `openspec --version` 与 "CLI not installed" 阻塞

## Risks / Trade-offs

- **项目自定义模板暂不可用**：恢复前置条件是宿主提供可信的用户确认来源，且插件与脚本能验证同一工作区身份
- **包内相对路径依赖布局**：`import.meta.url` 推导依赖 `assets/skills/_shared/references` 与 `assets/templates` 的相对位置；测试覆盖可防回归
- **bootstrap 长度**：12 命令分类列出会增加注入长度约 30 行——可接受，远小于上下文窗口
