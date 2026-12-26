---
name: openspec
description: The starting point for anything OpenSpec. Use when the user asks for OpenSpec work without naming a skill, is unsure how to do something in OpenSpec, asks where a change stands or what to do next, or asks for several OpenSpec steps at once. Also use when the user says "openspec" and no more specific OpenSpec skill fits.
compatibility: opencode
---

OpenSpec helps people and coding agents agree on what software should do, and keeps that agreement true as the code changes. Each change is planned as an update to the specs, reviewed before code is written, and merged into them once it is built.

Use the reference or workflow skill that matches the request.

**How OpenSpec fits together**

- `specs/` says how the system behaves today (under the planning home, default `openspec/specs/`).
- `changes/<name>/` holds one planned change: its proposal, spec updates, design and tasks.
- A change usually goes: explore (optional), propose, apply, verify (optional), archive. Archiving updates the specs and moves the change to `changes/archive/`.

**Project check:** Before answering project-specific requests, run `node .opencode/skills/_shared/references/openspec-cli.js list` and read the JSON. If it returns a JSON error, report it and stop. The OpenSpec directory comes from the per-invocation `OPENSPEC_DIR` (default `openspec/`); `new-change` creates the directory scaffold when needed. Never hand-create OpenSpec files when `new-change` should be used.

**Read the matching guidance**

- Status or next steps → see **Where things stand** below
- General help, setup, troubleshooting → see **Answers to common questions** below

**Pick the skill**

When the user asks for work, find the row that matches, then use that skill and follow its steps.

| The user wants to | Use |
|---|---|
| think an idea or problem through before deciding what to build | `openspec-explore` |
| describe what to build and get the whole plan: proposal, specs, design, tasks | `openspec-propose` |
| start a change and write its plan one artifact at a time | `openspec-new-change` |
| write the next artifact of a change | `openspec-continue-change` |
| write every remaining artifact of a change at once | `openspec-ff-change` |
| revise the plan of an existing change | `openspec-update-change` |
| implement the tasks of a change | `openspec-apply` (alias `openspec-apply-change`) |
| check the code against a change before archiving it | `openspec-verify-change` |
| update the main specs from a change and keep the change open | `openspec-sync-specs` |
| finish a change and archive it | `openspec-archive` (alias `openspec-archive-change`) |
| archive several finished changes at once | `openspec-bulk-archive-change` |
| learn the workflow by walking through one complete cycle | `openspec-onboard` |

## Where things stand

Use this when the user asks where things stand or what to do next. Look before you answer:

- `node .opencode/skills/_shared/references/openspec-cli.js list` lists active and archived changes with task counts and schema.
- `node .opencode/skills/_shared/references/openspec-cli.js status "<name>"` shows which parts of a change's plan exist and what comes next.
- `node .opencode/skills/_shared/references/openspec-cli.js verify --change="<name>"` shows whether the change is ready to archive.

Say where things stand in a sentence or two, name the next step and the skill that does it, and offer to do it. Do not start it until they say so.

## Answers to common questions

Check an answer against the bundled CLI help (`node .opencode/skills/_shared/references/openspec-cli.js` prints usage errors for unknown subcommands) before you rely on a flag. The bundled subcommands are `list`, `new-change`, `status`, `instructions`, `prepare-apply`, `mark-tasks`, `validate`, `verify`, and `archive`.

## Where things live

- `<planningHome.specsDir>/<capability>/spec.md`: how the system behaves today, as requirements with scenarios.
- `<planningHome.changesDir>/<name>/`: one planned change. Usually `proposal.md`, `specs/` (the spec updates), `design.md` (optional), and `tasks.md`.
- `<planningHome.changesDir>/archive/`: finished changes.

## Checking things

- What is in progress: `list`
- Where one change stands: `status "<name>"`
- Check a change's planning artifacts: `validate --change="<name>"`
- Check archive readiness: `verify --change="<name>"`

## Setting things up

This plugin registers its skills and commands at runtime from the installed package. There is no `openspec init`, `openspec update`, config profile, store, preset, custom schema, or multi-repo command. Read-only project inspection and the bundled workflow scripts are all that is needed.

**Unsupported upstream features:** stores, worksets, presets, lifecycle actions, project config profiles, custom schemas, and multi-repo setups are intentionally not supported. If the user asks for one of them, explain the limitation instead of attempting an upstream command. Project-level prompt/template overrides are disabled until the host provides verifiable user confirmation.

## Something is wrong

- Report the JSON error from the bundled CLI (stderr) and the command that produced it.
- Do not fall back to installing or calling an upstream `openspec` CLI.
