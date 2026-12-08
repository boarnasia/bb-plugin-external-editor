## Why

In the bb desktop app the editor opens as a fixed overlay that covers most of the page. The user
cannot move it, resize it or put it aside to read the thread while editing. The overlay also
uses fixed dark colors that do not follow bb's light theme.

## What Changes

- The overlay becomes a window inside the bb page, with a title bar ("External Editor"), a
  collapse button and a close button.
- Drag the title bar to move the window. Drag an edge or a corner to resize it.
- The window always stays inside the bb page, also when the bb window gets smaller. A size the
  page cannot hold comes back when the page is large again.
- Collapse shows only the title bar. Expand restores the size from before the collapse. The
  editor session and its content stay while the window is collapsed.
- The title bar and the border use bb's theme colors, so they follow light and dark mode. The
  terminal content is drawn by the editor that runs in it.
- The position and size are kept in the browser's local storage, and the next session opens
  there. Only the four numbers are stored; broken values are ignored.
- Keyboard: Ctrl+Shift+G moves the focus from the terminal to the title bar, and Escape or
  Ctrl+Shift+G goes back. On the title bar, arrow keys move the window, Alt+arrow keys resize
  it, Enter or Space collapses and expands it. All other keys typed in the terminal still go to
  the editor.
- The browser popup does not change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `editor-surface`: the overlay can be moved, resized and collapsed, stays on screen and follows
  the bb theme.

## Impact

`src/editor-window.ts`, new `src/floating-window.ts` and `src/window-geometry.ts` (with tests),
README. No server, RPC or settings change. Draft handling does not change.
