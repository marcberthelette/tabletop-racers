#!/usr/bin/env bash
# Harden the public GitHub repository: what the agent rules ask for, enforced by GitHub itself.
# The owner's command, run on their own machine with `gh` signed in as an admin. Safe to run again.
set -euo pipefail
repo='repos/{owner}/{repo}'

# Squash merges only, merged branches deleted; no wiki or projects, since the docs live in the repo.
gh api -X PATCH "$repo" -F allow_squash_merge=true -F allow_merge_commit=false \
  -F allow_rebase_merge=false -F delete_branch_on_merge=true -F has_wiki=false -F has_projects=false >/dev/null
echo "merging: squash only, merged branches deleted; wiki and projects off"

# A ruleset is created once, by name; to change one later, edit it in Settings → Rules.
ruleset() {
  if gh api "$repo/rulesets" --jq '.[].name' | grep -qxF "$1"; then
    cat >/dev/null
    echo "ruleset: $1"
  else
    gh api -X POST "$repo/rulesets" --input - >/dev/null
    echo "ruleset: $1 (created)"
  fi
}
# main: only through a pull request whose check and guard runs passed; never force-pushed or deleted.
# Nobody bypasses it, so a red check cannot be merged by the owner's token either.
ruleset main <<'JSON'
{"name": "main", "target": "branch", "enforcement": "active",
 "conditions": {"ref_name": {"include": ["~DEFAULT_BRANCH"], "exclude": []}},
 "rules": [
  {"type": "deletion"},
  {"type": "non_fast_forward"},
  {"type": "pull_request", "parameters": {"required_approving_review_count": 0,
    "dismiss_stale_reviews_on_push": false, "require_code_owner_review": false,
    "require_last_push_approval": false, "required_review_thread_resolution": false,
    "allowed_merge_methods": ["squash"]}},
  {"type": "required_status_checks", "parameters": {"strict_required_status_checks_policy": false,
    "required_status_checks": [{"context": "check"}, {"context": "guard"}]}}]}
JSON
# gh-pages is the live site: `make publish` adds to it, nothing deletes it.
ruleset gh-pages <<'JSON'
{"name": "gh-pages", "target": "branch", "enforcement": "active",
 "conditions": {"ref_name": {"include": ["refs/heads/gh-pages"], "exclude": []}},
 "rules": [{"type": "deletion"}, {"type": "non_fast_forward"}]}
JSON

# Workflows get read-only tokens unless they ask for more, and cannot approve pull requests.
gh api -X PUT "$repo/actions/permissions/workflow" \
  -f default_workflow_permissions=read -F can_approve_pull_request_reviews=false
echo "actions: read-only token by default"
# Workflows from anyone outside the repository wait for the owner's approval before running.
gh api -X PUT "$repo/actions/permissions/fork-pr-contributor-approval" \
  -f approval_policy=all_external_contributors
echo "actions: outside contributors' workflows wait for approval"

# Security: dependency alerts and fix pull requests, private reports, secret scanning, CodeQL.
gh api -X PUT "$repo/vulnerability-alerts"
gh api -X PUT "$repo/automated-security-fixes"
echo "dependabot: alerts and security fixes on"
gh api -X PUT "$repo/private-vulnerability-reporting"
echo "private vulnerability reporting: on"
gh api -X PATCH "$repo" --input - >/dev/null <<'JSON'
{"security_and_analysis": {"secret_scanning": {"status": "enabled"},
 "secret_scanning_push_protection": {"status": "enabled"},
 "secret_scanning_non_provider_patterns": {"status": "enabled"}}}
JSON
echo "secret scanning: on, with push protection and generic patterns"
gh api -X PATCH "$repo/code-scanning/default-setup" -f state=configured >/dev/null
echo "code scanning: CodeQL default setup"
