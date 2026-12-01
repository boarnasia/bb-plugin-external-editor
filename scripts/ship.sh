#!/bin/sh
# Publishes the release tagged on develop: fast-forwards main and pushes main, develop and the tag together.
set -eu

fail() {
  echo "ship: $*" >&2
  exit 1
}

remote=origin

branch=$(git symbolic-ref --quiet --short HEAD || true)
[ "$branch" = "develop" ] || fail "run on develop (current: ${branch:-detached HEAD})."
[ -z "$(git status --porcelain)" ] || fail "the working tree has uncommitted changes."

tag=$(git tag --points-at HEAD --list 'v[0-9]*' | head -n 1)
[ -n "$tag" ] || fail "develop has no vX.Y.Z tag on HEAD. Run npm run release first."

git fetch --quiet "$remote"
if git rev-parse --verify --quiet "refs/remotes/$remote/main" >/dev/null; then
  git merge-base --is-ancestor "$remote/main" main ||
    fail "local main is behind or diverged from $remote/main. Update main first."
fi
git merge-base --is-ancestor main develop ||
  fail "main is not an ancestor of develop, so it cannot fast-forward."

git switch --quiet main
# Return to develop even when the merge or the push fails.
trap 'git switch --quiet develop' EXIT
git merge --ff-only --quiet develop
git push --atomic "$remote" main develop "refs/tags/$tag"
echo "ship: published $tag."
