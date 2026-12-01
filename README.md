# bb-plugin-external-editor

Press `Ctrl+G` in a bb composer to open the draft in an external editor, such as Neovim.

## Choosing the editor

Set **Editor path** and **Editor arguments** in the plugin settings:

| Setting | Default | Meaning |
|---|---|---|
| Editor path | empty | One executable, as a full path or a name on `PATH`. Spaces are part of the path, so do not add quotes. |
| Editor arguments | `--wait %p` | Arguments for Editor path. `%p` becomes the draft file. Without `%p`, the file is added last. Quote an argument that contains spaces, and write `%%` for a literal `%`. |

```sh
bb plugin config external-editor set editorPath '/Applications/CotEditor.app/Contents/SharedSupport/bin/cot'
bb plugin config external-editor set editorArgs '--wait %p'
```

The default `--wait` suits GUI editors such as CotEditor (`cot`), VS Code (`code`), and
Sublime Text (`subl`): their commands only ask the app to open the file, so without it they
exit at once. For a terminal editor such as `vim`, set Editor arguments to `%p`.

If Editor path is empty, the plugin uses `EDITOR` and ignores Editor arguments. `EDITOR` is
parsed like a shell command, as Git does. If `EDITOR` is not set either, it uses the system
default:

| System | Default | Finish editing by |
|---|---|---|
| macOS | TextEdit | Saving and quitting TextEdit (Command-Q). Closing the window is not enough. |
| Linux | `vi` | `:wq` |
| Windows | Notepad | Saving and closing the window |

On Linux and macOS, the plugin starts an interactive login shell (`$SHELL -ilc`),
so its `PATH` and exported `EDITOR` apply. On Windows, the plugin uses `EDITOR` and `PATH`
from the bb server process. Batch launchers (`.cmd` and
`.bat`) also work with arguments that contain no double quotes or line breaks.

- Until the editor switches the terminal to its full-screen mode, as Vim, Neovim, nano,
  and most terminal editors do, the plugin shows only a small card instead of the terminal.
  A GUI editor therefore never shows the terminal. Select **Show terminal** to see it.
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
