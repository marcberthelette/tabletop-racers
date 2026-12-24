#!/usr/bin/env bash
# Exit 0 when every file changed since BASE is documentation, skills or rules (docs/, .claude/,
# *.md) or a repository setup script that `make check` never runs (github-setup.sh, cloud-setup.sh):
# CI then runs only `make quick-check`. Anything else, or no usable BASE, exits 1: the
# full check. Usage: docs_only.sh BASE
set -euo pipefail
base=${1:-}
if [[ -z $base || $base =~ ^0+$ ]] || ! git cat-file -e "$base^{commit}" 2>/dev/null; then
  echo "full check: no base to compare with"; exit 1
fi
files=$(git diff --name-only "$base"...HEAD)
[[ -n $files ]] || { echo "full check: nothing changed"; exit 1; }
while IFS= read -r f; do
  case $f in
    docs/* | .claude/* | *.md | scripts/github-setup.sh | scripts/cloud-setup.sh) ;;
    *) echo "full check: $f"; exit 1 ;;
  esac
done <<<"$files"
echo "quick check: only docs, skills, rules and setup scripts changed"
