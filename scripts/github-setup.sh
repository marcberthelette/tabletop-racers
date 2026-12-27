#!/usr/bin/env bash
# Set up the GitHub repository for the workflow: the labels, and for a public repository the
# policy the guard needs. Safe to run again.
set -euo pipefail
for label in feature:1D76DB bug:D73A4A tweak:C5DEF5 ready:0E8A16 in-progress:FBCA04 built:5319E7 blocked:000000 guarded:B60205; do
  name=${label%:*}
  gh api "repos/{owner}/{repo}/labels/$name" >/dev/null 2>&1 ||
    gh api "repos/{owner}/{repo}/labels" -f "name=$name" -f "color=${label#*:}" >/dev/null
  echo "label: $name"
done

# GitHub blocks pull_request_target in public repositories unless an Actions event policy allows
# it. The guard needs it, and is safe with it: it runs main's copy and reads the pull request as
# data, never running its code.
[ "$(gh api 'repos/{owner}/{repo}' --jq .visibility)" = public ] || { echo "policy: not needed (not public)"; exit 0; }
policy="Allow pull_request_target for the guard"
api=(-H "X-GitHub-Api-Version: 2026-03-10")
if gh api "${api[@]}" "repos/{owner}/{repo}/actions/policies" --jq '.policies[].name' | grep -qxF "$policy"; then
  echo "policy: $policy"
  exit 0
fi
gh api "${api[@]}" -X POST "repos/{owner}/{repo}/actions/policies" --input - >/dev/null <<JSON
{"name": "$policy", "enforcement": "active",
 "conditions": {"workflow_path": {"include": [".github/workflows/guard.yml"], "exclude": []}},
 "rules": [{"type": "restrict_action_events", "parameters": {"allowed_events": ["pull_request_target"]}}]}
JSON
echo "policy: $policy (created)"
