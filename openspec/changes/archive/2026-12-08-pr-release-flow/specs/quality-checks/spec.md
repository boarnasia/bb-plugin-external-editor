## MODIFIED Requirements

### Requirement: Check every change in CI
The repository SHALL run its checks in GitHub Actions for every pull request into `develop` or
`main` and every push to `develop` or `main`.

#### Scenario: Pull request into develop
- **WHEN** a pull request into `develop` is opened or updated
- **THEN** the checks run on its head commit

#### Scenario: Release pull request into main
- **WHEN** a pull request from `develop` into `main` is opened or updated
- **THEN** the checks run before it is merged

#### Scenario: Push to develop or main
- **WHEN** commits are pushed to `develop` or `main`
- **THEN** the checks run on the pushed commit

## ADDED Requirements

### Requirement: Test the release scripts
The checks SHALL run the release scripts against a local bare repository, including failed
pushes and reruns, without contacting a real remote.

#### Scenario: Release script regression
- **WHEN** a change makes `npm run test:release` fail
- **THEN** the checks fail

#### Scenario: Later push to main
- **WHEN** another commit is pushed to `main` while the release merge's push checks are running
- **THEN** the later push does not cancel those checks
