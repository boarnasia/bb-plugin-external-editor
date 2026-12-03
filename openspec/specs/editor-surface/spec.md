# editor-surface Specification

## Purpose

Show the terminal editor inside bb, in a popup window or an overlay, with a font that renders
the editor's icons.

## Requirements

### Requirement: Popup in a browser, overlay in the desktop app
The plugin SHALL show the editor terminal in a popup window when the browser allows one. When
a popup cannot be opened, as in the bb desktop app, it SHALL show the terminal in an overlay
inside the bb page.

#### Scenario: Desktop app
- **WHEN** the user presses Ctrl+G in the bb desktop app
- **THEN** the terminal appears in an overlay on the bb page

### Requirement: Terminal font
The terminal SHALL use the "Terminal font" setting. Unquoted family names SHALL be quoted, and
generic families SHALL be left as they are. Values that could break out of the CSS declaration
SHALL be ignored. The font list SHALL be the setting (or, when empty, `0xProto Nerd Font` and
other common Nerd Fonts), then the bb monospace font, then Nerd Font symbol fonts, then generic
monospace fonts.

#### Scenario: Unquoted font name
- **WHEN** Terminal font is `0xProto Nerd Font`
- **THEN** the terminal uses the font family `"0xProto Nerd Font"`

### Requirement: Show the terminal at once
The plugin SHALL show the editor terminal as soon as the editor window opens.

#### Scenario: Open
- **WHEN** the user presses Ctrl+G
- **THEN** the terminal is shown at once, without a card
