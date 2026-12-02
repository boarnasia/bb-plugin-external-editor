# bb-plugin-external-editor

Press `Ctrl+G` in a bb composer to open the draft in an external editor, such as Neovim.

## Choosing the editor

Open the plugin's page in bb (Tools, External Editor). The settings section shows:

- **Environment**: the client (web or desktop app), the server OS, the login shell and
  `$EDITOR`. The editor always runs on the bb server machine.
- **Shortcut and command**: the command "External Editor: Open Prompt" and its default
  shortcut, Ctrl+G. Change the shortcut in bb's keyboard shortcut settings.
- **Editor to use**: Terminal (CLI), GUI app, `$EDITOR`, or System default. Only the fields
  for the chosen editor show.
- **Terminal editor** or **GUI editor**: a path and arguments, with detected editors as
  one-click suggestions. The terminal editor also sets the font, picked from the installed
  fonts where the browser can list them.

Path is one executable, as a full path or a name on `PATH`. Spaces are part of the path, so
do not add quotes. In Arguments, `%p` becomes the draft file; without `%p`, the file is added
last. Quote an argument that contains spaces, and write `%%` for a literal `%`.

GUI editors need their wait option, such as `code --wait`, `cot --wait` or `subl --wait`:
their commands only ask the app to open the file, so without it they exit at once.
Terminal editors such as `nvim` take just `%p`.

Settings saved before 0.3.0 (Editor path, Editor arguments, Editor font) are not carried
over. Until you save the new settings, the plugin uses `$EDITOR`.

With `$EDITOR`, the value is parsed like a shell command, as Git does, and the terminal
editor's Arguments follow it (default `%p`). If `EDITOR` is not set,
or with System default, the plugin uses:
| System | Default | Finish editing by |
|---|---|---|
| macOS | TextEdit | Saving and quitting TextEdit (Command-Q). Closing the window is not enough. |
| Linux | `vi` | `:wq` |
| Windows | Notepad | Saving and closing the window |

On Linux and macOS, the plugin starts an interactive login shell (`$SHELL -ilc`),
so its `PATH` and exported `EDITOR` apply. On Windows, the plugin uses `EDITOR` and `PATH`
from the bb server process. Batch launchers (`.cmd` and
`.bat`) also work with arguments that contain no double quotes or line breaks.

- With Terminal (CLI), the terminal shows at once. With GUI app, only a small card shows;
  select **Show terminal** to see the terminal. With `$EDITOR` or System default, the card
  shows until the editor switches the terminal to its full-screen mode, as Vim, Neovim and
  nano do.
- The editor must keep running until you finish editing. A GUI editor needs its wait option,
  such as `code --wait`. Without it, the plugin treats the draft as unchanged and deletes the
  temporary file at once.
- The draft is applied only if the editor exits with status 0 and the file was changed.
- `:cq` is a Vim feature. Other editors may have no way to discard a saved file.

## Behavior (prototype)

| Action | Result |
|---|---|
| `:wq` | The composer draft is replaced. It is never sent. |
| `:w`, then `:q` or `:q!` | The last saved content is applied. |
| `:q!` without saving | The draft stays as it is. |
| `:cq` | The draft stays as it is, even after saving. |
| Close the window | The draft stays as it is. The file is kept if you typed or saved anything. |

When the editor closes, the plugin focuses the composer again.
If a Vim plugin marks the composer with `data-input-vim`, it is returned to Normal mode.
On macOS, if bb is open on `localhost` and `im-select` is installed, the input source is
switched to `com.apple.keylayout.ABC`.

The draft is not overwritten if it changed while you were editing, or if it has mentions.
In those cases, and after `:cq` on a saved file, the plugin keeps the file and shows its path.
If you close the window, check the browser console for the path.

## Font

The editor uses common Nerd Fonts when they are installed, and always falls back to
`Symbols Nerd Font Mono` for icons. To choose a font, set **Editor font** in the plugin
settings, or run:

```sh
bb plugin config external-editor set fontFamily 'JetBrainsMono Nerd Font Mono'
```

## Limitations

- Tested on macOS only. Windows and Linux support, including editor detection, is untested.
- Only threads on the same host as the bb server are supported.
- Terminal I/O uses bb's `/ws/terminals/<id>` socket, which is not part of the plugin SDK.
  A bb update can break it.
- The bb desktop app does not allow new windows, so the editor opens as an overlay inside bb.
  In a browser it opens in a separate window, unless the browser blocks it.

## Security

- The draft is passed in a temporary file. POSIX uses mode `0600` and Windows uses
  the permissions inherited from the user's temporary directory.
- The server chooses the editor command and file path.
- The plugin uses bb's plugin RPC, which rejects requests from other origins.

## Development

Sources and their tests are in `src/`. `src/server.ts` is the bb server entry, and
`src/app.tsx` is the frontend entry.

```sh
npm install
npm test
npm run typecheck
bb plugin build
```

## Branches and releases

- `main` is the published version. Every commit on `main` is a release tag.
- `develop` collects finished work. Push it freely, without tags: `git push origin develop`.
- Do work on `feat/xxx` or `fix/xxx` branches cut from `develop`. Squash-merge them into
  `develop`, then delete them locally and on the remote.
- Specify behavior with [OpenSpec](https://github.com/Fission-AI/openspec) in `openspec/`.
  A `feat/xxx` branch carries the change `openspec/changes/xxx/` and archives it before the
  squash-merge, so `openspec/specs/` on `develop` always matches the code.

The reasons are in [docs/adr/0001](docs/adr/0001-release-from-develop-with-ff-only.md).

### Release

On `develop`, with a clean working tree:

```sh
npm run release -- patch   # 0.2.0 -> 0.2.1; also minor, major, or an exact version
npm run ship               # after reviewing the commit and the tag
```

`npm run release` runs `npm version`. It:

1. Stops unless the current branch is `develop` (`RELEASE_ANY_BRANCH=1` skips this check),
   then runs the type check and the tests. A failure stops the release.
2. Updates the version in `package.json` and `package-lock.json`, and builds the plugin.
3. Commits as `chore: release vX.Y.Z`, tags `vX.Y.Z`, and prints both. It does not push.

`npm run ship` publishes the release. It checks that it runs on a clean `develop` whose
`HEAD` has a `vX.Y.Z` tag and that `main` can fast-forward to `develop`. It then
fast-forwards `main` and pushes `main`, `develop` and the tag in one atomic push. The
scripts are POSIX `sh`; on Windows run them from Git Bash.

To undo a release that is not shipped yet:

```sh
git tag -d vX.Y.Z && git reset --hard HEAD~1
```

### Urgent fixes

Normally a fix goes through `develop` like any other work. When `develop` holds unreleased
work that must not ship yet:

1. Cut `fix/xxx` from `main` and commit the fix.
2. Run `RELEASE_ANY_BRANCH=1 npm run release -- patch` on `fix/xxx`.
3. Fast-forward `main` to `fix/xxx`, then push `main` and the tag:
   `git push --atomic origin main vX.Y.Z`.
4. Merge `main` into `develop` and push `develop`.
