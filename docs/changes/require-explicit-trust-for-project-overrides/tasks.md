## 1. Verify host and trust boundaries

- [x] 1.1 Check the exact installed OpenCode host source/version for user config-root resolution, command invocation source, command working directory, and project identity semantics.
- [x] 1.2 Confirm that the plugin API cannot verify explicit user invocation and record the fail-closed decision; do not weaken the trust boundary to add a command-based grant.

## 2. Disable project override reads

- [x] 2.1 Load bootstrap prompts from the package only and test that a project override path is not read.
- [x] 2.2 Load artifact templates from the package only, retain `DEFAULT_TEMPLATES` fallback, and test that a project override path is not read.

## 3. Reconcile documentation and verify

- [x] 3.1 Reconcile active prompt/template change artifacts and user-facing architecture documentation so project-first loading is not restored by a later spec sync or archive.
- [x] 3.2 Record the host-confirmation limitation and the conditions for revisiting this decision in an ADR.
- [x] 3.3 Run focused tests, the full suite, typecheck, build, and `git diff --check`; inspect the final diff for unrelated changes.

## Verification Notes

- Checked OpenCode v2.0.26 source tag commit `9b4ec5714d481559990db0a816d5dec19541a814` and local `@opencode/plugin` 2.0.22. Config root: `OPENCODE_CONFIG_DIR`, otherwise `$XDG_CONFIG_HOME/opencode` or `~/.config/opencode`; `opencode debug paths` confirmed the environment override. `location.project.canonical` can point to the main worktree. `CommandInvocation` and the `session.command` route do not prove user invocation; no suitable confirmation API was found. Therefore this change implements packaged-only loading and no trust store/actions.
- 基于 OpenCode v2.0.26 source tag 9b4ec5714d481559990db0a816d5dec19541a814 确认 CommandInvocation/session.command 不提供可信调用来源，且插件 API 无 host-mediated 用户确认入口。设计收敛为 packaged-only、无授信命令/注册表/CLI 授权；proposal/spec/design/tasks 已同步此决策。
- 移除项目 bootstrap/template 覆盖读取；bootstrap 仅从 package assets/prompts 加载，模板仅从 package assets/templates 加载并保留 DEFAULT_TEMPLATES fallback。项目覆盖路径以目录形式构造，读取将失败，测试确认插件 context hook/参考脚本仍走内置资源。最终定向测试 40/40 通过。
- 已协调 extract-system-prompts-to-markdown、load-skills-from-package-assets、sync-upstream-docs-templates 三个未归档 change 的 proposal/design/spec/tasks 中项目优先表述，更新 docs/zh/architecture.md 与 docs/en/architecture.md 为包内资源优先，并新增 ADR 0002 记录宿主确认限制、风险和重新评估条件。全文检索未发现未加限定的项目优先要求；git diff --check 通过。
- 最终验证通过：定向测试 40/40、全量测试 54/54、npm run typecheck、npm run build、git diff --check。对照检索调用点确认 prompt/template consumer 仅使用包内资源；四个受影响 OpenSpec change 均 allArtifactsComplete/applyReady。最终检查未发现与本请求无关的新增修改；未归档、未提交。
