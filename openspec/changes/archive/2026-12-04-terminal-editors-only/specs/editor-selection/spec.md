## REMOVED Requirements

### Requirement: Fall back to EDITOR and the system default
**Reason**: `$EDITOR` and the system default editors are removed; the system defaults on macOS and Windows are GUI editors.
**Migration**: Set the terminal editor path, or leave it empty to use the first editor found.

### Requirement: Editors that return immediately
**Reason**: Only GUI editors return immediately; they are no longer supported.
**Migration**: None.

### Requirement: Editor mode
**Reason**: There is only one editor, the terminal editor.
**Migration**: Saved settings from 0.3.0 development builds load with an empty path.

## MODIFIED Requirements

### Requirement: Editor arguments
For the terminal editor, the path SHALL be one executable, including any spaces, without
quotes. Arguments SHALL be split on spaces and tabs, with double or single quotes grouping
words and no escape characters. `%p` SHALL become the draft file path and `%%` a literal `%`.
Without `%p`, the file path SHALL be the last argument.

#### Scenario: No %p
- **WHEN** the terminal editor arguments are `-n`
- **THEN** the file path is passed after `-n`

## ADDED Requirements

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
