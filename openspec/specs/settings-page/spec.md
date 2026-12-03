# settings-page Specification

## Purpose

Give the plugin one settings section that shows the detected environment, the commands and the
shortcut, and lets the user configure the terminal editor.

## Requirements

### Requirement: Show the detected environment
The settings section SHALL show the client kind (web or desktop app), the server OS and
version, and the login shell, and SHALL explain that the editor runs on the bb server, so paths
and installed editors refer to the server.

#### Scenario: Web client on another machine
- **WHEN** the user opens the settings page in a browser connected to a macOS server
- **THEN** the section shows "Client: Web" and "Server OS: macOS"

### Requirement: Show the command and its shortcut
The plugin SHALL register its composer command as "External Editor: Open Prompt" with the
default shortcut Ctrl+G, so that it appears in bb's command list and can be rebound in bb's
keyboard settings. The settings section SHALL list that command with its default shortcut and
where to change it, and SHALL also list "External Editor settings", the command bb adds to open
this page. The section SHALL NOT record or store a shortcut of its own.

#### Scenario: Command list
- **WHEN** the user opens bb's command list in a composer
- **THEN** "External Editor: Open Prompt" is listed and opens the draft in the editor

### Requirement: Full-width editor fields
The terminal editor SHALL have a path field and an arguments field that use the full width of
the section and a monospace font, each with a title and a hint. The default arguments SHALL be
`%p`. When the path is empty, its hint SHALL name the editors tried and the one that an empty
path runs now, or say that none is installed.

#### Scenario: Long path
- **WHEN** the path is `/Users/me/.local/share/bob/nvim-bin/nvim`
- **THEN** the whole path is visible without scrolling the field

#### Scenario: Empty path
- **WHEN** the path is empty and nvim is installed on the bb server
- **THEN** the hint says that Neovim and its path are used now

### Requirement: Suggest detected editors
On macOS, Linux and Windows the section SHALL list known terminal editors. Detected editors
SHALL be clickable, fill in the path and recommended arguments, and show as selected, with a
check mark, while the path matches. Editors that were not found SHALL be shown greyed out and
not clickable.

#### Scenario: nvim installed
- **WHEN** nvim is on the login shell PATH
- **THEN** the list shows Neovim, and clicking it sets the path to its full path and the arguments to `%p`

### Requirement: Terminal font
The terminal editor fields SHALL include one font name, without quotes. Where the browser can
list installed fonts, the field SHALL offer them as a list that filters as the user types, and
SHALL still accept a typed name. When the field is empty and installed fonts can be listed, it
SHALL fill in the first font whose name contains "Nerd Font" and say so. The section SHALL
explain that the font is needed because the editor runs in bb's built-in terminal (xterm.js),
and what an empty font uses.

#### Scenario: No font list
- **WHEN** the browser cannot list installed fonts and the font is empty
- **THEN** the terminal uses `0xProto Nerd Font` first, then other common Nerd Fonts

### Requirement: Validated saving
The server SHALL validate saved settings and reject unknown fields, unclosed quotes in
arguments, values longer than 4096 characters and editor paths that are folders. Saving SHALL
NOT run the editor.

#### Scenario: App bundle path
- **WHEN** the user saves the path `/Applications/Neovide.app`
- **THEN** the section shows that it is a folder and suggests the program inside it, and the previous settings stay in effect

### Requirement: Save state
The section SHALL show "Unsaved changes" while the fields differ from the saved settings, and
"Saved" briefly after a successful save. Save and Revert SHALL be enabled only while there are
unsaved changes; Revert SHALL restore the saved settings.

#### Scenario: Revert
- **WHEN** the user edits the path and selects Revert
- **THEN** the fields show the saved settings again and nothing is saved
