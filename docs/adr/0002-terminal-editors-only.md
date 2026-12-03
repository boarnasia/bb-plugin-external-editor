# 0002: Support terminal editors only

- Status: accepted
- Date: 2026-12-04

The plugin runs the editor on the bb server and shows it in bb's built-in terminal. A GUI editor
opens its window on the server's screen instead, so a web client on another machine never sees
it, and on Windows the GUI editors we tried did not work. Supporting them also needed a card
view that hid the terminal, wait flags such as `--wait`, alternate-screen detection and code to
bring the bb app back to the front. We therefore support terminal editors only, and also dropped
`$EDITOR` and the system default editor (TextEdit and Notepad are GUI editors). One terminal
editor is set in the settings; with an empty path the plugin runs the first of a fixed list it
finds on the server.

## Considered Options

- Keep GUI editors for the desktop app on the same machine only: rejected, because the plugin
  cannot tell reliably where the client runs, and the extra modes made the settings harder to
  understand.
- Keep `$EDITOR`: rejected, because it often names a GUI editor and duplicates the path setting.
