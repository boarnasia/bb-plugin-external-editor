# bb-plugin-external-editor

Press `Ctrl+G` in a bb composer to open the draft in Neovim or another editor.

## Choosing the editor

The plugin uses **Editor command** from the plugin settings first, then `EDITOR`,
then Neovim. The bb server's operating system determines how the editor is started.

On Linux and macOS, the plugin starts an interactive login shell (`$SHELL -ilc`),
so its `PATH` and exported `EDITOR` apply. For example:

```sh
bb plugin config external-editor set editor '/Applications/CotEditor.app/Contents/SharedSupport/bin/cot --wait'
```

On Windows, the plugin uses `EDITOR` and `PATH` from the bb server process.
The default is `nvim.exe`. Enter a command such as `code --wait` or a quoted
executable path such as `"C:\Program Files\Neovim\bin\nvim.exe"` in **Editor command**.
Use double quotes around paths or arguments containing spaces. Batch launchers
(`.cmd` and `.bat`) also work with arguments that contain no embedded double quotes or line breaks.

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
bb plugin config external-editor set fontFamily '"JetBrainsMono Nerd Font Mono"'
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
