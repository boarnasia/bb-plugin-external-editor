# editor-selection Specification

## Purpose

Decide which editor program edits the draft file and how it receives the file, on macOS, Linux
and Windows.

## Requirements

### Requirement: Arguments are not interpreted by a shell
The plugin SHALL pass the Editor path and each argument to the editor as separate arguments,
without shell interpretation.

#### Scenario: Argument with a dollar sign
- **WHEN** an argument is `$HOME`
- **THEN** the editor receives the literal text `$HOME`

### Requirement: Fall back to EDITOR and the system default
When Editor path is empty, the plugin SHALL use the EDITOR variable from the user's login
shell, interpreted like git does (arguments and quotes allowed). Without EDITOR, it SHALL use
TextEdit on macOS, `vi` on Linux and Notepad on Windows. On macOS and Linux, the editor SHALL
run through the user's login interactive shell so that PATH and EDITOR from shell startup
files apply.

#### Scenario: EDITOR set in .zshrc
- **WHEN** Editor path is empty and `.zshrc` exports `EDITOR=nvim`
- **THEN** nvim edits the draft

#### Scenario: Nothing configured on macOS
- **WHEN** Editor path is empty and EDITOR is not set on macOS
- **THEN** TextEdit opens the draft and the plugin waits until that TextEdit instance exits

### Requirement: Editors that return immediately
The plugin SHALL treat the editor process exit as the end of editing. GUI editors SHALL be
told to wait (for example with `--wait`); otherwise the draft is read before the user edits it.

#### Scenario: GUI editor with --wait
- **WHEN** Editor path is a GUI editor CLI and Editor arguments is `--wait %p`
- **THEN** the plugin reads the file after the user closes the editor tab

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
