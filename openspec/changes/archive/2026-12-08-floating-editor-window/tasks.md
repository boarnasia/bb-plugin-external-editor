## 1. Code

- [x] 1.1 Geometry functions for move, resize, fit in the viewport and collapse, with unit tests
- [x] 1.2 Floating window: title bar, collapse and close buttons, eight resize handles, pointer capture, keyboard control, theme colors
- [x] 1.3 Use the floating window for the overlay; skip `fit()` while the terminal has no size; Ctrl+G expands a collapsed window
- [x] 1.4 Save and restore the position and size in `localStorage`, numbers only, ignoring broken values
- [x] 1.5 Ctrl+Shift+G from the terminal to the title bar; Escape or Ctrl+Shift+G back to the terminal
- [x] 1.6 Fit the terminal until its size is stable, so growing back from a small size does not leave it one column short

## 2. Docs and checks

- [x] 2.1 README describes the window
- [x] 2.2 `npm run typecheck`, `npm test` and `openspec validate --all --strict` pass
- [x] 2.3 Browser check of the real `openEditor` with a stubbed RPC and terminal socket: move, resize, off-screen drag, viewport shrink and growth, collapse and expand without PTY resize, keys, theme switch, apply and cancel, stored values (valid, broken, larger than the screen, storage that throws), Ctrl+Shift+G and Escape focus switching, and the bytes the terminal sends for candidate keys
- [ ] 2.4 Manual check in the bb desktop app on macOS, Windows and Linux with a real editor

The user reported that real-world testing of the develop version passed on 2026-12-08.
The operating system, editor, and scope of that test were not specified; the cross-platform
manual check above remains unverified.
