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
The plugin SHALL first show a small card with "Show terminal" and "Cancel" buttons. It SHALL
show the full terminal when the editor switches to the alternate screen, when an error occurs,
or when the user presses "Show terminal".

#### Scenario: Terminal editor
- **WHEN** the editor is vim and enters the alternate screen
- **THEN** the full terminal appears

#### Scenario: GUI editor
- **WHEN** the editor is a GUI application that never uses the alternate screen
- **THEN** only the card is shown until the editor exits

### Requirement: Terminal font
The plugin SHALL provide an "Editor font" setting holding a CSS font-family list. Unquoted
family names SHALL be quoted, and generic families SHALL be left as they are. Values that could
break out of the CSS declaration SHALL be ignored. The font list SHALL be the setting (or, when
empty, common Nerd Fonts), then the bb monospace font, then Nerd Font symbol fonts, then
generic monospace fonts.

#### Scenario: Unquoted font name
- **WHEN** Editor font is `0xProto Nerd Font`
- **THEN** the terminal uses the font family `"0xProto Nerd Font"`
