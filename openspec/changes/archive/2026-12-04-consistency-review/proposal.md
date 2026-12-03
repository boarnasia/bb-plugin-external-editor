## Why

After dropping GUI editors, the specs, README, ADR and plugin description still described the
old command name, GUI paths, the old "Editor font" setting and the marketplace. The settings
section also did not show which editor an empty path runs, or whether changes were saved.

## What Changes

- Correct the specs to the current command name, settings names and temp-folder handling.
- Settings section: field titles with hints, the editor an empty path runs now, a clearly marked
  selected editor, bb's own settings command in the command list, unsaved/saved state and a
  Revert button.
- Docs: plugin description, README, ADR 0001 (no marketplace listing yet), AGENTS.md, GLOSSARY.md.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `draft-editing`, `editor-selection`, `editor-surface`, `settings-page`: wording and the
  settings section changes above.

## Impact

`src/settings-section.tsx`, `src/editor-detect.ts`, `src/server.ts`, `package.json`, docs.
