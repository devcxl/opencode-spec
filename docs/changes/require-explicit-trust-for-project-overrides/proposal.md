## Why

Project bootstrap and artifact-template overrides are read from the checkout and can influence high-priority model context or workflow output. OpenCode v2.0.26 does not give this plugin a verifiable user-confirmation channel or command-invocation provenance, so a plugin command cannot safely establish that the user—not model-generated or other API input—authorized those files.

Until the host provides that contract, fail closed: use packaged resources and do not read project overrides. This temporarily removes project customization rather than allowing repository content to authorize itself.

## What Changes

- Load bootstrap prompts and artifact templates from the installed package only; do not inspect project override paths.
- Do not add trust/revoke commands, a trust registry, or a caller-controlled CLI/environment authorization mechanism.
- Record the host limitation and the conditions required before a future change can safely restore project overrides.
- Reconcile active prompt/template planning artifacts and architecture documentation so they do not describe unconditional project-first loading.

## Capabilities

### New Capabilities
- `trusted-project-overrides`: Define the fail-closed boundary for project-supplied prompts and templates until a host-mediated user trust contract is available.

### Modified Capabilities
- None. Existing prompt and template requirements will be reconciled with this security boundary.

## Impact

- Affected code: plugin bootstrap/prompt loading and the bundled reference-script template loader.
- Affected tests: prove project override paths are not read and packaged/fallback behavior remains intact.
- No new dependency, trust store, command, or protocol change.
- Compatibility risk: existing project prompt and template overrides stop applying. No trust action is available in this change; restoring overrides requires a future host API that proves explicit user confirmation and establishes the same current-worktree root in plugin and script contexts.
