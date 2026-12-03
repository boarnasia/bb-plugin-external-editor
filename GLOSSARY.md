# External Editor

A bb plugin that lets the user write the bb prompt in their own editor and brings the result back.

## Language

**Draft**:
The text in a bb composer that the user has not sent yet. User-facing names call it the prompt, as in "External Editor: Open Prompt".
_Avoid_: message

**Composer**:
bb's input field where the user writes a draft.
_Avoid_: prompt box, input box

**Terminal editor**:
A text editor that runs inside a terminal, shown in bb's built-in terminal while the user edits the draft. The only kind of editor the plugin supports; it runs on the bb server.
_Avoid_: CLI editor, CUI editor

**GUI editor**:
An editor that opens its own window. Not supported.
_Avoid_: GUI app

**Write-back**:
Replacing the draft with the edited text after the editor exits.
_Avoid_: apply, sync
