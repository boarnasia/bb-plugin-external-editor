## REMOVED Requirements

### Requirement: Choose the editor mode
**Reason**: There is only one editor, the terminal editor.
**Migration**: None.

## MODIFIED Requirements

### Requirement: Show the detected environment
The settings section SHALL show the client kind (web or desktop app), the server OS and
version, and the login shell.

#### Scenario: Web client on another machine
- **WHEN** the user opens the settings page in a browser connected to a macOS server
- **THEN** the section shows "Client: Web" and "Server OS: macOS"

### Requirement: Full-width editor fields
The terminal editor SHALL have a path field and an arguments field that use the full width of
the section and a monospace font. The default arguments SHALL be `%p`. The path field SHALL say
that an empty path uses the first editor found.

#### Scenario: Long path
- **WHEN** the path is `/Users/me/.local/share/bob/nvim-bin/nvim`
- **THEN** the whole path is visible without scrolling the field

### Requirement: Suggest detected editors
On macOS, Linux and Windows the section SHALL list known terminal editors. Detected editors
SHALL be clickable, fill in the path and recommended arguments, and show as selected while the
path matches. Editors that were not found SHALL be shown greyed out and not clickable.

#### Scenario: nvim installed
- **WHEN** nvim is on the login shell PATH
- **THEN** the list shows Neovim, and clicking it sets the path to its full path and the arguments to `%p`
