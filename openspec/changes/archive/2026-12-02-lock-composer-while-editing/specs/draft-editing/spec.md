## ADDED Requirements

### Requirement: Lock the composer while editing
While the external editor is open, the plugin SHALL lock the composer against input and SHALL
keep keys typed in the editor overlay from reaching bb. The lock SHALL be released when the
editor finishes or its window closes.

#### Scenario: Typing in nvim in the desktop app
- **WHEN** the user types in nvim shown in the overlay of the bb desktop app
- **THEN** the composer does not change, and `:wq` applies the edit
