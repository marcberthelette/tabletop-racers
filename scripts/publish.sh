#!/usr/bin/env bash
# Build the game and commit it to the gh-pages branch, which GitHub Pages serves.
# The owner's command: agents run it only when the owner asks. `publish.sh <tag>` publishes a release.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -s public/CNAME ] || { echo "public/CNAME is missing: publishing would drop the custom domain" >&2; exit 1; }
git diff --quiet HEAD || { echo "commit your changes first" >&2; exit 1; }
# Only merged code goes live. By hand: main, level with origin/main. With a tag (scripts/release.sh):
# the clone at that tag, its commit on main. Nothing untracked in what is built, either way.
tag=${1:-}
if [ -z "$tag" ]; then
  [ "$(git rev-parse --abbrev-ref HEAD)" = main ] || { echo "publish from main: git checkout main && git pull" >&2; exit 1; }
fi
git fetch -q origin main || { echo "could not reach origin to check main" >&2; exit 1; }
if [ -z "$tag" ]; then
  [ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] || { echo "main is not level with origin/main: git pull, or merge your pull request first" >&2; exit 1; }
else
  [ "$(git rev-parse HEAD)" = "$(git rev-parse -q --verify "refs/tags/$tag^{commit}")" ] || { echo "this clone is not at $tag" >&2; exit 1; }
  git merge-base --is-ancestor HEAD origin/main || { echo "$tag is not on main" >&2; exit 1; }
fi
[ -z "$(git ls-files --others --exclude-standard src public)" ] || { echo "untracked files in src/ or public/ would be published" >&2; exit 1; }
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
git -C "$site" diff --cached --quiet && { echo "nothing new to publish"; exit 0; }
git -C "$site" commit -qm "Build of $sha"
git -C "$site" push -q origin gh-pages
echo "published $sha"
