#!/usr/bin/env bash
# Build the game and commit it to the gh-pages branch, which GitHub Pages serves.
# The owner's command: agents run it only when the owner asks.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -s public/CNAME ] || { echo "public/CNAME is missing: publishing would drop the custom domain" >&2; exit 1; }
git diff --quiet HEAD || { echo "commit your changes first" >&2; exit 1; }
node scripts/build.mjs
sha=$(git rev-parse --short HEAD)
site=$(mktemp -d)
trap 'git worktree remove --force "$site" 2>/dev/null || true' EXIT
if git ls-remote --exit-code --heads origin gh-pages >/dev/null; then
  git fetch -q origin gh-pages
  git worktree add -q -B gh-pages "$site" origin/gh-pages
else
  git worktree add -q --orphan -b gh-pages "$site"
fi
find "$site" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
cp -r dist/. "$site"/
touch "$site/.nojekyll"
git -C "$site" add -A
git -C "$site" commit -qm "Build of $sha" || { echo "nothing new to publish"; exit 0; }
git -C "$site" push -q origin gh-pages
echo "published $sha"
