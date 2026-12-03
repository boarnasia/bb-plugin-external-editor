# editor-selection Specification

## Purpose

Decide which editor program edits the draft file and how it receives the file, on macOS, Linux
and Windows.

## Requirements

### Requirement: Arguments are not interpreted by a shell
The plugin SHALL pass the terminal editor path and each argument to the editor as separate
arguments, without shell interpretation.

#### Scenario: Argument with a dollar sign
- **WHEN** an argument is `$HOME`
- **THEN** the editor receives the literal text `$HOME`

### Requirement: Editor arguments
For the terminal editor, the path SHALL be one executable, including any spaces, without
quotes. Arguments SHALL be split on spaces and tabs, with double or single quotes grouping
words and no escape characters. `%p` SHALL become the draft file path and `%%` a literal `%`.
Without `%p`, the file path SHALL be the last argument.

#### Scenario: No %p
- **WHEN** the terminal editor arguments are `-n`
- **THEN** the file path is passed after `-n`

### Requirement: Terminal editors only
The plugin SHALL run the terminal editor set in the settings, with its arguments, inside bb's
terminal. It SHALL NOT offer GUI editors.

#### Scenario: Path set
- **WHEN** the terminal editor path is `nvim` and the arguments are `%p`
- **THEN** Ctrl+G runs nvim with the draft file in bb's terminal

### Requirement: Choose an editor when the path is empty
When the terminal editor path is empty, the plugin SHALL run the first editor found on the bb
server, with the configured arguments: `nvim`, `vim`, `nano`, `vi` on macOS and Linux (looked up
in the login shell's PATH), and `nvim`, `vim`, `nano`, `edit` on Windows. When none is found, it
SHALL tell the user to set the terminal editor path.

#### Scenario: Nothing set, nvim installed
- **WHEN** the path is empty and nvim is on the login shell PATH
- **THEN** Ctrl+G runs nvim

#### Scenario: Nothing found
- **WHEN** the path is empty and none of the editors is installed
- **THEN** the editor window says that no terminal editor was found and asks to set the path
