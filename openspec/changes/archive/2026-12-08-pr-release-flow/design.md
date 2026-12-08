## Context

GitHub rulesets: `main` blocks deletion and non-fast-forward pushes and requires a pull
request (merge, squash and rebase allowed; no required checks or bypass). `develop` blocks deletion and
non-fast-forward pushes. Pushing a `vX.Y.Z` tag publishes a release. Today `origin/main`
(e1be715, the merge of pull request #4) is a child of `origin/develop` (2929d98) and has
version 0.3.2, which v0.3.2 already tags on 993d358.

The scripts run on macOS, Linux and Windows (Git Bash). They use POSIX `sh`, Node.js for JSON,
and `git merge-tree --write-tree` (Git 2.38 or later).

## Decisions

### The release commit has no tag until it is on main

`release.sh` runs `npm version --no-git-tag-version`, builds, and commits
`chore: release vX.Y.Z`. It refuses when `vX.Y.Z` already exists locally or on the remote, and
leaves `package.json` and `package-lock.json` untouched on failure to preserve concurrent edits. It checks for changes during the build before committing; users must avoid concurrent edits because the final check and commit are not atomic. It requires
`origin/main` in `HEAD`, so the pull request carries only the new work.

### ship tags an explicit commit and checks it

The user passes the merge commit of the release pull request. `ship.sh` accepts it only when
it is on the first-parent line of `origin/main` (a commit `main` itself made, not a commit of
a merged branch), has exactly two parents, its second parent is the matching release commit,
and its `package.json` version differs from its first parent's. The five required GitHub Actions
checks must succeed on that exact merge commit; an unavailable query fails closed. The tag name
comes from that version. A default such as "the head of main" is not used: `main` may have
moved on, and the wrong commit would be published.

### develop is synchronized without touching local branches first

`sync-develop.sh <commit on main> [refs...]` computes the new `develop` from
`origin/develop`:

- `origin/develop` already contains the commit: unchanged.
- `origin/develop` is an ancestor of the commit: the commit itself (fast-forward).
- Otherwise: a merge commit made with `git merge-tree --write-tree` and `git commit-tree`, with
  `origin/develop` as first parent. A conflict stops the script.

It then runs `git -c push.followTags=false push --atomic origin <new>:refs/heads/develop [tag]`, so the tag and
`develop` are published together or not at all, and the remote rejects the push when
`develop` or the tag moved there since the fetch. Only after the push succeeds does it
fast-forward local `develop` and local `main`.

Local `develop` must be `origin/develop` or behind it. When it has commits that are not on
`origin/develop`, the script lists them and stops; it never resets them.

### Reruns

- `release` after a failure before the commit: inspect the remaining version files and restore or retain changes deliberately before retrying.
  After a success, a second run makes the next version, as `npm version` would.
- `ship` after a failed push: no branch moved; a tag created by that run is removed if unchanged,
  pre-existing tags are preserved, and the merge commit for `develop` is made again.
- `ship` after the tag was published but `develop` was not pushed (or a manual tag push): the
  remote tag on the same commit is kept and only `develop` is pushed.
- A local or remote tag on another commit stops `ship` with the commit it points to.

### CI checks the release pull request

CI runs on pull requests into `main` as well as into `develop`. A release pull request from
`develop` is then checked on GitHub's merge result before the merge commit that `ship` tags
exists, instead of only after it lands on `main`. The rulesets do not require the checks; the
maintainer merges after they pass and selects a merge commit. Main push runs use separate
concurrency groups so later pushes cannot cancel the checks that `ship` requires. Making them required is a GitHub setting change, and it
must come after this workflow change is on `main`, or every pull request into `main` would
wait for checks that never run.

### Migration from the current state

`origin/main` is a child of `origin/develop` and does not change the version, so `ship`
refuses it. `npm run sync-develop -- e1be715` fast-forwards `develop` to `main`; after that
`npm run release` works.

## Risks

- The repository allows squash and rebase merges into `main` and does not require successful
  checks. `ship` refuses squash or rebase commits and unsuccessful merge-commit checks, but
  cannot prevent an incorrect merge into `main`. Enforcing these before merge requires GitHub
  configuration.
- `merge-tree --write-tree` needs Git 2.38 or later.
