## 1. Scripts

- [x] 1.1 `release.sh`: version commit without a tag; refuse without `origin/main`; preserve files for inspection on failure
- [x] 1.2 `ship.sh`: tag an explicit, verified merge commit on `main`; reuse a matching tag
- [x] 1.3 `sync-develop.sh`: fast-forward or merge without moving local branches before the push; atomic push
- [x] 1.4 `package.json` scripts; remove `check-release-branch.sh`

## 2. Checks

- [x] 2.1 `scripts/release-flow.test.sh` against a local bare repository, with failed pushes and reruns
- [x] 2.2 CI job that runs `npm run test:release`
- [x] 2.3 CI runs on pull requests into `main` as well as `develop`

## 3. Docs

- [x] 3.1 ADR 0003 superseding ADR 0001
- [x] 3.2 README and AGENTS.md
