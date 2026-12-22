---
slug: "extract-system-prompts-to-markdown"
createdAt: "2026-07-05T19:23:49.137Z"
---

# Proposal: extract-system-prompts-to-markdown

## Summary

将插件中硬编码在 TypeScript 里的系统提示词（bootstrap 消息）抽离为独立的 Markdown 文件，并从插件包资源加载。项目级 prompt 覆盖暂不启用；只有后续宿主提供可验证的用户确认机制后才能恢复。

## Motivation

当前插件有 4 类提示词，加载方式不统一：
- **bootstrap 消息**：硬编码在 `src/plugin/bootstrap.ts` 中，修改需重新编译
- **command 模板**：已从 `assets/commands/*.md` 加载
- **artifact 模板**：已从 `assets/templates/*.md` 加载
- **skill 指令**：已从 `assets/skills/*/SKILL.md` 加载

bootstrap 是唯一硬编码的提示词，不符合"提示词即 Markdown 文件"的统一模式。将其抽为独立资源可统一维护与版本控制，也为后续更多系统提示词的外部化奠定基础。

## Scope

- 新增 `assets/prompts/` 目录，放入 bootstrap 等系统提示词的 Markdown 文件
- 新增 `src/plugin/prompts.ts`，提供只从插件包加载的 `loadPrompt(packageRoot, name)` 函数；不得读取项目目录覆盖
- 改造 `src/plugin/bootstrap.ts` 改为通过 `loadPrompt` 加载
- 更新测试覆盖

## Non-Goals

- 不动已有的 commands / templates / skills 加载逻辑
- 不动已有的 skill reference JS 脚本
- 不做完整的 i18n 方案
- 不做运行时热重载

## Risks

- 若内置 bootstrap 文件不存在，插件必须明确失败，不得回退读取项目文件
