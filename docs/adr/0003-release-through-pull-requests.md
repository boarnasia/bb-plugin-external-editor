# 0003: Release through pull requests into main and tag the merge commit

- Status: accepted
- Date: 2026-12-07
- Supersedes: [0001](0001-release-from-develop-with-ff-only.md)

## Context

ADR 0001 tagged the release on `develop` and fast-forwarded `main` to it with a direct push.
The repository now has a GitHub ruleset on `main` that requires a pull request for every change
and allows no bypass, but does not require status checks or restrict merge methods. A ruleset on `develop` that blocks force pushes and deletion. A direct
push to `main` is rejected, and a pull request cannot fast-forward: the merge button always
makes a new commit on `main` (a merge, squash or rebase commit). A tag made on `develop` is
therefore never the head of `main`.

v0.3.2 was shipped the old way. Afterwards `main` received the merge commit of pull request
#4 without a version change or tag, so `main` was a child of `develop` and `npm run ship`
could no longer fast-forward.

Users install the plugin by tag, and the bb marketplace entry follows tags, so pushing a
`vX.Y.Z` tag publishes a release.

## Decision

- `npm run release` commits the new version on `develop` without a tag. It requires that
  `develop` already contains `origin/main`.
- The release reaches `main` through a pull request from `develop`, merged with "Create a merge
  commit", so that `main`'s merge commit has the release commit of `develop` as a parent.
- `npm run ship -- <merge commit>` tags the commit the user names, after checking that it is on
  the first-parent line of `origin/main` that it changes the version, has exactly two parents, and has the matching release commit, which changes only the version files, as second parent. It queries GitHub and requires the five named GitHub Actions checks to succeed on that exact merge commit; an unavailable query fails closed. It brings `develop`
  up to that commit (fast-forward, or a merge commit when `develop` moved on) and pushes
  `develop` and the tag in one `git push --atomic`, with `push.followTags` disabled.
- `npm run sync-develop -- <commit on main>` brings `develop` up to `main` without a tag.
- The scripts never reset or force-push a branch. They build the new `develop` commit without
  touching local branches, push it, and move local `develop` and `main` only after the push
  succeeds. They stop when the commit, the tag or local `develop` is ambiguous.

## Consequences

- The tag points to the commit at the head of `main` right after the release merge, so `main`
  and the published version agree.
- After a release `develop` contains `main`: it is the merge commit itself after a
  fast-forward, or a merge of `main` when `develop` moved on meanwhile.
- Squash and rebase merges are rejected, as is a PR head that advanced beyond the release
  commit. If `develop` advances before merging, prepare a new release commit before merging.
- Main push CI runs use separate concurrency groups so a later push cannot cancel the release
  commit’s checks. If a run was cancelled or failed, rerun its jobs in GitHub Actions and wait
  for success before retrying `ship`.
- The check requires an authenticated `gh` and successful push CI on the merge commit. It does
  not verify reviews, branch protection, or the workflow definition, and does not prevent a
  direct tag push. Required checks and tag restrictions remain separate GitHub settings.
- A pull request into `main` that does not change the version leaves `main` without a tag at
  its head until the next release. `sync-develop` keeps `develop` able to contain `main`.
- `npm run test:release` runs the scripts against a local bare repository, including failed
  pushes and reruns, and CI runs it.

## Considered Options

- Keep ADR 0001 and give the maintainer a bypass on the `main` ruleset: rejected by the
  maintainer, who keeps pull requests required on `main`.
- Tag the release commit on `develop` before the pull request: rejected, because the tag would
  not be the commit that `main` publishes, and it would be pushed before review.
