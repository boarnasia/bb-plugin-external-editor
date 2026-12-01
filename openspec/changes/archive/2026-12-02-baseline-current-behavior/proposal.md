## Why

The plugin shipped 0.2.0 without specs. Later changes need a written baseline, so that they
can state which behavior they change and so that safety rules (no overwrite of a changed draft,
no automatic send) are not lost.

## What Changes

- Record the current behavior of the plugin as specs. No code changes.

## Capabilities

### New Capabilities

- `draft-editing`: Opening the draft in an external editor and writing the result back.
- `editor-selection`: Choosing which editor runs and how it receives the draft file.
- `editor-surface`: Where and how the editor terminal is shown in bb.

### Modified Capabilities

None.

## Impact

Docs only: `openspec/specs/`.
