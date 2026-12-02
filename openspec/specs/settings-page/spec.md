# settings-page Specification

## Purpose

Give the plugin one settings section that shows the detected environment, the command and its
shortcut, and lets the user pick and configure a terminal editor or a GUI editor.

## Requirements

### Requirement: Show the detected environment
The settings section SHALL show the client kind (web or desktop app), the server OS and
version, the login shell and the value of `$EDITOR` seen by that shell, or "not set".

#### Scenario: Web client on another machine
- **WHEN** the user opens the settings page in a browser connected to a macOS server
- **THEN** the section shows "Client: Web" and "Server OS: macOS"

### Requirement: Show the command and its shortcut
The plugin SHALL register its composer command as "External Editor: Open Prompt" with the
default shortcut Ctrl+G, so that it appears in bb's command list and can be rebound in bb's
keyboard shortcut settings. The settings section SHALL show the command name and the default
shortcut, and tell the user where to change the shortcut. The section SHALL NOT record or
store a shortcut of its own.

#### Scenario: Command list
- **WHEN** the user opens bb's command list in a composer
- **THEN** "External Editor: Open Prompt" is listed and opens the draft in the editor

### Requirement: Choose the editor mode
The section SHALL offer exactly one active mode out of Terminal (CLI), GUI app, `$EDITOR` and
System default, and SHALL show only the fields that apply to the chosen mode.

#### Scenario: Terminal mode
- **WHEN** the user selects Terminal (CLI)
- **THEN** only the terminal editor fields are shown

#### Scenario: GUI mode
- **WHEN** the user selects GUI app
- **THEN** only the GUI editor fields are shown

#### Scenario: $EDITOR mode
- **WHEN** the user selects $EDITOR
- **THEN** the terminal editor fields are shown, the detected editors are disabled, the path shows the value of `$EDITOR` read-only, and the arguments and the font stay editable

#### Scenario: System default mode
- **WHEN** the user selects System default
- **THEN** no editor fields are shown

### Requirement: Full-width editor fields
The terminal and GUI editors SHALL each have a path field and an arguments field that use the
full width of the section and a monospace font. The default arguments SHALL be `%p` for the
terminal editor and `--wait %p` for the GUI editor.

#### Scenario: Long path
- **WHEN** the GUI path is `/Applications/Neovide.app/Contents/MacOS/neovide`
- **THEN** the whole path is visible without scrolling the field

### Requirement: Suggest detected editors
On macOS, Linux and Windows the section SHALL list known editors for each kind. Detected
editors SHALL be clickable, fill in the path and recommended arguments, and show as selected
while the path matches. Editors that were not found SHALL be shown greyed out and not
clickable.

#### Scenario: nvim installed
- **WHEN** nvim is on the login shell PATH
- **THEN** the terminal list shows Neovim, and clicking it sets the path to its full path and the arguments to `%p`

### Requirement: Terminal font
The terminal editor fields SHALL include one font name, without quotes. Where the browser can
list installed fonts, the field SHALL offer them as a list that filters as the user types, and
SHALL still accept a typed name. When the field is empty and installed fonts can be listed, it
SHALL suggest the first font whose name contains "Nerd Font". The section SHALL explain that
the font is needed because the editor runs in bb's built-in terminal (xterm.js).

#### Scenario: No font list
- **WHEN** the browser cannot list installed fonts and the font is empty
- **THEN** the terminal uses `0xProto Nerd Font` first, then other common Nerd Fonts

### Requirement: Validated saving
The server SHALL validate saved settings and reject unknown fields, unclosed quotes in
arguments, values longer than 4096 characters and editor paths that are folders. Saving SHALL
NOT run the editor.

#### Scenario: App bundle path
- **WHEN** the user saves the GUI path `/Applications/Neovide.app`
- **THEN** the section shows that it is a folder and suggests the program inside it, and the previous settings stay in effect
