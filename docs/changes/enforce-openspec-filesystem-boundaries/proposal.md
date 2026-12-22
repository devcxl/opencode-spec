## Why

The current plugin validates `OPENSPEC_DIR` lexically, but the reference-script layer still trusts its environment value and follows filesystem symlinks. In the current code, recursive discovery returns symlink entries as files and `getArtifactInstructions` reads them with `readOptionalText`; a committed symlink can therefore expose a file outside the project to the model. Separately, a project-level `openspec` symlink can redirect scaffold writes outside the project. Both behaviors violate the workflow's project-scoped filesystem boundary.

These paths were reproduced on the current `master` using temporary fixtures: an instructions result included an external symlink target, and `createChangeScaffold` created its output through an `openspec` symlink. No real user data was accessed.

## What Changes

- Enforce the project-relative `OPENSPEC_DIR` contract at the reference-script boundary, not only in plugin setup.
- Prevent workflow reads from following symlinks in discovered change/spec files and directories; report a clear path-specific error instead of silently reading the target.
- Ensure workflow reads and mutations, including archive moves, cannot escape the canonical project root through symlinked OpenSpec roots or parent directories.
- Add regression coverage proving that outside files are not returned to the model and outside locations are not modified, while ordinary in-project workflows continue to work.

## Capabilities

### New Capabilities
- `reference-script-filesystem-boundaries`: Keep reference-script filesystem access inside the project and reject symlink-based escapes.

### Modified Capabilities
- None.

## Impact

- Affected code: `assets/skills/_shared/references/openspec.js` and `assets/skills/_shared/references/openspec-cli.js`.
- Affected tests: `test/reference-scripts.test.ts`; update skill guidance only where needed to match the enforced behavior.
- No dependencies, public API, or data format changes.
- Compatibility risk: existing projects that intentionally use symlinks for OpenSpec inputs or output roots may now receive an actionable error. The documented relative `OPENSPEC_DIR` behavior remains supported.
