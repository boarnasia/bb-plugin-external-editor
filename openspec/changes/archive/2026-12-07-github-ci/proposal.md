## Why

Nothing checks a change before it reaches `develop` or `main`. The type check and the tests
run only on the author's machine, usually macOS, so Linux and the Windows-only tests are not
run at all. The test that runs a real editor needs Neovim, which most machines and CI runners
do not have.

## What Changes

- Add a GitHub Actions workflow that runs on pull requests into `develop` and on pushes to
  `develop` and `main`.
- Run the type check and the tests on Linux, macOS and Windows.
- Validate the OpenSpec specs and changes.
- Run the real-editor test with Vim in silent Ex mode instead of Neovim, and keep its cases:
  write and quit, write then quit, quit without edits, quit without saving, and error exit
  after saving.

Linting, formatting, release automation and `bb plugin build` are out of scope: the project
has no linter or formatter, and the bb CLI is not available as a package for CI runners.

## Capabilities

### New Capabilities

- `quality-checks`: the checks that run for every change, where they run, and which editor
  the real-editor test uses.

### Modified Capabilities

None.

## Impact

`.github/workflows/ci.yml`, `src/server.test.ts`, README. No change to the plugin's behavior.
