# Design: extract-system-prompts-to-markdown

## Overview

将 bootstrap 消息从 TypeScript 硬编码抽离为 Markdown 文件，建立只从插件包加载的 `loadPrompt` 函数。项目级覆盖在获得可验证的宿主用户确认契约前保持禁用。

## Goals

- bootstrap 消息可维护性提升：修改只需编辑 .md 文件，无需重新编译
- 模式统一：所有提示词都是从 Markdown 文件中加载
- 安全边界：加载器不接收项目目录，不检查或读取项目 prompt 覆盖

## Constraints

- `getBootstrapContent()` 对外接口签名不能变，现有调用方不受影响
- 启动时加载，不做运行时热重载
- 加载失败时必须有兜底，不能导致插件崩溃

## Technical Approach

### 目录结构

```
assets/
└── prompts/
    └── bootstrap.md          # bootstrap 消息 Markdown 文件

# 项目覆盖路径 `.opencode/opencode-spec/prompts/<name>.md` 当前不读取
```

### `loadPrompt(name)` 实现

```typescript
async function loadPrompt(packageRoot: string, name: string): Promise<string> {
  // 只加载插件包内置资源，不解析项目目录
  const builtinPath = resolveBuiltinPromptPath(name)
  if (existsSync(builtinPath)) return readFile(builtinPath, "utf8")
  return ""
}
```

### `getDefaultPrompt` 兜底

当前 loader 在资源缺失时返回空字符串；`loadBootstrap()` 对缺失 bootstrap 显式报错。不得以项目文件作为兜底。

### bootstrap.ts 改造

移除硬编码字符串，改为调用 `loadPrompt("bootstrap")`。

## Alternatives Considered

1. **YAML 配置文件**：比纯 Markdown 更结构化，但增加了 frontmatter 复杂度，且与现有 commands 风格不一致
2. **单一 prompts.json**：集中管理但不如 Markdown 文件直观，不利于版本对比
3. **仅从项目目录加载**：简化实现但失去了插件自包含性

## Impacted Files / Modules

| 文件 | 变更类型 |
|------|---------|
| `assets/prompts/bootstrap.md` | 新增 |
| `src/plugin/prompts.ts` | 新增 |
| `src/plugin/bootstrap.ts` | 改造 |
| `src/plugin/server.ts` | 传递 packageRoot 给 bootstrap |
| `src/index.ts` | 可能需导出新函数 |

## Risks and Mitigations

- **风险**：`loadPrompt` 文件读取失败 → 兜底返回内置字符串
- **风险**：旧项目覆盖不再生效 → 使用插件包内置 prompt；未来恢复覆盖须先具备可验证的宿主确认机制
