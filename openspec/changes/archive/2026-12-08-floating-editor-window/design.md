## Context

The plugin SDK has no API to open a native window in the desktop app, and `window.open` fails
there, so the editor uses a DOM overlay (`modalSurface`). `experimental_appOverlay` and panel
tabs were considered in the earlier investigation: the panel cannot move, and the app overlay
adds an experimental React dependency for no gain. The overlay stays a plain DOM element owned
by the composer command.

## Decisions

- **Geometry as pure functions** (`src/window-geometry.ts`): move, resize, fit in the viewport,
  and the collapsed rectangle. They take the viewport size as input, so they are unit tested
  without a DOM.
- **Whole window inside the viewport**: after every move, resize and `window` resize, the window
  is clamped so that all of it is visible. This is stricter than "title bar visible" and leaves
  no case where the window can be lost. When the viewport is smaller than the minimum size
  (320 × 160 px), the viewport wins.
- **Keep the user's rectangle**: the window keeps the position and size the user chose and only
  shows a clamped copy. A temporary small bb window does not shrink it for good.
- **Collapse**: the body is hidden with `display: none`; the xterm instance, the WebSocket and the
  PTY stay. The frontend skips `fit()` while the terminal container has no size, so collapsing
  sends no resize to the PTY and the editor keeps its screen. Expanding gives the container the
  same size, so no resize is sent either. A collapsed window is clamped by its title bar only,
  so it can sit at the bottom edge; expanding moves it up if the full window would not fit.
- **Focus**: collapsing while the terminal has focus moves focus to the expand button. Expanding
  focuses the terminal. Pressing Ctrl+G again while the editor is open expands it.
- **Theme**: the frame uses bb's CSS variables (`--card`, `--card-foreground`, `--border`,
  `--muted-foreground`, `--accent`, `--ring`) with dark fallbacks, so it follows a theme change
  at once without a React hook. The terminal colors are not changed: the editor draws them.
- **Keys**: key events inside the window still stop at the window root, so neither the terminal
  nor the title bar sends keys to bb shortcuts or the composer. The window does not use Escape,
  so Escape always reaches the editor.
- **Remember the position and size**: after a drag or a keyboard move or resize, the window saves
  `{x, y, width, height}` as whole pixels in `localStorage` under
  `bb-plugin-external-editor:editor-window`. One value serves every thread. Reading accepts only
  an object with four finite numbers and a positive width and height; anything else (bad JSON,
  strings, missing fields, extra fields) falls back to the default inset, and extra fields are
  dropped. The stored value is fitted into the current viewport when shown, so a value from a
  larger screen still opens fully visible. A viewport change does not save. If storage throws
  (disabled or full), the window works and does not remember. The collapsed state is not stored;
  a new session always opens expanded.
- **Key to leave the terminal: Ctrl+Shift+G**: every other key typed in the terminal goes to the
  editor. xterm.js 6 has no extended keyboard protocol (kitty, `modifyOtherKeys`), so it sends
  nothing to the program for Ctrl+Shift+letter; a browser check confirmed that Ctrl+Shift+G
  sends no bytes, while F6, Ctrl+F6, Shift+Tab and Ctrl+Tab do send sequences that editors can
  map. Taking Ctrl+Shift+G therefore takes no key from any editor. It is close to Ctrl+G, the
  key that opens the editor. The terminal's custom key handler catches it only for the in-page
  window. On the title bar and its buttons, Escape or Ctrl+Shift+G goes back to the terminal
  (and expands a collapsed window). The title bar does not need Escape for anything else.
  Trade-offs: the chord is not discoverable without the README or the title bar's accessible
  name; on Linux desktops a global shortcut on Ctrl+Shift+G would win; if a later xterm.js
  enables an extended keyboard protocol, editors could see Ctrl+Shift+G and lose it.
- **Fit until stable**: xterm.js derives the CSS cell width from the rounded canvas width
  divided by the current column count, so one `fit()` can land one column short after the
  terminal grows back from a small size (seen as 80 instead of 81 columns in the same 717 px
  container). The frontend fits again, at most three times, until the size stops changing. An
  intermediate size can still reach the PTY just before the final one.
- **Focus moves at once**: returning to the terminal focuses it in the same event and only
  refits on the next frame, so keys typed right after Escape are not lost.
- **Pointer**: dragging uses pointer capture on the title bar or handle, so the terminal and bb
  do not get the drag. Handles are hidden while collapsed. A drag keeps the focus where it was,
  so typing goes on in the editor; a click on the title bar without a drag focuses the title bar.
- **Data**: the stored value holds only numbers; no draft text, path, thread or session id.
- **Platforms**: the code uses only DOM pointer and keyboard events. It has no OS-specific path;
  macOS, Linux and Windows run the same code in the desktop app (Electron) and in browsers that
  block the popup.

## Not done

- No maximize button. No change to the browser popup.

## Risks / Trade-offs

- Resizing sends many PTY resizes while dragging (one per animation frame that changes cols or
  rows), as resizing the popup already does.
- `z-index` stays at the maximum, so the window is above bb menus that open while it is shown.
