## Context

0.3.0 (unreleased) added GUI, `$EDITOR` and System default modes. GUI editors open on the server's
display, which the web client on another machine cannot see, and on Windows they did not work.

## Decisions

- **One editor**: settings hold `{ path, args, fontFamily }`. Stored values of another shape fall
  back to the defaults (empty path).
- **Empty path**: POSIX runs the lookup inside the user's login shell, so PATH from shell startup
  files applies: the first of `nvim vim nano vi` found by `command -v` runs with the arguments;
  none found exits with a reserved status that the window shows as "no terminal editor found".
  Windows resolves `nvim vim nano edit` on the server process PATH and fails to start with the
  same message when none is found.
- **Surface**: the terminal always shows at once; the popup opens at its full size.
- **Kept**: the login shell wrapper (PATH for names like `nvim`), argument expansion, the folder
  check on save, the refocus retry.

## Risks / Trade-offs

- Users of GUI editors lose them. Recorded in ADR 0002.
- `edit` exists only on recent Windows 11 builds; it is skipped when missing.
