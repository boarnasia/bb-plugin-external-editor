#!/bin/sh
# Releases are tagged on develop so that main only ever fast-forwards to a tagged commit (docs/adr/0001).
set -eu

branch=$(git symbolic-ref --quiet --short HEAD || true)
if [ "$branch" != "develop" ] && [ "${RELEASE_ANY_BRANCH:-}" != "1" ]; then
  echo "release: run on develop (current: ${branch:-detached HEAD})." >&2
  echo "release: set RELEASE_ANY_BRANCH=1 to release from another branch." >&2
  exit 1
fi
