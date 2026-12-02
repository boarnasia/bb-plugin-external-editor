# editor-surface Specification

## Purpose

Show the editor's terminal inside bb so that terminal editors can be used, and keep it out of
the way when the editor is a GUI application.

## Requirements

### Requirement: Popup in a browser, overlay in the desktop app
The plugin SHALL show the editor terminal in a popup window when the browser allows one. When
a popup cannot be opened, as in the bb desktop app, it SHALL show the terminal in an overlay
inside the bb page.

#### Scenario: Desktop app
- **WHEN** the user presses Ctrl+G in the bb desktop app
- **THEN** the terminal appears in an overlay on the bb page

### Requirement: Hide the terminal for GUI editors
In mode `cli` the plugin SHALL show the full terminal at once. In mode `gui` it SHALL show a
small card with "Show terminal" and "Cancel" buttons until the editor exits, an error occurs,
or the user presses "Show terminal". In modes `env` and `system` it SHALL show the card first
and show the full terminal when the editor switches to the alternate screen, when an error
occurs, or when the user presses "Show terminal".

#### Scenario: CLI mode
- **WHEN** the mode is `cli`
- **THEN** the terminal is shown at once

#### Scenario: GUI editor
- **WHEN** the mode is `gui`
- **THEN** only the card is shown until the editor exits

#### Scenario: Terminal editor
- **WHEN** the mode is `env`, `$EDITOR` is vim and vim enters the alternate screen
- **THEN** the full terminal appears

### Requirement: Terminal font
The plugin SHALL provide an "Editor font" setting holding a CSS font-family list. Unquoted
family names SHALL be quoted, and generic families SHALL be left as they are. Values that could
break out of the CSS declaration SHALL be ignored. The font list SHALL be the setting (or, when
empty, common Nerd Fonts), then the bb monospace font, then Nerd Font symbol fonts, then
generic monospace fonts.

#### Scenario: Unquoted font name
- **WHEN** Editor font is `0xProto Nerd Font`
- **THEN** the terminal uses the font family `"0xProto Nerd Font"`
