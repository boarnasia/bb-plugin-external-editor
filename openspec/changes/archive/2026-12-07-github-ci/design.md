## Context

The tests use `process.platform` to run Windows-only, macOS-only and POSIX-only cases, so
each operating system must run the suite itself. One test starts a real editor through the
same command the plugin builds (`/bin/sh` and the user's login shell on macOS and Linux, a
direct executable on Windows) and checks how `finish` treats the file and the exit status.

## Decisions

### One workflow, a test matrix and a spec job

`ci.yml` has a `test` job with a matrix of `ubuntu-latest`, `macos-latest` and
`windows-latest`, and a `specs` job on `ubuntu-latest`. The matrix does not fail fast, so one
failing system does not hide the result of the others. The workflow has read-only
permissions and cancels an older run of the same branch or pull request.

Triggers: `pull_request` into `develop`, and `push` to `develop` and `main`. Releases reach
`main` only by `npm run ship`, which pushes `main` and `develop` together, so a release runs
the workflow on both branches for the same commit. The run on `main` shows the state of the
published version.

### Node.js 22

`@types/node` is `^22`, Vitest supports Node.js 22, and OpenSpec needs `>=22.20.0`.
`actions/setup-node` installs the latest 22.x and caches npm downloads.

### Vim in silent Ex mode replaces Neovim in the real-editor test

The test runs `vim -Es -N -u NONE -i NONE -n` followed by `+` commands. `-Es` runs without a
terminal and without the delay Vim adds when its output is not a terminal; `-N -u NONE -i NONE`
ignores the user's configuration and viminfo; `-n` disables the swap file. `:cq` exits with
status 1 in Vim as in Neovim, so the error-exit case stays.

Vim is a common terminal editor and is in the plugin's automatic editor list on every system.
Where it comes from:

- Linux: `ubuntu-latest` may already have `vim`; the workflow installs the `vim` package with
  apt when it is missing.
- macOS: `/usr/bin/vim` ships with the system.
- Windows: Git for Windows ships `vim.exe` in `C:\Program Files\Git\usr\bin`, which is not on
  `PATH`. The test step appends that folder to `PATH` for that step only. Appending, rather than
  prepending, keeps Windows tools such as `find.exe` ahead of the MSYS2 tools in that folder.

The test needs `vim` on `PATH` on every system. Developers without Vim see the test fail with
the editor-not-found error, as they saw it before without Neovim.

### OpenSpec validation

The `specs` job runs `npx --yes @fission-ai/openspec@2.2.0 validate --all --strict
--no-interactive`. The version is pinned in the workflow, not in `devDependencies`, because the
plugin and its tests do not use OpenSpec.

## Risks

- The Vim that Git for Windows ships is an MSYS2 build. It must accept the Windows path of the
  draft file and return the `:cq` status. This is checked only when the workflow runs on GitHub.
- `*-latest` runner images change over time. A missing Vim on Linux is installed; other changes
  show as a failing job.
