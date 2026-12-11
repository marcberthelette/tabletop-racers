#!/usr/bin/env bash
# Create the labels the workflow uses. Safe to run again.
set -euo pipefail
for label in feature:1D76DB bug:D73A4A ready:0E8A16 in-progress:FBCA04 blocked:000000 guarded:B60205; do
  name=${label%:*}
  gh api "repos/{owner}/{repo}/labels/$name" >/dev/null 2>&1 ||
    gh api "repos/{owner}/{repo}/labels" -f "name=$name" -f "color=${label#*:}" >/dev/null
  echo "label: $name"
done
