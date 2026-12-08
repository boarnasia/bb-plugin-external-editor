#!/bin/sh
# Publishes a release whose pull request merged into main: tags the given merge commit, then
# brings develop up to it and pushes develop and the tag together (docs/adr/0003).
set -eu

fail() {
  echo "ship: $*" >&2
  exit 1
}

remote=origin

[ $# -eq 1 ] || fail "usage: npm run ship -- <merge commit of the release pull request on main>"
branch=$(git symbolic-ref --quiet --short HEAD || true)
[ "$branch" = "develop" ] || fail "run on develop (current: ${branch:-detached HEAD})."
[ -z "$(git status --porcelain)" ] || fail "the working tree has uncommitted changes."

git fetch --quiet --no-tags "$remote"
target=$(git rev-parse --verify --quiet "$1^{commit}") || fail "unknown commit: $1."
# Only a commit on main's own line is what main published; commits of merged branches are not.
git rev-list --first-parent "$remote/main" | grep -qx "$target" ||
  fail "$target is not on the first-parent line of $remote/main."

version_at() {
  git show "$1:package.json" | node -e 'let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => console.log(JSON.parse(s).version))'
}
version=$(version_at "$target")
tag="v$version"
parent=$(git rev-parse --verify --quiet "$target^1") || fail "$target has no parent."
[ "$(version_at "$parent")" != "$version" ] ||
  fail "$target does not change the version ($version), so it is not the merge of a release pull request."

# Require an actual two-parent merge, with the release commit as its second parent.
parents=$(git rev-list --parents -n 1 "$target")
set -- $parents
[ "$#" -eq 3 ] || fail "$target is not a two-parent release merge."
release_commit=$3
[ "$(git log -1 --format=%s "$release_commit")" = "chore: release $tag" ] ||
  fail "release PR head is not the release commit for $tag; prepare a new release."
[ "$(version_at "$release_commit")" = "$version" ] || fail "release commit version does not match $tag."
# npm run release commits only the version files, so anything else means the commit was edited.
extra=$(git diff --name-only "$release_commit^1" "$release_commit" -- ':(top)' ':(top,exclude)package.json' ':(top,exclude)package-lock.json') ||
  fail "could not read the files of release commit $release_commit."
[ -z "$extra" ] ||
  fail "release commit $(git rev-parse --short "$release_commit") changes more than the version files: $(echo $extra); prepare a new release."
# Check the exact main merge, not a potentially stale PR head or a ruleset setting.
checks=$(gh api --paginate --slurp "repos/{owner}/{repo}/commits/$target/check-runs?per_page=100") ||
  fail "could not query GitHub checks for $target."
printf '%s' "$checks" | node -e '
let s=""; process.stdin.on("data", d => s += d).on("end", () => {
  try {
    const pages = JSON.parse(s);
    const runs = pages.flatMap(p => p.check_runs);
    const required = ["Test (ubuntu-latest)", "Test (macos-latest)", "Test (windows-latest)", "OpenSpec", "Release scripts"];
    for (const name of required) {
      const run = runs.filter(r => r && r.name === name && r.app && r.app.slug === "github-actions").sort((a,b) => b.id-a.id)[0];
      if (!run || run.status !== "completed" || run.conclusion !== "success") throw new Error(name + " is missing or not successful");
    }
  } catch (e) { console.error("ship: GitHub CI verification failed: " + e.message); process.exitCode = 1; }
});' || fail "required GitHub Actions checks must succeed on the main merge commit."

# Query before inspecting local tags, and never interpret a failed query as an absent tag.
remote_refs=$(git ls-remote --tags "$remote" "refs/tags/$tag" "refs/tags/$tag^{}") ||
  fail "could not query $remote for $tag."
remote_tag=$(printf '%s\n' "$remote_refs" | awk '$2 ~ /\^\{\}$/ {print $1}')
[ -n "$remote_tag" ] || remote_tag=$(printf '%s\n' "$remote_refs" | awk '$2 !~ /\^\{\}$/ && NF == 2 {print $1}')
if [ -n "$remote_tag" ] && [ "$remote_tag" != "$target" ]; then
  fail "$tag already exists on $remote at another commit ($remote_tag); investigate the remote tag."
fi
if git rev-parse --verify --quiet "refs/tags/$tag" >/dev/null; then
  [ "$(git rev-parse "$tag^{commit}")" = "$target" ] ||
    fail "local $tag points to $(git rev-parse --short "$tag^{commit}"), not $(git rev-parse --short "$target"). Investigate it before removing it."
  local_tag=yes
else
  local_tag=no
fi
created_tag=no
cleanup() {
  if [ "$created_tag" = yes ] && [ "$(git rev-parse --verify --quiet "refs/tags/$tag" || :)" = "$created_oid" ]; then
    git tag -d "$tag" >/dev/null || echo "ship: could not remove newly created local $tag; inspect it before retrying." >&2
  fi
}
trap cleanup EXIT
if [ -n "$remote_tag" ]; then
  [ "$remote_tag" = "$target" ] || fail "$tag already exists on $remote at another commit ($remote_tag)."
  # The tag is already published by an earlier run; only develop may be left.
  [ "$local_tag" = yes ] || git fetch --quiet "$remote" "refs/tags/$tag:refs/tags/$tag"
  push_tag=""
else
  # A tag left by an earlier run that failed to push points to the same commit and is reused.
  if [ "$local_tag" != yes ]; then
    git tag -a "$tag" -m "$tag" "$target"
    created_oid=$(git rev-parse "refs/tags/$tag")
    created_tag=yes
  fi
  push_tag="refs/tags/$tag"
fi

sh "$(dirname "$0")/sync-develop.sh" "$target" ${push_tag:+"$push_tag"}
created_tag=no
trap - EXIT
echo "ship: published $tag at $(git rev-parse --short "$target")."
