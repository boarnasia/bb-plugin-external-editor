## Why

`main` now requires a pull request for every change and allows no bypass, so `npm run ship`
can no longer fast-forward and push `main`. After v0.3.2, `main` also received a merge
commit without a version change or tag, so `main` is a child of `develop`. Releases need a
flow that goes through a pull request and still tags exactly what `main` publishes.

## What Changes

- `npm run release` commits the new version on `develop` without a tag, and requires that
  `develop` contains `origin/main`.
- The release reaches `main` through a pull request merged with a merge commit.
- `npm run ship -- <merge commit>` tags that commit on `main` and brings `develop` up to it,
  pushing `develop` and the tag atomically.
- New `npm run sync-develop -- <commit on main>` brings `develop` up to `main` without a tag.
- The scripts never reset or force-push, move local branches only after a successful push, and
  stop when the commit, the tag or local `develop` is ambiguous. Runs can be repeated.
- `npm run test:release` tests the scripts against a local bare repository; CI runs it.
- CI also checks pull requests into `main`, so a release pull request is checked before it
  merges.
- ADR 0003 supersedes ADR 0001; README and AGENTS.md describe the new flow.

## Capabilities

### New Capabilities

- `release-process`: how a release is prepared, merged, tagged and synchronized.

### Modified Capabilities

- `quality-checks`: CI also tests the release scripts and checks pull requests into `main`.

## Impact

`scripts/release.sh`, `scripts/ship.sh`, `scripts/sync-develop.sh`,
`scripts/release-flow.test.sh`, `scripts/check-release-branch.sh` (removed), `package.json`,
`.github/workflows/ci.yml`, README, AGENTS.md, `docs/adr/`. No change to the plugin itself.
