## MODIFIED Requirements

### Requirement: Open the draft with Ctrl+G
The plugin SHALL register a composer command "External Editor: Open Prompt" with the default
shortcut Ctrl+G. The command SHALL work in a thread composer and in a new-thread composer.
While an editor is open, running the command again SHALL focus the open editor instead of
opening another one.

#### Scenario: Open from a thread
- **WHEN** the user presses Ctrl+G in a thread composer
- **THEN** the current draft opens in the terminal editor

#### Scenario: Editor already open
- **WHEN** an editor is open and the user presses Ctrl+G again
- **THEN** the open editor gets focus and no second editor opens

### Requirement: Pass the draft in a private temporary file
The server SHALL write the draft to `prompt.md` in a new temporary directory and pass only the
file path to the editor. On macOS and Linux the file SHALL have mode 0600; on Windows it SHALL
inherit the permissions of the user's temporary directory. The terminal SHALL start outside that
directory, so that the directory can be removed when the editor exits. The draft text SHALL NOT
appear in any command string. Drafts larger than 500,000 characters SHALL be rejected.

#### Scenario: Draft with shell characters
- **WHEN** the draft contains `$(rm -rf ~)`
- **THEN** the text reaches the editor only as file content and is never run

#### Scenario: Directory still in use on Windows
- **WHEN** the temporary directory cannot be removed right after the editor exits
- **THEN** the plugin retries, logs the directory if it still fails, and still returns the result of the edit
