# 0001: Tag releases on develop and fast-forward main to them

- Status: superseded by [0003](0003-release-through-pull-requests.md)
- Date: 2026-12-02

## Context

Users install this plugin from GitHub by tag (`bb plugin install
git:https://github.com/boarnasia/bb-plugin-external-editor@vX.Y.Z`), and a bb marketplace
listing would also point at a tag, so pushing a `vX.Y.Z` tag publishes a release. Work collects on a long-lived `develop` branch, and `main` should
always show the published version.

## Decision

- Run `npm version` (via `npm run release`) on `develop`. The release commit and the tag live
  on `develop`.
- Move `main` only by fast-forwarding it to the tagged `develop` commit (`npm run ship`).
  Never squash, rebase or create a merge commit into `main`.
- Do the fast-forward locally and push `main`, `develop` and the tag in one
  `git push --atomic`. Do not merge into `main` through GitHub pull requests.
- Do not push tags until `npm run ship`.

## Consequences

- The head of `main` is always the commit of the latest tag, so `main` and the published
  version cannot disagree.
- A squash or rebase merge would leave the tag on a commit that is not in `main`. That is why
  GitHub's merge button is not used: it cannot fast-forward.
- Pushing tags early (for example with `git push --follow-tags` on `develop`) would publish
  before `main` moves, so agents and scripts must push `develop` without tags.
- An urgent fix while `develop` holds unreleased work needs the manual path in the README.
