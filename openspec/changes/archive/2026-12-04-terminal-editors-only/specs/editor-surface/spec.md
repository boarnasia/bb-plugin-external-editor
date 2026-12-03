## REMOVED Requirements

### Requirement: Hide the terminal for GUI editors
**Reason**: Every supported editor runs in the terminal.
**Migration**: None.

## ADDED Requirements

### Requirement: Show the terminal at once
The plugin SHALL show the editor terminal as soon as the editor window opens.

#### Scenario: Open
- **WHEN** the user presses Ctrl+G
- **THEN** the terminal is shown at once, without a card
