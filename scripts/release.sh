#!/bin/sh
# Prepares a release: commits the new version without a tag. The commit reaches main through a
# pull request, and npm run ship tags the merge on main (docs/adr/0003).
set -eu

fail() {
  echo "release: $*" >&2
  exit 1
}

remote=origin

[ $# -eq 1 ] || fail "usage: npm run release -- patch|minor|major|X.Y.Z"

branch=$(git symbolic-ref --quiet --short HEAD || true)
if [ "$branch" != "develop" ] && [ "${RELEASE_ANY_BRANCH:-}" != "1" ]; then
  fail "run on develop (current: ${branch:-detached HEAD}). Set RELEASE_ANY_BRANCH=1 to release from another branch."
fi
[ -z "$(git status --porcelain)" ] || fail "the working tree has uncommitted changes."

git fetch --quiet --no-tags "$remote"
# Without main in its history, the release pull request would also carry main's own commits back.
git merge-base --is-ancestor "$remote/main" HEAD ||
  fail "HEAD does not contain $remote/main. Run npm run sync-develop first."
if [ "$branch" = "develop" ]; then
  git merge-base --is-ancestor "$remote/develop" HEAD ||
    fail "local develop is behind or diverged from $remote/develop. Update develop first."
fi

npm run typecheck
npm test

# Never restore over edits made by another process while the release runs.
snapshot=$(mktemp -d "${TMPDIR:-/tmp}/release-version.XXXXXX")
cleanup() {
  rm -rf "$snapshot"
  echo "release: version files may have changed; inspect git diff before restoring or retrying." >&2
}
trap cleanup EXIT
npm version "$1" --no-git-tag-version >/dev/null
version=$(node -p 'require("./package.json").version')
tag="v$version"
cp package.json "$snapshot/package.json"
cp package-lock.json "$snapshot/package-lock.json"
remote_tag=$(git ls-remote --tags "$remote" "refs/tags/$tag") ||
  fail "could not query $remote for $tag."
if git rev-parse --verify --quiet "refs/tags/$tag" >/dev/null || [ -n "$remote_tag" ]; then
  fail "$tag already exists."
fi
npm run build
cmp -s package.json "$snapshot/package.json" && cmp -s package-lock.json "$snapshot/package-lock.json" ||
  fail "version files changed during release; inspect them before retrying."
git commit --quiet -m "chore: release $tag" -- package.json package-lock.json
trap - EXIT
rm -rf "$snapshot"

git log -1 --format="%h %s"
cat <<MSG
Next:
  git -c push.followTags=false push $remote ${branch:-HEAD}
  Open a pull request from ${branch:-this branch} into main and merge it with "Create a merge commit".
  Then, on develop: npm run ship -- <merge commit on main>
MSG
