#!/bin/sh
# Runs release.sh, ship.sh and sync-develop.sh against a local bare remote that stands in for
# GitHub, including failed pushes and reruns. It never contacts a real remote.
set -u
REPO=$(cd "$(dirname "$0")/.." && pwd)
W=$(mktemp -d "${TMPDIR:-/tmp}/relh.XXXXXX")
export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@example.invalid GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@example.invalid
export GIT_CONFIG_GLOBAL=/dev/null npm_config_update_notifier=false
mkdir -p "$W/bin"
export PATH="$W/bin:$PATH" TEST_GH_MODE=success
cat > "$W/bin/gh" <<'SH'
#!/bin/sh
[ "$TEST_GH_MODE" != error ] || exit 1
node -e 'const mode = process.env.TEST_GH_MODE; const names = ["Test (ubuntu-latest)", "Test (macos-latest)", "Test (windows-latest)", "OpenSpec", "Release scripts"].slice(0, mode === "missing" ? 4 : 5); console.log(JSON.stringify([{check_runs: names.map((name,id) => ({name,id,status: mode === "pending" && id === 0 ? "in_progress" : "completed",conclusion: mode === "pending" && id === 0 ? null : mode === "failure" && id === 0 ? "failure" : "success",app:{slug:"github-actions"}}))}]))'
SH
chmod +x "$W/bin/gh"
REAL_GIT=$(command -v git)
export REAL_GIT TEST_FAIL_LS_REMOTE=no
cat > "$W/bin/git" <<'SH'
#!/bin/sh
if [ "$1" = ls-remote ] && [ "$TEST_FAIL_LS_REMOTE" = yes ]; then exit 1; fi
exec "$REAL_GIT" "$@"
SH
chmod +x "$W/bin/git"
pass=0; failn=0
ok() { echo "PASS: $*"; pass=$((pass+1)); }
ng() { echo "FAIL: $*"; failn=$((failn+1)); }
expect_fail() { name=$1; shift; if "$@" >"$W/out" 2>&1; then ng "$name (succeeded)"; cat "$W/out"; else ok "$name -> $(grep -E '^(ship|release|sync-develop):' "$W/out" | tail -1)"; fi; }
expect_ok() { name=$1; shift; if "$@" >"$W/out" 2>&1; then ok "$name"; else ng "$name"; cat "$W/out"; fi; }
rsha() { git --git-dir="$W/remote.git" rev-parse "$1"; }

git init -q --bare -b main "$W/remote.git"
git init -q -b main "$W/seed" && cd "$W/seed"
mkdir scripts && cp "$REPO"/scripts/release.sh "$REPO"/scripts/ship.sh "$REPO"/scripts/sync-develop.sh scripts/
cat > package.json <<'J'
{
  "name": "h",
  "version": "0.3.2",
  "scripts": {
    "typecheck": "echo typecheck",
    "test": "echo test",
    "build": "node build-test.cjs",
    "release": "sh scripts/release.sh",
    "ship": "sh scripts/ship.sh",
    "sync-develop": "sh scripts/sync-develop.sh"
  }
}
J
cat > package-lock.json <<'J'
{
  "name": "h",
  "version": "0.3.2",
  "lockfileVersion": 3,
  "requires": true,
  "packages": { "": { "name": "h", "version": "0.3.2" } }
}
J
cat > build-test.cjs <<'JS'
const fs = require("fs");
if (process.env.TEST_CONCURRENT_EDIT) {
  for (const file of ["package.json", "package-lock.json"]) fs.appendFileSync(file, " \n");
  if (process.env.TEST_CONCURRENT_EDIT === "fail") process.exit(1);
}
JS
printf 'readme\n' > README.md
git add -A && git commit -qm "chore: release v0.3.2" && git tag -a v0.3.2 -m v0.3.2
# Like the repository after v0.3.2: main merged develop in a pull request, so main is a child of develop.
git switch -q -c develop
printf 'ci\n' > ci.txt && git add ci.txt && git commit -qm "feat: ci"
git switch -q main && git merge -q --no-ff -m "Merge pull request #4 from develop" develop
git remote add origin "$W/remote.git" && git push -q origin main develop v0.3.2

# A maintainer clone and a "GitHub" clone that merges pull requests.
git clone -q "$W/remote.git" "$W/dev" && cd "$W/dev" && git switch -q develop
git clone -q "$W/remote.git" "$W/gh"
merge_pr() { (cd "$W/gh" && git fetch -q origin && git switch -q main && git reset -q --hard origin/main && git merge -q --no-ff -m "Merge pull request: $1" "origin/$1" >/dev/null && git push -q origin main && git rev-parse HEAD); }

echo "## current state: main is a child of develop, no new version"
expect_fail "release before sync" npm run --silent release -- patch
expect_fail "ship on an untagged non-release merge" npm run --silent ship -- origin/main
expect_fail "ship without a commit" npm run --silent ship
git tag -a v9.9.9 -m unrelated HEAD
git config push.followTags true
expect_ok "sync-develop to main" npm run --silent sync-develop -- origin/main
[ -z "$(git --git-dir="$W/remote.git" tag -l v9.9.9)" ] && ok "sync ignores push.followTags" || ng "sync published unrelated tag"
git config --unset push.followTags
[ "$(rsha develop)" = "$(rsha main)" ] && ok "remote develop fast-forwarded to main" || ng "develop not at main"
[ -z "$(git --git-dir="$W/remote.git" tag -l 'v0.3.3')" ] && ok "no tag pushed by sync" || ng "tag pushed"

echo "## release v0.3.3 through a pull request"
TEST_FAIL_LS_REMOTE=yes; export TEST_FAIL_LS_REMOTE
expect_fail "release stops on tag query failure" npm run --silent release -- patch
[ "$(node -p 'require("./package.json").version')" = "0.3.3" ] && ok "failed tag query leaves version for inspection" || ng "failed tag query lost version"
git checkout -- package.json package-lock.json
TEST_FAIL_LS_REMOTE=no; export TEST_FAIL_LS_REMOTE
for mode in fail success; do
  TEST_CONCURRENT_EDIT=$mode; export TEST_CONCURRENT_EDIT
  BEFORE=$(git rev-parse HEAD)
  expect_fail "release preserves concurrent edits (build $mode)" npm run --silent release -- patch
  [ "$(tail -1 package.json)" = " " ] && [ "$(tail -1 package-lock.json)" = " " ] && [ "$(git rev-parse HEAD)" = "$BEFORE" ] && ok "both concurrent edits preserved ($mode)" || ng "concurrent edits lost or committed ($mode)"
  git checkout -- package.json package-lock.json
done
unset TEST_CONCURRENT_EDIT
mkdir -p .git/hooks
cat > .git/hooks/pre-commit <<'SH'
#!/bin/sh
printf 'hook edit\n' >> package.json
printf 'hook edit\n' >> package-lock.json
exit 1
SH
chmod +x .git/hooks/pre-commit
expect_fail "release preserves edits when commit fails" npm run --silent release -- patch
grep -q 'hook edit' package.json && grep -q 'hook edit' package-lock.json && ok "commit failure preserves both edits" || ng "commit failure lost edits"
rm .git/hooks/pre-commit
git checkout -- package.json package-lock.json
expect_ok "release patch" npm run --silent release -- patch
[ "$(git log -1 --format=%s)" = "chore: release v0.3.3" ] && [ -z "$(git tag -l v0.3.3)" ] && ok "release commit without tag" || ng "release commit/tag"
git push -q origin develop
M=$(merge_pr develop)
expect_fail "ship with the develop-side release commit" npm run --silent ship -- develop
TEST_FAIL_LS_REMOTE=yes; export TEST_FAIL_LS_REMOTE
expect_fail "ship stops on tag query failure" npm run --silent ship -- "$M"
[ -z "$(git tag -l v0.3.3)" ] && ok "failed tag query creates no tag" || ng "failed tag query created tag"
TEST_FAIL_LS_REMOTE=no; export TEST_FAIL_LS_REMOTE
TEST_GH_MODE=error; export TEST_GH_MODE
expect_fail "ship when GitHub checks cannot be queried" npm run --silent ship -- "$M"
TEST_GH_MODE=failure; export TEST_GH_MODE
expect_fail "ship when CI failed" npm run --silent ship -- "$M"
[ -z "$(git tag -l v0.3.3)" ] && ok "CI failures create no local tag" || ng "CI failure created tag"
TEST_GH_MODE=success; export TEST_GH_MODE
git config push.followTags true
expect_ok "ship the merge commit" npm run --silent ship -- "$M"
[ -z "$(git --git-dir="$W/remote.git" tag -l v9.9.9)" ] && ok "ship ignores push.followTags" || ng "ship published unrelated tag"
git config --unset push.followTags
git tag -d v9.9.9 >/dev/null
[ "$(rsha 'v0.3.3^{commit}')" = "$M" ] && ok "remote tag v0.3.3 on the merge commit" || ng "tag target"
[ "$(rsha develop)" = "$M" ] && [ "$(git rev-parse develop)" = "$M" ] && ok "develop fast-forwarded to the merge" || ng "develop sync"
expect_ok "ship again (rerun is a no-op)" npm run --silent ship -- "$M"

echo "## develop moved on after the release pull request merged"
expect_ok "release minor" npm run --silent release -- minor
git push -q origin develop
M2=$(merge_pr develop)
printf 'f\n' > f.txt && git add f.txt && git commit -qm "feat: f" && git push -q origin develop
F=$(git rev-parse HEAD)
expect_ok "ship 0.4.0 with develop ahead" npm run --silent ship -- "$M2"
D=$(rsha develop)
[ "$(git --git-dir="$W/remote.git" rev-parse "$D^1")" = "$F" ] && [ "$(git --git-dir="$W/remote.git" rev-parse "$D^2")" = "$M2" ] && ok "develop merged main (parents: develop, merge)" || ng "merge parents"
[ "$(rsha 'v0.4.0^{commit}')" = "$M2" ] && ok "tag v0.4.0 on the merge" || ng "v0.4.0"

echo "## failed push leaves local state for a safe rerun"
expect_ok "release patch 0.4.1" npm run --silent release -- patch
git push -q origin develop
M3=$(merge_pr develop)
printf '#!/bin/sh\necho rejected >&2\nexit 1\n' > "$W/remote.git/hooks/pre-receive" && chmod +x "$W/remote.git/hooks/pre-receive"
BEFORE=$(git rev-parse develop)
git fetch -q --no-tags origin
git tag -a v0.4.1 -m existing "$M3"
EXISTING_TAG=$(git rev-parse refs/tags/v0.4.1)
expect_fail "ship preserves a pre-existing tag on failure" npm run --silent ship -- "$M3"
[ -n "$EXISTING_TAG" ] && [ "$(git rev-parse refs/tags/v0.4.1)" = "$EXISTING_TAG" ] && ok "pre-existing local tag preserved" || ng "pre-existing local tag changed"
git tag -d v0.4.1 >/dev/null
expect_fail "ship with a rejected push" npm run --silent ship -- "$M3"
[ -z "$(git tag -l v0.4.1)" ] && ok "new local tag removed after rejected push" || ng "new local tag remains"
[ "$(git rev-parse develop)" = "$BEFORE" ] && ok "local develop unchanged after the failed push" || ng "local develop moved"
[ -z "$(git --git-dir="$W/remote.git" tag -l v0.4.1)" ] && ok "no remote tag after the failed push" || ng "remote tag pushed"
rm "$W/remote.git/hooks/pre-receive"
expect_ok "rerun ship after the failure" npm run --silent ship -- "$M3"
[ "$(rsha 'v0.4.1^{commit}')" = "$M3" ] && ok "v0.4.1 published on the merge" || ng "v0.4.1"

echo "## refusals that keep the user's work"
printf 'local\n' > l.txt && git add l.txt && git commit -qm "wip: local"
L=$(git rev-parse HEAD)
expect_fail "sync with an unpushed local commit" npm run --silent sync-develop -- origin/main
[ "$(git rev-parse HEAD)" = "$L" ] && ok "unpushed local commit kept" || ng "local commit lost"
git reset -q --hard HEAD~1   # removes the test commit made above
git tag -a v0.4.2 -m stale HEAD
expect_fail "release when the tag already exists" npm run --silent release -- patch
[ "$(node -p 'require("./package.json").version')" = "0.4.2" ] && ok "package files left for inspection" || ng "package version lost"
git checkout -- package.json package-lock.json
git tag -d v0.4.2 >/dev/null
expect_ok "release patch 0.4.2" npm run --silent release -- patch
git push -q origin develop
M4=$(merge_pr develop)
(cd "$W/gh" && git tag -a v0.4.2 -m other HEAD~1 && git push -q origin v0.4.2)
git tag -d v0.4.2 >/dev/null 2>&1 || true
expect_fail "ship when a tag points elsewhere" npm run --silent ship -- "$M4"
grep -q 'exists on origin at another commit' "$W/out" && ok "remote tag diagnosed" || ng "remote tag diagnosis"
expect_fail "remote tag diagnosis repeats correctly" npm run --silent ship -- "$M4"
grep -q 'exists on origin at another commit' "$W/out" && ok "remote diagnosis remains correct" || ng "remote diagnosis changed"
[ -z "$(git --git-dir="$W/remote.git" tag --points-at "$M4")" ] && ok "no tag on the merge" || ng "tag on the merge"
echo "## reruns: merge path after a failed push, and a tag already published"
git tag -d v0.4.2 >/dev/null 2>&1 || true
(cd "$W/gh" && git push -q origin :refs/tags/v0.4.2)
printf 'g\n' > g.txt && git add g.txt && git commit -qm "feat: g" && git push -q origin develop
G=$(git rev-parse HEAD)
printf '#!/bin/sh\nexit 1\n' > "$W/remote.git/hooks/pre-receive" && chmod +x "$W/remote.git/hooks/pre-receive"
expect_fail "ship 0.4.2 (merge path) with a rejected push" npm run --silent ship -- "$M4"
[ "$(git rev-parse develop)" = "$G" ] && [ "$(git rev-list --count "$G..develop")" = 0 ] && ok "local develop unchanged, no local merge commit" || ng "local develop moved"
rm "$W/remote.git/hooks/pre-receive"
expect_ok "rerun ship 0.4.2" npm run --silent ship -- "$M4"
D=$(rsha develop)
[ "$(git --git-dir="$W/remote.git" rev-parse "$D^1")" = "$G" ] && [ "$(git --git-dir="$W/remote.git" rev-parse "$D^2")" = "$M4" ] && [ "$(rsha 'v0.4.2^{commit}')" = "$M4" ] && ok "develop merged main once, tag on the merge" || ng "rerun merge"
expect_ok "release patch 0.4.3" npm run --silent release -- patch
git push -q origin develop
M5=$(merge_pr develop)
(cd "$W/gh" && git fetch -q && git tag -a v0.4.3 -m v0.4.3 "$M5" && git push -q origin v0.4.3)
expect_ok "ship when the tag is already published (develop only)" npm run --silent ship -- "$M5"
[ "$(rsha develop)" = "$M5" ] && [ "$(rsha 'v0.4.3^{commit}')" = "$M5" ] && ok "develop synced, published tag kept" || ng "published-tag rerun"
echo "## release head moved before merge"
expect_ok "prepare 0.4.4" npm run --silent release -- patch
git push -q origin develop
printf 'later\n' > later.txt && git add later.txt && git commit -qm "feat: later" && git push -q origin develop
M6=$(merge_pr develop)
expect_fail "ship refuses a release PR head that advanced" npm run --silent ship -- "$M6"
[ -z "$(git tag -l v0.4.4)" ] && [ -z "$(git --git-dir="$W/remote.git" tag -l v0.4.4)" ] && ok "advanced head never tagged" || ng "advanced head tagged"
expect_ok "sync develop after the refused release" npm run --silent sync-develop -- "$M6"
echo "## CI still running or a required check missing"
expect_ok "prepare 0.4.5" npm run --silent release -- patch
git push -q origin develop
M7=$(merge_pr develop)
TEST_GH_MODE=pending; export TEST_GH_MODE
expect_fail "ship while a required check is running" npm run --silent ship -- "$M7"
TEST_GH_MODE=missing; export TEST_GH_MODE
expect_fail "ship when a required check never ran" npm run --silent ship -- "$M7"
[ -z "$(git tag -l v0.4.5)" ] && [ -z "$(git --git-dir="$W/remote.git" tag -l v0.4.5)" ] && ok "unfinished CI never tagged" || ng "unfinished CI tagged"
TEST_GH_MODE=success; export TEST_GH_MODE
expect_ok "ship 0.4.5 once CI passed" npm run --silent ship -- "$M7"
echo "## squash merge of a release pull request"
expect_ok "prepare 0.4.6" npm run --silent release -- patch
git push -q origin develop
S=$(cd "$W/gh" && git fetch -q origin && git switch -q main && git reset -q --hard origin/main && git merge -q --squash origin/develop >/dev/null && git commit -qm "chore: release v0.4.6 (#9)" && git push -q origin main && git rev-parse HEAD)
expect_fail "ship refuses a squash merge" npm run --silent ship -- "$S"
[ -z "$(git tag -l v0.4.6)" ] && [ -z "$(git --git-dir="$W/remote.git" tag -l v0.4.6)" ] && ok "squash merge never tagged" || ng "squash merge tagged"
expect_ok "sync develop after the squash merge" npm run --silent sync-develop -- "$S"
echo "## release commit edited by hand"
node -e 'for (const f of ["package.json", "package-lock.json"]) { const p = require("./" + f); p.version = "0.4.7"; if (p.packages) p.packages[""].version = "0.4.7"; require("fs").writeFileSync(f, JSON.stringify(p, null, 2) + "\n"); }'
printf 'extra\n' > extra.txt && git add package.json package-lock.json extra.txt && git commit -qm "chore: release v0.4.7" && git push -q origin develop
M8=$(merge_pr develop)
expect_fail "ship refuses a release commit with other files" npm run --silent ship -- "$M8"
[ -z "$(git tag -l v0.4.7)" ] && [ -z "$(git --git-dir="$W/remote.git" tag -l v0.4.7)" ] && ok "edited release commit never tagged" || ng "edited release commit tagged"
echo "## conflict"
(cd "$W/gh" && git fetch -q && git switch -q main && git reset -q --hard origin/main && printf 'main\n' > README.md && git commit -qam "fix: main" && git push -q origin main)
printf 'dev\n' > README.md && git commit -qam "docs: dev" && git push -q origin develop
DEV=$(rsha develop)
expect_fail "sync with a conflict" npm run --silent sync-develop -- origin/main
[ "$(rsha develop)" = "$DEV" ] && [ -z "$(git status --porcelain)" ] && ok "nothing pushed, tree clean" || ng "conflict state"
echo "TOTAL: $pass passed, $failn failed"
rm -rf "$W"
[ "$failn" -eq 0 ]
