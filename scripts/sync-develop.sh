#!/bin/sh
# Brings develop up to a commit on main and pushes develop together with any further refs, such
# as the release tag (docs/adr/0003). Local branches move only after the push succeeds, so a
# failed run leaves nothing to undo.
set -eu

fail() {
  echo "sync-develop: $*" >&2
  exit 1
}

remote=origin

[ $# -ge 1 ] || fail "usage: npm run sync-develop -- <commit on main>"
branch=$(git symbolic-ref --quiet --short HEAD || true)
[ "$branch" = "develop" ] || fail "run on develop (current: ${branch:-detached HEAD})."
[ -z "$(git status --porcelain)" ] || fail "the working tree has uncommitted changes."

git fetch --quiet "$remote"
main_commit=$(git rev-parse --verify --quiet "$1^{commit}") || fail "unknown commit: $1."
shift
git rev-list --first-parent "$remote/main" | grep -qx "$main_commit" ||
  fail "$main_commit is not on the first-parent line of $remote/main."

base=$(git rev-parse "$remote/develop")
if ! git merge-base --is-ancestor HEAD "$base"; then
  echo "sync-develop: local develop has commits that are not on $remote/develop:" >&2
  git log --oneline "$base..HEAD" >&2
  fail "push or move them yourself, then run again."
fi

if git merge-base --is-ancestor "$main_commit" "$base"; then
  new=$base
elif git merge-base --is-ancestor "$base" "$main_commit"; then
  new=$main_commit
else
  tree=$(git merge-tree --write-tree "$base" "$main_commit") ||
    fail "$main_commit does not merge cleanly into develop. Resolve it in a fix/xxx branch."
  new=$(git commit-tree "$tree" -p "$base" -p "$main_commit" -m "chore: merge main into develop")
fi

echo "sync-develop: develop $(git rev-parse --short "$base") -> $(git rev-parse --short "$new"), main at $(git rev-parse --short "$main_commit")."
# The remote rejects the whole push when develop or a tag moved there since the fetch.
git -c push.followTags=false push --atomic "$remote" "$new:refs/heads/develop" "$@"
git merge --ff-only --quiet "$new"
git fetch --quiet . "refs/remotes/$remote/main:refs/heads/main" ||
  echo "sync-develop: local main has commits that are not on $remote/main; left as is." >&2
echo "sync-develop: develop is at $(git log -1 --format='%h %s')."
