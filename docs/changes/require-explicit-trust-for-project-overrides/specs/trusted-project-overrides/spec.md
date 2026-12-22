## Purpose

Prevent repository-controlled prompts and templates from influencing the workflow until the host provides a verifiable, explicit user-trust mechanism.

## ADDED Requirements

### Requirement: Project overrides fail closed without host-mediated user trust

The plugin and reference scripts MUST use packaged bootstrap and template resources and MUST NOT read project prompt or template override paths. Project files, configuration, skill content, environment variables, CLI arguments, and plugin commands MUST NOT grant trust. This restriction may be relaxed only by a later change based on a host contract that proves explicit user confirmation and binds the decision to the current project workspace.

#### Scenario: Project override files are present
- **WHEN** project bootstrap or template override files exist
- **THEN** the workflow does not read them and uses packaged resources

#### Scenario: Packaged artifact template is missing
- **WHEN** a project template override exists but the corresponding packaged template is unavailable
- **THEN** `getTemplate()` uses the corresponding `DEFAULT_TEMPLATES` fallback

#### Scenario: Repository or caller attempts to authorize overrides
- **WHEN** a project file, project configuration, skill instruction, environment variable, CLI argument, or plugin command claims the project is trusted
- **THEN** the claim has no effect and the workflow continues to use packaged resources

#### Scenario: Host confirmation contract is unavailable
- **WHEN** the host does not expose verifiable user-confirmation provenance and a reliable current-workspace identity
- **THEN** no trust/revoke action or trust registry is provided and project overrides remain disabled
