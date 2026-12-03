## MODIFIED Requirements

### Requirement: Arguments are not interpreted by a shell
The plugin SHALL pass the terminal editor path and each argument to the editor as separate
arguments, without shell interpretation.

#### Scenario: Argument with a dollar sign
- **WHEN** an argument is `$HOME`
- **THEN** the editor receives the literal text `$HOME`
