# Disable project prompt and template overrides without host-verifiable confirmation

Accepted 2026-10-14.

OpenCode v2.0.26 (source tag commit `9b4ec5714d481559990db0a816d5dec19541a814`) does not expose invocation provenance in the plugin `CommandInvocation`; the `session.command` route does not distinguish explicit user input from other API callers. The inspected plugin API also has no host-mediated confirmation UI suitable for recording a trust decision. A config-root path identifies storage, not user intent.

Therefore the plugin and its reference scripts load bootstrap prompts and artifact templates only from the installed package. They do not inspect project override paths and provide no trust/revoke command, registry, CLI option, or environment authorization. This avoids allowing model-generated instructions or repository content to create a trust grant.

The trade-off is that existing project prompt and template customizations stop applying. No user data migration is required. Reverting this decision would restore repository-controlled prompt/template loading and is therefore a security decision, not a routine rollback.

Reconsider only when the host exposes an explicit confirmation mechanism whose provenance cannot be supplied by model/API invocation, and a regression test proves the confirmed root is the same current worktree used by reference scripts. A future grant must be keyed to the current worktree's real path, not `location.project.canonical`, which may identify the main checkout for a linked worktree. Track this revisit condition in `docs/changes/require-explicit-trust-for-project-overrides/tasks.md`.
