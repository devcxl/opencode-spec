## Context

The plugin injects bootstrap content through a context hook, while standalone reference scripts select artifact templates from the workspace. Both currently read project-controlled files. OpenCode v2.0.26 (source tag commit `9b4ec5714d481559990db0a816d5dec19541a814`) does not expose command invocation provenance in `CommandInvocation`; the `session.command` route also does not distinguish direct user input from other API callers. The inspected plugin API has no host-mediated confirmation UI suitable for persisting a trust grant.

The host's active config root is `OPENCODE_CONFIG_DIR` when set; otherwise it is `$XDG_CONFIG_HOME/opencode` or `~/.config/opencode`. This path is available for a future user-level store, but knowing the location does not establish user intent. Also, `location.project.canonical` can identify the main checkout for a linked worktree, not the current worktree. The checked host contract does not establish that script workspace resolution always matches the plugin's current project directory.

## Goals / Non-Goals

**Goals:**
- Prevent project-controlled bootstrap and template files from being read by current consumers.
- Preserve packaged bootstrap/template loading and the existing packaged-template fallback.
- Keep the boundary shared by plugin and standalone script behavior without introducing a trust path that cannot be authenticated.
- Record precise host prerequisites for reconsidering project overrides.

**Non-Goals:**
- Do not implement a trust registry, grant/revoke action, project opt-in, CLI flag, or environment-variable authorization.
- Do not use `location.project.canonical` as the identity of a linked worktree.
- Do not change prompt/template contents or unrelated bootstrap de-duplication behavior.

## Decisions

### Use packaged resources only

`loadPrompt()` reads only from `packageRoot/assets/prompts/`. The reference-script template loader reads only from the package's `assets/templates/`, then retains `DEFAULT_TEMPLATES` as its missing-package fallback. Neither consumer resolves, stats, or reads a project override path. This is simpler and safer than an empty allowlist because no untrusted code path can create or invoke a grant.

### Defer user trust until the host can prove it

Do not register trust/revoke commands: a command callback cannot distinguish explicit user invocation from model-generated or other API invocation. Do not accept trust through the standalone CLI, because its caller and arguments are not proof of human intent. Reconsider only after a host-mediated confirmation API provides verifiable user action and the implementation can prove that the confirmed root is the same workspace used by the reference scripts.

If that future contract becomes available, bind trust to the real path of the current worktree (not a shared Git/main-worktree canonical path) and reject mismatches between plugin and script workspace identities. That identity/store design is intentionally not implemented here.

### Reconcile active precedence artifacts

Update the still-active prompt/template specs and related architecture documentation. Their unconditional project-first wording must not re-enter the main specs through a later sync or archive. Keep packaged template and `DEFAULT_TEMPLATES` fallback behavior.

## Risks / Trade-offs

- Existing project overrides stop applying, including overrides users intentionally created; there is no grant action in this change.
- A later restoration requires both a host-authenticated confirmation boundary and a tested plugin/script current-workspace identity contract. A config-directory path alone is insufficient.
- `location.project.canonical` may identify the main checkout rather than the current linked worktree; using it as a grant key could authorize a different checkout.
- No user data migration is needed. Reverting the loader change would re-enable project-controlled prompt/template reads, so rollback must be an explicit security decision.
