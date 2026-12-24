#!/usr/bin/env bash
# The box's hourly job (spec 00-01): when the latest GitHub release is new, check out its tag,
# update the server, then publish the game. Run by the owner's cron, from a clone used only for
# this (docs/current/releasing.md). Silent when there is nothing to do.
set -euo pipefail

API=https://api.github.com/repos/marcberthelette/tabletop-racers/releases/latest

say() { echo "$(date -u +%FT%TZ) $*"; }
fail() {
  say "$*" >&2
  exit 1
}

# A function, so bash has read all of it before the checkout replaces this file.
main() {
  cd "$(dirname "$0")/.."
  local state body code tag sha last_tag="" last_sha=""
  state=$(git rev-parse --absolute-git-dir)
  exec 9>"$state/release.lock"
  flock -n 9 || exit 0
  exec >>"${RELEASE_LOG:-$HOME/tabletop-racers-release.log}" 2>&1

  body=$state/release.json
  code=$(curl -sS --max-time 30 -o "$body" -w '%{http_code}' "$API") ||
    fail "could not read the latest release"
  [ "$code" != 404 ] || exit 0 # no release yet
  [ "$code" = 200 ] || fail "could not read the latest release: HTTP $code"
  tag=$(node -p 'JSON.parse(require("fs").readFileSync(0)).tag_name' <"$body") ||
    fail "could not read the latest release"
  [[ $tag =~ ^v[0-9A-Za-z._-]+$ ]] || fail "not a release tag: $tag"

  [ ! -f "$state/release-deployed" ] || read -r last_tag last_sha <"$state/release-deployed"
  [ "$tag" != "$last_tag" ] || exit 0

  git fetch -q origin main "+refs/tags/$tag:refs/tags/$tag" || fail "could not fetch $tag"
  sha=$(git rev-parse "refs/tags/$tag^{commit}")
  git merge-base --is-ancestor "$sha" origin/main || fail "$tag is not on main: refused"
  [ -z "$last_sha" ] || git merge-base --is-ancestor "$last_sha" "$sha" ||
    fail "$tag is older than $last_tag, which is deployed: refused"
  git diff --quiet HEAD || fail "$tag not deployed: this clone has local changes"

  say "deploying $tag ($sha)"
  # No install scripts: this user can run Docker.
  git checkout -q --detach "$sha" &&
    npm ci --ignore-scripts &&
    make server &&
    bash scripts/publish.sh "$tag" ||
    fail "$tag failed: trying again at the next run"
  echo "$tag $sha" >"$state/release-deployed"
  say "released $tag"
}

main
exit
