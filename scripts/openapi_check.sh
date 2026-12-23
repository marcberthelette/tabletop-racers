#!/usr/bin/env bash
# Lint the API contract and fail on a breaking change against main.
# A break the owner wants stays red: the pull request is guarded, and the owner merges it.
set -euo pipefail
cd "$(dirname "$0")/.."
spec=${OPENAPI_FILE:-api/openapi.json}
.tools/bin/vacuum lint --no-banner --fail-severity error "$spec"

base=${OPENAPI_BASE:-origin/main}
if ! git rev-parse --verify -q "$base^{commit}" >/dev/null; then
  if [ -n "${CI:-}" ]; then echo "no $base to compare with: check out with fetch-depth 0" >&2; exit 1; fi
  echo "no $base yet: nothing to compare the contract with"
  exit 0
fi
git cat-file -e "$base:$spec" 2>/dev/null || exit 0
old=$(mktemp --suffix=.json 2>/dev/null || mktemp)
trap 'rm -f "$old"' EXIT
git show "$base:$spec" > "$old"
.tools/bin/oasdiff breaking --fail-on ERR "$old" "$spec"
