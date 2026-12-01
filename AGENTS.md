# Agent instructions

## Branches

- `main` is the published version. Never commit to `main` directly.
- `develop` collects finished work. Never commit to `develop` directly, except for the
  release commit that `npm run release` creates.
- Do work on a `feat/xxx` or `fix/xxx` branch cut from `develop`.
- Squash-merge a finished branch into `develop`, then delete it locally and on the remote.
- Push `develop` without tags (`git push origin develop`). Never use `git push --follow-tags`
  or `git push --tags`: a pushed `vX.Y.Z` tag publishes the plugin.

## Specs (OpenSpec)

- Behavior is specified in `openspec/specs/`. Read the related specs before changing behavior.
- Every `feat/xxx` branch has an OpenSpec change with the same name
  (`openspec/changes/xxx/`). Create it before writing code.
- A `fix/xxx` branch needs an OpenSpec change only when it changes specified behavior.
- Archive the change (`openspec archive xxx`) on the feature branch, before the squash-merge
  into `develop`, so that the code and the updated specs land in one commit.
- Write specs in English.

## Releases

- Tag releases on `develop` with `npm run release -- patch|minor|major`.
- Publish with `npm run ship`. It fast-forwards `main` to `develop` and pushes `main`,
  `develop` and the tag together. Never merge into `main` any other way.
- See `README.md` ("Branches and releases") and `docs/adr/0001-release-from-develop-with-ff-only.md`.

## Permissions

- Commit, merge, release, ship or push only when the user asks.
