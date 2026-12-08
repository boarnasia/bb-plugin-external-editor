# release-process Specification

## Purpose

Publish a release only through a pull request into `main`: prepare the version on `develop`,
tag the merge commit that `main` publishes, and keep `develop` containing `main`, without ever
discarding local work.

## Requirements

### Requirement: Prepare a release without publishing it
`npm run release` SHALL commit the new version on `develop` without creating or pushing a tag,
and SHALL refuse when `develop` does not contain `origin/main` or when the tag already exists.

#### Scenario: Release before develop contains main
- **WHEN** `origin/main` has a commit that `develop` does not contain
- **THEN** `npm run release` stops and asks for `npm run sync-develop`

#### Scenario: Tag already exists
- **WHEN** the new version's tag exists locally or on the remote
- **THEN** `npm run release` stops without committing and leaves the modified version files for inspection

### Requirement: Tag the commit that main publishes
`npm run ship` SHALL tag only a commit the user names, and only when that commit is on the
first-parent line of `origin/main`, changes the version, is a two-parent merge with the matching release commit as its second parent, that release commit changes only `package.json` and `package-lock.json`, and has all named GitHub Actions CI checks successful on that exact commit. Failed or unavailable checks and tag queries SHALL stop publication.

#### Scenario: Merge commit of a release pull request
- **WHEN** the user runs `npm run ship -- <merge commit>` after the release pull request merged
- **THEN** `vX.Y.Z` points to that merge commit and is pushed atomically with `develop`

#### Scenario: Commit that is not the release merge
- **WHEN** the commit is a commit of the merged branch, or does not change the version
- **THEN** `npm run ship` stops without creating or pushing a tag

#### Scenario: Release pull request head moved
- **WHEN** `develop` received another commit after `npm run release` and the pull request merged with it
- **THEN** `npm run ship` stops without creating or pushing a tag

#### Scenario: Squash or rebase merge
- **WHEN** the release pull request was merged with a squash or rebase merge
- **THEN** `npm run ship` stops without creating or pushing a tag

#### Scenario: Edited release commit
- **WHEN** the release commit changes a file other than `package.json` and `package-lock.json`
- **THEN** `npm run ship` stops without creating or pushing a tag

#### Scenario: CI not passed
- **WHEN** a named check on the merge commit failed, is still running or never ran, or GitHub cannot be queried
- **THEN** `npm run ship` stops without creating or pushing a tag

### Requirement: Bring develop up to main
After a release or another change to `main`, the scripts SHALL make `develop` contain the given
commit on `main`, by fast-forward when possible and by a merge commit otherwise, and SHALL stop
on a merge conflict without pushing.

#### Scenario: develop moved on during the release
- **WHEN** `develop` has new commits that are not on `main`
- **THEN** `develop` gets a merge commit whose parents are `develop` and the commit on `main`

### Requirement: Never discard local work
The release scripts SHALL NOT reset or force-push a branch, SHALL move local branches only after
the push succeeds, and SHALL stop when local `develop` has commits that are not on
`origin/develop`.

#### Scenario: Unpushed local commit
- **WHEN** local `develop` has a commit that is not on `origin/develop`
- **THEN** the script lists it, stops, and leaves it in place

#### Scenario: Failed push
- **WHEN** the push of `develop` and the tag is rejected
- **THEN** local `develop` is unchanged and running `npm run ship` again with the same commit
  completes the release

#### Scenario: Release pull request head advanced
- **WHEN** another commit is added after the release commit before the pull request is merged
- **THEN** `ship` stops without creating or pushing a tag

#### Scenario: Failed publication
- **WHEN** publication fails after creating a local tag
- **THEN** the script removes the tag it created if it is unchanged and preserves pre-existing tags

#### Scenario: Automatic tag following is configured
- **WHEN** Git is configured with `push.followTags=true` and an unrelated local annotated tag is reachable
- **THEN** neither `ship` nor `sync-develop` pushes that tag implicitly

#### Scenario: Edits during a failed release
- **WHEN** a user edits version files after the version update and the build or commit fails
- **THEN** the script leaves those edits in place for inspection
