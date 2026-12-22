## Purpose

Keep OpenSpec reference-script reads and writes within the invoking project, including when workflow files or output directories contain symbolic links.

## ADDED Requirements

### Requirement: Validate the workspace directory at the reference-script boundary

The reference-script CLI MUST validate and normalize `OPENSPEC_DIR` independently of plugin setup. An empty value MUST use the default directory. Absolute paths, paths containing a `..` segment, and values containing NUL MUST fail before the command reads or mutates project data.

#### Scenario: Invoke the CLI with an escaping workspace directory
- **WHEN** a command receives an absolute `OPENSPEC_DIR` or one containing a `..` segment
- **THEN** the command fails with a clear validation error before performing filesystem operations

#### Scenario: Invoke the CLI with a valid project-relative workspace directory
- **WHEN** a command receives a valid relative `OPENSPEC_DIR`
- **THEN** its workflow reads and writes use that workspace without accessing another project's data

### Requirement: Do not follow symlinks when discovering workflow inputs

Reference-script operations that discover or read project workflow files MUST detect symbolic links and MUST NOT read, copy, or emit their target contents. They MUST stop with a diagnostic that identifies the project-relative link path without including target contents.

#### Scenario: Recursive discovery encounters a symlinked workflow file
- **WHEN** an instructions, validation, or other discovery operation encounters a symlinked workflow file
- **THEN** it fails before reading the linked target and does not return target contents in its output

#### Scenario: Recursive discovery encounters a symlinked workflow directory
- **WHEN** recursive discovery encounters a symlinked directory
- **THEN** it does not recurse through the directory or read any file reachable only through it

### Requirement: Keep workflow mutations inside the canonical project root

Reference-script operations MUST verify that OpenSpec mutation targets remain within the canonical project root after resolving existing path components. This includes directory/file creation and archive moves. A symlinked root or parent that would redirect a mutation outside the project MUST be rejected before any outside path is created, modified, or moved.

#### Scenario: Scaffold creation would escape through an OpenSpec root symlink
- **WHEN** the configured OpenSpec root resolves outside the canonical project root
- **THEN** scaffold creation fails before creating or modifying anything at the outside target

#### Scenario: Archive move would escape through an OpenSpec root symlink
- **WHEN** an archive source or destination resolves outside the canonical project root
- **THEN** archive fails before moving the change or modifying anything at the outside target

#### Scenario: A normal in-project workspace is used
- **WHEN** the configured workspace and its write targets resolve within the canonical project root
- **THEN** normal scaffold, artifact, and archive operations retain their existing results
