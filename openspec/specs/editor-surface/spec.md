# editor-surface Specification

## Purpose

Show the terminal editor inside bb, in a popup window or an overlay, with a font that renders
the editor's icons.

## Requirements

### Requirement: Popup in a browser, overlay in the desktop app
The plugin SHALL show the editor terminal in a popup window when the browser allows one. When
a popup cannot be opened, as in the bb desktop app, it SHALL show the terminal in a window
inside the bb page, with a title bar that names the editor and has a collapse button and a
close button.

#### Scenario: Desktop app
- **WHEN** the user presses Ctrl+G in the bb desktop app
- **THEN** the terminal appears in a window inside the bb page, with an "External Editor" title bar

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

### Requirement: Move and resize the window
The user SHALL be able to move the in-page window by dragging its title bar and resize it by
dragging any edge or corner. A resize SHALL NOT make the window smaller than 320 × 160 pixels,
unless the bb page is smaller. The terminal SHALL take the new size, and the editor's terminal
SHALL be resized to the new columns and rows.

#### Scenario: Drag the title bar
- **WHEN** the user drags the title bar 100 pixels to the right
- **THEN** the window moves 100 pixels to the right and keeps its size

#### Scenario: Drag a corner
- **WHEN** the user drags the bottom right corner up and to the left
- **THEN** the window gets smaller and the editor gets the new columns and rows

### Requirement: Keep the window on screen
The whole in-page window SHALL stay inside the bb page after a move, a resize, or a change of
the bb window size. When the page gets larger again, the window SHALL return to the position
and size the user chose.

#### Scenario: Drag past the edge
- **WHEN** the user drags the title bar far past the right edge of the page
- **THEN** the window stops at the right edge and stays fully visible

#### Scenario: bb window gets smaller
- **WHEN** the bb window gets smaller than the editor window
- **THEN** the editor window moves and shrinks to stay inside the page
- **AND** it gets its previous size back when the bb window is large again

### Requirement: Collapse the window
The collapse button SHALL reduce the in-page window to its title bar and SHALL turn into an
expand button. Expanding SHALL restore the size the window had before it was collapsed. The
editor session, the terminal content and the draft SHALL stay while the window is collapsed,
and collapsing or expanding SHALL NOT resize the editor's terminal. Pressing Ctrl+G while the
editor is open SHALL expand a collapsed window and focus the terminal.

#### Scenario: Collapse and expand
- **WHEN** the user collapses the window, then expands it
- **THEN** the window has the same size as before, and the editor shows the same content

#### Scenario: Editor exits while collapsed
- **WHEN** the editor exits after writing the file while the window is collapsed
- **THEN** the draft is applied and the window closes, as when it is expanded

### Requirement: Follow the bb theme
The title bar and the border of the in-page window SHALL use bb's theme colors and follow a
switch between light and dark mode while the window is open. The plugin SHALL NOT change the
colors the editor draws in the terminal.

#### Scenario: Switch to light mode
- **WHEN** the user switches bb to light mode while the editor window is open
- **THEN** the title bar turns light, and the terminal content keeps the editor's colors

### Requirement: Keyboard control of the window
The title bar SHALL be focusable. With the title bar focused, arrow keys SHALL move the window,
Alt with arrow keys SHALL resize it, Shift SHALL make the step larger, and Enter or Space SHALL
collapse or expand it. The collapse and close buttons SHALL be reachable with Tab and SHALL have
accessible names. Keys typed in the terminal SHALL go to the editor only, except Ctrl+Shift+G,
and no key typed in the window SHALL reach bb shortcuts or the composer.

#### Scenario: Arrow keys in the terminal
- **WHEN** the terminal has focus and the user presses the left arrow key or Escape
- **THEN** the editor receives the key and the window does not move

#### Scenario: Arrow keys on the title bar
- **WHEN** the title bar has focus and the user presses the right arrow key
- **THEN** the window moves to the right

### Requirement: Move between the terminal and the title bar
Ctrl+Shift+G in the terminal SHALL move the focus to the title bar without sending anything to
the editor. Escape or Ctrl+Shift+G on the title bar or its buttons SHALL move the focus back to
the terminal, and SHALL expand a collapsed window first.

#### Scenario: Leave the terminal with the keyboard
- **WHEN** the terminal has focus and the user presses Ctrl+Shift+G
- **THEN** the title bar gets the focus and the editor receives nothing
- **AND** Escape moves the focus back to the terminal

### Requirement: Remember the position and size
The in-page window SHALL save its position and size after the user moves or resizes it, and
the next editor session SHALL open with them, fitted into the bb page. The plugin SHALL store
only the four numbers, and SHALL use the default position and size when the stored value is
missing, broken or not four finite numbers with a positive width and height. A failure to read
or write the stored value SHALL NOT stop the editor.

#### Scenario: Reopen
- **WHEN** the user moves and resizes the window, closes the editor and presses Ctrl+G again
- **THEN** the window opens at the same position and size

#### Scenario: Broken stored value
- **WHEN** the stored value is not valid JSON
- **THEN** the window opens at the default position and size

#### Scenario: Smaller screen
- **WHEN** the stored size is larger than the bb page
- **THEN** the window opens fully inside the page
