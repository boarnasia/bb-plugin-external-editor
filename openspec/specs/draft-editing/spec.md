# draft-editing Specification

## Purpose

Let the user edit the bb composer draft in an external editor and bring the result back into
the composer, without ever sending the message or overwriting text the user changed meanwhile.

## Requirements

### Requirement: Open the draft with Ctrl+G
The plugin SHALL register a composer command "Edit draft in external editor" with the default
shortcut Ctrl+G. The command SHALL work in a thread composer and in a new-thread composer.
While an editor is open, running the command again SHALL focus the open editor instead of
opening another one.

#### Scenario: Open from a thread
- **WHEN** the user presses Ctrl+G in a thread composer
- **THEN** the current draft opens in the external editor

#### Scenario: Editor already open
- **WHEN** an editor is open and the user presses Ctrl+G again
- **THEN** the open editor gets focus and no second editor opens

### Requirement: Pass the draft in a private temporary file
The server SHALL write the draft to `prompt.md` in a new temporary directory, with file mode
0600, and pass only the file path to the editor. The draft text SHALL NOT appear in any command
string. Drafts larger than 500,000 characters SHALL be rejected.

#### Scenario: Draft with shell characters
- **WHEN** the draft contains `$(rm -rf ~)`
- **THEN** the text reaches the editor only as file content and is never run

### Requirement: The frontend cannot choose commands or paths
The RPC SHALL accept from the frontend only the thread, the draft, the terminal size and
session IDs that the server issued. The command, its arguments and the file path SHALL come
from the server and the plugin settings. The RPC SHALL reject requests from other origins.

#### Scenario: Unknown session
- **WHEN** the frontend calls finish, cancel or discard with a session ID the server did not issue
- **THEN** the server rejects the call

### Requirement: Write back only on a clean save
When the editor exits, the plugin SHALL replace the composer draft with the file content only
if all of these are true: the exit code is 0, the content changed, the composer text still
equals the draft at open time, and the composer has no mentions. CRLF SHALL be normalized to LF
and one trailing newline SHALL be removed. The plugin SHALL NOT send the message.

#### Scenario: Save and quit
- **WHEN** the user edits the text and quits the editor with exit code 0
- **THEN** the composer shows the edited text and the message is not sent

#### Scenario: Composer changed during editing
- **WHEN** the composer text changed while the editor was open
- **THEN** the composer is not changed, the editor shows the reason, and the file is kept

#### Scenario: Draft has mentions
- **WHEN** the draft contained mentions at open time
- **THEN** the editor warns that edits will not be applied, and the composer is not changed

#### Scenario: Abnormal exit
- **WHEN** the editor exits with a non-zero code after saving changes (for example `:cq`)
- **THEN** the composer is not changed and the file path is shown

#### Scenario: No changes
- **WHEN** the editor exits and the file content equals the original draft
- **THEN** the composer is not changed and the temporary directory is deleted

### Requirement: Keep the file when edits could be lost
The plugin SHALL delete the temporary directory after a successful write-back or when the file
is unchanged. In every other case it SHALL keep the file and show or log its path.

#### Scenario: Cancel after typing
- **WHEN** the user typed in the editor and then cancels or closes it
- **THEN** the file is kept and its path is logged

#### Scenario: Cancel without typing
- **WHEN** the user cancels without typing, pasting or dropping text, and the file is unchanged
- **THEN** the temporary directory is deleted

### Requirement: Return to the composer
After the editor closes, the plugin SHALL focus the composer, and try again shortly after in
case the composer lock was still being released. If the composer has a vim mode other than
NORMAL, the plugin SHALL send Escape to return to NORMAL mode. On macOS, when bb is opened from
localhost and `im-select` is installed, the plugin SHALL switch the input source to ASCII.

#### Scenario: Quit the editor
- **WHEN** the editor closes after a write-back
- **THEN** keyboard focus is in the composer

### Requirement: Local host only
The plugin SHALL refuse to open the editor for a thread whose environment runs on a host other
than the primary host.

#### Scenario: Remote environment
- **WHEN** the user presses Ctrl+G in a thread on a remote host
- **THEN** the editor does not open and an error is reported

### Requirement: Lock the composer while editing
While the external editor is open, the plugin SHALL lock the composer against input and SHALL
keep keys typed in the editor overlay from reaching bb. The lock SHALL be released when the
editor finishes or its window closes.

#### Scenario: Typing in nvim in the desktop app
- **WHEN** the user types in nvim shown in the overlay of the bb desktop app
- **THEN** the composer does not change, and `:wq` applies the edit

### Requirement: Bring the desktop app back
On macOS, when the bb desktop app is opened from localhost and does not have focus after the
editor closes, the plugin SHALL bring the bb desktop app to the front.

#### Scenario: GUI editor closed
- **WHEN** the user closes a GUI editor window opened from the bb desktop app on the same Mac
- **THEN** bb comes to the front and keyboard focus is in the composer
