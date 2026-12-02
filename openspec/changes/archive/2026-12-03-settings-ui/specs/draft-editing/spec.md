## MODIFIED Requirements

### Requirement: Return to the composer
After the editor closes, the plugin SHALL focus the composer, and try again shortly after in
case the composer lock was still being released. If the composer has a vim mode other than
NORMAL, the plugin SHALL send Escape to return to NORMAL mode. On macOS, when bb is opened from
localhost and `im-select` is installed, the plugin SHALL switch the input source to ASCII.

#### Scenario: Quit the editor
- **WHEN** the editor closes after a write-back
- **THEN** keyboard focus is in the composer

## ADDED Requirements

### Requirement: Bring the desktop app back
On macOS, when the bb desktop app is opened from localhost and does not have focus after the
editor closes, the plugin SHALL bring the bb desktop app to the front.

#### Scenario: GUI editor closed
- **WHEN** the user closes a GUI editor window opened from the bb desktop app on the same Mac
- **THEN** bb comes to the front and keyboard focus is in the composer
