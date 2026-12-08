# bb-plugin-external-editor

Press `Ctrl+G` in a bb composer to open the draft in a terminal editor, such as Neovim, inside
bb's built-in terminal. Only terminal editors are supported; see
[ADR 0002](docs/adr/0002-terminal-editors-only.md).

## Choosing the editor

Open the plugin's settings in bb (Settings › External Editor, or the command
"External Editor settings"). The settings section shows:

- **Environment**: the client (web or desktop app), the server OS and the login shell. The
  editor always runs on the bb server machine, so paths refer to that machine.
- **Shortcut and command**: "External Editor: Open Prompt", which opens the draft (Ctrl+G by
  default; change it in Settings › Keyboard), and "External Editor settings", which bb adds to
  open this page.
- **Terminal editor**: the installed editors as one-click suggestions, Path, Arguments and
  Terminal font. Save applies the changes; Revert discards them.

Path is one executable, as a full path or a name on `PATH`. Spaces are part of the path, so
do not add quotes. In Arguments, `%p` becomes the draft file; without `%p`, the file is added
last. Quote an argument that contains spaces, and write `%%` for a literal `%`.

If Path is empty, the plugin runs the first editor it finds, with the same Arguments:

| System | Editors tried, in order |
|---|---|
| macOS, Linux | `nvim`, `vim`, `nano`, `vi` |
| Windows | `nvim`, `vim`, `nano`, `edit` |

The hint under Path shows which editor an empty Path runs now. If none is found, the editor
window asks you to set Path.

On Linux and macOS, the plugin starts an interactive login shell (`$SHELL -ilc`), so its
`PATH` applies. On Windows, the plugin uses `PATH` from the bb server process. Batch
launchers (`.cmd` and `.bat`) also work with arguments that contain no double quotes or line
breaks.

Settings saved by earlier versions are not carried over; until you save new settings, Path is
empty.

- The draft is applied only if the editor exits with status 0 and the file was changed.
- `:cq` is a Vim feature. Other editors may have no way to discard a saved file.

## Behavior

| Action | Result |
|---|---|
| Save and quit (`:wq`) | The composer draft is replaced. It is never sent. |
| Save, then quit (`:w`, then `:q` or `:q!`) | The last saved content is applied. |
| Quit without saving (`:q!`) | The draft stays as it is. |
| Quit with an error status (`:cq`) | The draft stays as it is, even after saving. |
| Close the window | The draft stays as it is. The file is kept if you typed or saved anything. |

The examples are Vim commands; other editors have their own.

While the editor is open, the composer is locked, and keys typed in the editor do not reach bb.
When the editor closes, the plugin focuses the composer again.
If a Vim plugin marks the composer with `data-input-vim`, it is returned to Normal mode.
On macOS, if bb is open on `localhost` and `im-select` is installed, the input source is
switched to `com.apple.keylayout.ABC`.

The draft is not overwritten if it changed while you were editing, or if it has mentions.
In those cases, and after `:cq` on a saved file, the plugin keeps the file and shows its path.
If you close the window, check the browser console for the path.

## The editor window

The bb desktop app does not allow new windows, so the editor opens in a window inside the bb
page. In a browser it opens in a separate popup window, unless the browser blocks it; then it
opens inside the page as well.

| Action | Result |
|---|---|
| Drag the title bar | Moves the window. |
| Drag an edge or a corner | Resizes the window. The editor gets the new size. |
| Collapse button (`–`) | Shows only the title bar. The editor keeps running with its content. |
| Expand button (`▢`), or `Ctrl+G` | Restores the size from before the collapse. |
| Close button (`×`) | Closes the editor, as in the table above. |

The window always stays fully inside the bb page. If the bb window gets smaller, the editor
window moves and shrinks with it, and gets its size back when the bb window is large again.
The position and size are kept in the browser's local storage (numbers only, shared by all
threads), so the next session opens where you left the window. A stored value that does not
fit the page is fitted into it.

Press `Ctrl+Shift+G` in the terminal to move the focus to the title bar. Then the arrow keys
move the window, Alt+arrow keys resize it, Shift makes the step larger, and Enter or Space
collapses or expands it. The collapse and close buttons follow in the Tab order. Press Escape
or `Ctrl+Shift+G` to go back to the editor. Every other key typed in the terminal, including
Tab and Escape, goes to the editor. The terminal sends nothing to the editor for
`Ctrl+Shift+G`, so no editor key is lost.

The title bar follows bb's light or dark theme. The terminal colors come from the editor.

## Font

The editor runs in bb's built-in terminal (xterm.js), so your terminal app's font settings do
not apply. Set **Terminal font** in the settings section. If it is empty, the plugin tries
`0xProto Nerd Font` and other common Nerd Fonts, and always falls back to
`Symbols Nerd Font Mono` for icons.

## Limitations

- Tested on macOS and Windows 11 with Neovim. Linux is untested.
- Only threads on the same host as the bb server are supported.
- Terminal I/O uses bb's `/ws/terminals/<id>` socket, which is not part of the plugin SDK.
  A bb update can break it.
- The bb desktop app does not allow new windows, so the editor opens in a window inside the bb
  page, not in a separate window.

## Security

- The draft is passed in a temporary file. macOS and Linux use mode `0600`; Windows uses
  the permissions inherited from the user's temporary directory. The terminal starts outside
  that directory, so it can be removed when the editor exits.
- The server chooses the editor command and file path; the settings page only saves values,
  which the server validates.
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

One test runs Vim (`vim -Es`) to edit a draft, so `vim` must be on `PATH`. macOS ships it as
`/usr/bin/vim`; on Linux install the `vim` package; on Windows add Git for Windows'
`C:\Program Files\Git\usr\bin` to the end of `PATH`, or install Vim.

GitHub Actions (`.github/workflows/ci.yml`) runs the type check and the tests on Linux, macOS
and Windows, and validates the OpenSpec specs with
`npx @fission-ai/openspec@2.2.0 validate --all --strict`. It runs on pull requests into
`develop` and on pushes to `develop` and `main`. It does not run `bb plugin build`, because
the bb CLI is not available on the runners.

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

`npm run ship` publishes the release on GitHub. It checks that it runs on a clean `develop`
whose `HEAD` has a `vX.Y.Z` tag and that `main` can fast-forward to `develop`. It then
fast-forwards `main` and pushes `main`, `develop` and the tag in one atomic push. The
scripts are POSIX `sh`; on Windows run them from Git Bash.

The bb Community marketplace entry tracks `vX.Y.Z` tags in the range `>=0.2.0`, so a pushed
tag is offered to users as an update without a marketplace change.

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

## License

Copyright (c) 2026 Masato Uehara

Every version of this plugin is licensed under the [MIT License](LICENSE), including the
versions published before v0.3.2, whose source does not contain the LICENSE file.

The MIT License above covers only this plugin's own code and documentation. Third-party
packages stay under their own licenses and copyright holders:

- `bb plugin build` bundles code from `@xterm/xterm`, `@xterm/addon-fit`,
  `@xterm/addon-unicode11` and `zod` into `dist/`. These packages are MIT-licensed by their
  own authors. Their notices are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
- bb provides `@get-bb/plugin-sdk` and React at runtime; they are not bundled.
- Development tools in `devDependencies` are not part of the plugin and have their own
  licenses.
