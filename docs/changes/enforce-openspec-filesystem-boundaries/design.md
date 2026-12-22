## Context

Plugin setup rejects absolute and `..`-containing directory values, but the bundled CLI can also be invoked directly and `openspecRoot()` reads `process.env.OPENSPEC_DIR` without applying that contract. The shared workflow module uses path-based `access`, `readFile`, `mkdir`, and `writeFile` calls. Its recursive listing treats symlinks as files, and reads follow them. Existing archive checks protect the move target, not general artifact discovery or scaffold writes.

The threat addressed here is an untrusted or changed project tree containing symlinks that point outside the project. It does not assume that repository content is safe merely because Git tracks it. The change must preserve ordinary project-relative workspaces and existing JSON CLI result/error contracts.

## Goals / Non-Goals

**Goals:**
- Apply one project-relative workspace policy to plugin-driven and direct CLI execution.
- Prevent reads of symlinked workflow inputs and prevent writes escaping the canonical project root.
- Centralize the filesystem checks used by workflow operations so discovery and direct reads cannot bypass them.
- Fail before external data is read or external paths are created or modified.

**Non-Goals:**
- Do not change artifact, schema, archive, or CLI output semantics for ordinary in-project files.
- Do not add a dependency or support absolute `OPENSPEC_DIR` values.
- Do not silently skip unsafe files; an incomplete artifact view would be misleading.
- Do not claim protection against a hostile local process that races filesystem entries between validation and use; report this residual risk rather than claiming race-free confinement.

## Decisions

### Enforce workspace validation at the reference-script boundary

Normalize the environment value in the shared reference-script layer using the same documented contract as plugin setup: trim it, use the default for an empty value, and reject absolute paths, NUL, or any `..` path segment. Keep validation close to the filesystem operations so direct CLI use cannot bypass the plugin's earlier check. Resolve the workspace once per CLI invocation and keep it as invocation-local immutable state; do not mutate `process.env` or store a module-global current workspace.

### Use a narrow filesystem boundary for workflow operations

Move the checks into a small reference-script filesystem module exposing only the operations currently needed by the domain layer: safe recursive listing, safe text reads, directory creation, text writes, and project-contained moves. Keep it stateless and scoped to the current project/workspace. Do not build a general filesystem abstraction or add a dependency.

For discovered workflow inputs, use `lstat` semantics and reject symbolic-link entries before returning or reading them. Apply the same check to direct reads, not only recursive discovery, so exact-path artifact lookup cannot follow a link missed by the walker. Report the project-relative path and operation, but never include target contents.

For writes and moves, resolve the canonical project root and verify the real source and destination boundaries before any side effect. For not-yet-created write targets, validate the nearest existing ancestor and the remaining relative suffix. Allow a symlinked path only when its resolved target remains inside the canonical project root; reject an escaping target before mutation. Archive moves must use the same boundary rather than checking a source only relative to a potentially redirected `changesRoot`. This preserves safe in-project aliases while blocking the reproduced `openspec -> outside` cases for both scaffold creation and archiving.

### Preserve operation-level behavior on safe paths

Keep `openspec-cli.js` responsible for argument parsing and JSON serialization. The filesystem boundary returns normal data or throws a diagnostic error; the existing CLI error path serializes the failure to stderr with a non-zero exit. Add tests through exported domain operations and the CLI so both direct calls and user-facing commands exercise the checks.

### Fail closed on input symlinks, but report rather than skip

The existing sync-specs guidance already says not to follow symlinks. Rejecting all symlinked workflow inputs matches that contract, including links whose targets happen to be inside the project. For write paths, containment is the primary rule: an in-project symlink target is permitted, while an outside target is rejected. This avoids expanding the behavior change beyond the untrusted-read contract.

## Risks / Trade-offs

- Projects that intentionally use symlinks for delta specs or workspace roots will now get an actionable error. They can replace the link with regular files or use an ordinary project-relative directory.
- Canonicalization and `lstat` checks reduce accidental and repository-controlled escapes, but path-based checks can race with a separate process replacing entries between check and use. The implementation must validate immediately before each side effect and must not claim protection against a concurrent same-user filesystem attacker.
- Failure should be explicit rather than silently omitting a linked artifact; otherwise status and instructions could incorrectly imply that a change is complete.
- Regression tests must cover file links, directory links, output-root links, archive moves through a linked root, direct CLI `OPENSPEC_DIR` values, and normal nested relative directories on supported platforms. Symlink tests should skip only when the platform cannot create symlinks, with that limitation reported.
- Rollback is a code revert; no persisted data migration is introduced. Existing outside locations modified by a prior run require manual inspection and are not automatically cleaned up.
