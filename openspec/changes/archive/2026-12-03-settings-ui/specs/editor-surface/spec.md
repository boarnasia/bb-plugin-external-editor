## MODIFIED Requirements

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
