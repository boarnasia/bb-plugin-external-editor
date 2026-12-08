# quality-checks Specification

## Purpose

Check every change before it reaches `develop` or `main`: run the type check and the tests on
every supported system, test against a real editor, and validate the specs.

## Requirements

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

### Requirement: Type check and test on every supported system
The checks SHALL run the type check and the tests on Linux, macOS and Windows, and a failure on
one system SHALL NOT stop the checks on the others.

#### Scenario: A test fails on one system
- **WHEN** a test fails on Windows only
- **THEN** the Linux and macOS jobs still report their own results

### Requirement: Validate specs
The checks SHALL validate every OpenSpec spec and change in strict mode.

#### Scenario: Invalid spec
- **WHEN** a spec or change does not pass `openspec validate --all --strict`
- **THEN** the checks fail

### Requirement: Real-editor test with Vim
The tests SHALL start Vim through the command the plugin builds, and check how the plugin
treats the result when the user writes and quits, writes then quits, quits without edits, quits
without saving, and exits with an error after saving.

#### Scenario: Error exit after saving
- **WHEN** Vim saves the edited draft and exits with `:cq`
- **THEN** the exit status is 1 and the plugin does not apply the text

### Requirement: Test the release scripts
The checks SHALL run the release scripts against a local bare repository, including failed
pushes and reruns, without contacting a real remote.

#### Scenario: Release script regression
- **WHEN** a change makes `npm run test:release` fail
- **THEN** the checks fail

#### Scenario: Later push to main
- **WHEN** another commit is pushed to `main` while the release merge's push checks are running
- **THEN** the later push does not cancel those checks
