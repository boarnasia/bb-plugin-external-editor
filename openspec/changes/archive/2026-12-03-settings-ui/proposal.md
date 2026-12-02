## Why

The settings page shows three plain one-line fields. A long editor path is hard to read, one
pair of fields mixes terminal and GUI editors, and nothing tells the user which OS the plugin
runs on or which editors it can find.

## What Changes

- Add a custom settings section with:
  - an environment row: client (web or desktop app), server OS, login shell, `$EDITOR`;
  - a choice of editor to use: Terminal (CLI), GUI app, `$EDITOR`, or System default;
  - the command name ("External Editor: Open Prompt") and its default shortcut;
  - full-width path and argument fields for the CLI or GUI editor, shown by mode;
  - detected editors as one-click candidates, and missing ones greyed out;
  - a terminal font field that lists installed fonts.
- Let `$EDITOR` take the terminal editor's arguments.
- Store the new settings in plugin storage instead of declarative settings, so the old
  fields no longer show.
- When the chosen mode is CLI, show the terminal at once; when GUI, show only the card.
- **BREAKING**: the `editorPath`, `editorArgs` and `fontFamily` settings are replaced and not
  migrated. The first load uses `$EDITOR`; paths must be entered again.

## Capabilities

### New Capabilities

- `settings-page`: the custom settings section, environment display and editor detection.

### Modified Capabilities

- `editor-selection`: the editor comes from the chosen mode and its own path and arguments.
- `editor-surface`: the initial view depends on the chosen mode.

## Impact

`src/server.ts` (settings storage, new RPC methods), new `src/settings-section.tsx` and
`src/editor-detect.ts`, `src/editor-window.ts`, `src/app.tsx`, README.
