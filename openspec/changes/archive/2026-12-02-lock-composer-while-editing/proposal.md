## Why

In the bb desktop app the editor terminal is an overlay inside the bb page. Keys typed in a
terminal editor such as nvim could reach bb and change the composer, so `:wq` ended with
"The composer changed while you were editing" and the edit was not applied.

## What Changes

- Lock the composer while the external editor is open.
- Keep key events typed in the overlay from reaching bb.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `draft-editing`: the composer is locked while the editor is open.

## Impact

`src/editor-window.ts`.
