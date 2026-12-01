# editor-selection Specification

## Purpose

Decide which editor program edits the draft file and how it receives the file, on macOS, Linux
and Windows.

## Requirements

### Requirement: Editor path and arguments settings
The plugin SHALL provide the settings "Editor path" (default empty) and "Editor arguments"
(default `--wait %p`). When Editor path is not empty, the whole value SHALL be one executable,
including any spaces, without quotes. Editor arguments SHALL be split on spaces and tabs, with
double or single quotes grouping words and no escape characters. `%p` SHALL become the draft
file path and `%%` a literal `%`. Without `%p`, the file path SHALL be the last argument. An
unclosed quote SHALL be an error.

#### Scenario: Path with spaces
- **WHEN** Editor path is `/Applications/My Editor.app/Contents/MacOS/editor` and Editor arguments is `--wait %p`
- **THEN** the plugin runs that executable with `--wait` and the file path

#### Scenario: No %p
- **WHEN** Editor arguments is `-n`
- **THEN** the file path is passed after `-n`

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
