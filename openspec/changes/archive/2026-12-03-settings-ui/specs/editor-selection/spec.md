## REMOVED Requirements

### Requirement: Editor path and arguments settings
**Reason**: Replaced by separate CLI and GUI editors with a chosen mode.
**Migration**: None. The first load uses mode `env`; enter the path again in the CLI or GUI editor.

## ADDED Requirements

### Requirement: Editor mode
The plugin SHALL launch the editor according to the saved mode:
- `cli`: the CLI path with the CLI arguments;
- `gui`: the GUI path with the GUI arguments;
- `env`: `$EDITOR` from the login shell followed by the terminal editor's arguments, then the
  system default when `$EDITOR` is not set;
- `system`: the system default.
An empty path in mode `cli` or `gui` SHALL be an error shown to the user.

#### Scenario: CLI mode
- **WHEN** the mode is `cli`, the CLI path is `nvim` and the arguments are `%p`
- **THEN** Ctrl+G runs nvim with the draft file

#### Scenario: $EDITOR with arguments
- **WHEN** the mode is `env`, `$EDITOR` is `nvim` and the terminal editor's arguments are `-u NONE %p`
- **THEN** Ctrl+G runs `nvim -u NONE` with the draft file

#### Scenario: Empty GUI path
- **WHEN** the mode is `gui` and the GUI path is empty
- **THEN** Ctrl+G shows an error and no editor starts

#### Scenario: First load after the update
- **WHEN** no settings have been saved yet
- **THEN** the mode is `env`

### Requirement: Editor arguments
For the CLI and GUI editors, the path SHALL be one executable, including any spaces, without
quotes. Arguments SHALL be split on spaces and tabs, with double or single quotes grouping
words and no escape characters. `%p` SHALL become the draft file path and `%%` a literal `%`.
Without `%p`, the file path SHALL be the last argument.

#### Scenario: No %p
- **WHEN** the CLI arguments are `-n`
- **THEN** the file path is passed after `-n`
