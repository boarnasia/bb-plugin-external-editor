## Why

GUI editors open on the bb server's screen. In the web client on another machine, and on
Windows, they do not work: the user cannot see the editor, and some never report when editing
ends. Supporting them also needs the card view, wait flags and app activation. The plugin will
support terminal editors only.

## What Changes

- **BREAKING**: remove the GUI app, `$EDITOR` and System default modes. The plugin always runs
  the terminal editor from the settings.
- When the terminal editor path is empty, use the first editor found on the server
  (nvim, vim, nano, vi; on Windows nvim, vim, nano, edit), or report an error when none is found.
- Always show the terminal at once; remove the card view and alternate-screen detection.
- Remove GUI editor detection, the `$EDITOR` display and bringing the desktop app to the front.
- Detect Microsoft Edit (`edit`) on Windows.
- Saved settings in the old shape load with an empty path.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `editor-selection`: one terminal editor, with automatic choice when the path is empty.
- `editor-surface`: the terminal always shows at once.
- `settings-page`: no mode choice and no GUI fields.
- `draft-editing`: no desktop app activation.

## Impact

`src/settings.ts`, `src/editor-launch*.ts`, `src/editor-detect.ts`, `src/editor-window.ts`,
`src/return-to-composer.ts`, `src/server.ts`, `src/settings-section.tsx`, README, ADR 0002.
