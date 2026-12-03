## MODIFIED Requirements

### Requirement: Terminal font
The terminal SHALL use the "Terminal font" setting. Unquoted family names SHALL be quoted, and
generic families SHALL be left as they are. Values that could break out of the CSS declaration
SHALL be ignored. The font list SHALL be the setting (or, when empty, `0xProto Nerd Font` and
other common Nerd Fonts), then the bb monospace font, then Nerd Font symbol fonts, then generic
monospace fonts.

#### Scenario: Unquoted font name
- **WHEN** Terminal font is `0xProto Nerd Font`
- **THEN** the terminal uses the font family `"0xProto Nerd Font"`
