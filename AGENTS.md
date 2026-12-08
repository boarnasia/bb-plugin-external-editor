# Agent instructions

## Branches

- `main` is the published version. Never commit to `main` directly.
- `develop` collects finished work. Never commit to `develop` directly, except for the
  release commit that `npm run release` creates and the `chore: merge main into develop`
  commit that `npm run ship` or `npm run sync-develop` creates.
- Do work on a `feat/xxx` or `fix/xxx` branch cut from `develop`.
- Squash-merge a finished branch into `develop`, then delete it locally and on the remote.
- Push `develop` without tags (`git -c push.followTags=false push origin develop`). Never use `git push --follow-tags`
  or `git push --tags`: a pushed `vX.Y.Z` tag publishes a release.

## Specs (OpenSpec)

- Behavior is specified in `openspec/specs/`. Read the related specs before changing behavior.
- Every `feat/xxx` branch has an OpenSpec change with the same name
  (`openspec/changes/xxx/`). Create it before writing code.
- A `fix/xxx` branch needs an OpenSpec change only when it changes specified behavior.
- Archive the change (`openspec archive xxx`) on the feature branch, before the squash-merge
  into `develop`, so that the code and the updated specs land in one commit.
- Write specs in English.

## Releases

- Prepare a release on `develop` with `npm run release -- patch|minor|major`. It commits the
  version without a tag.
- `main` changes only through pull requests, merged with "Create a merge commit" after CI
  passes. Never push to `main` directly.
- After the release pull request is merged, publish with `npm run ship -- <merge commit>`. It
  tags that commit and pushes the tag with `develop` brought up to `main`. Never create or
  push `vX.Y.Z` tags any other way.
- When `main` changed without a release, bring `develop` up to it with
  `npm run sync-develop -- <commit on main>`.
- See `README.md` ("Branches and releases") and `docs/adr/0003-release-through-pull-requests.md`.

## Permissions

- Commit, merge, release, ship or push only when the user asks.
