## How it works

Press Ctrl+G in a thread's composer to open the draft in a terminal editor on the bb server. Save and exit successfully to return the edited text to the composer; the prompt is not sent automatically.

Choose an installed terminal editor, configure its arguments and terminal font in settings, and change the shortcut in bb's keyboard settings.

## Protecting your draft

The plugin does not overwrite a draft that changed during editing or contains mentions. When it cannot apply saved changes, it keeps the temporary file for recovery.

## Requirements

A terminal editor such as Neovim must be installed on the bb server. The thread and server must be on the same host. The plugin has been tested with Neovim on macOS and Windows 11; Linux is untested.
