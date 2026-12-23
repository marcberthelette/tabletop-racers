#!/usr/bin/env bash
# Wait for the `check` and `guard` runs of a commit, then say how they ended.
#   wait-checks.sh SHA [MINUTES]     (default 20)
# Run it ONCE, in the background, and read its single line of output when it exits. Do not poll it
# or repeat the GitHub calls yourself: every wake-up of a session re-reads the whole conversation.
# Exit 0: both green. 1: one finished and is not green. 2: still unfinished after MINUTES.
set -uo pipefail
sha=${1:?usage: wait-checks.sh SHA [MINUTES]}
deadline=$((SECONDS + ${2:-20} * 60))
while :; do
  runs=$(gh api "repos/{owner}/{repo}/commits/$sha/check-runs?per_page=100" \
           --jq '.check_runs[] | [.name, .status, .conclusion // ""] | @tsv' 2>/dev/null
         gh api "repos/{owner}/{repo}/actions/runs?head_sha=$sha&per_page=100" \
           --jq '.workflow_runs[] | [.name, .status, .conclusion // ""] | @tsv' 2>/dev/null)
  state=""
  for name in check guard; do
    # The first run of that name that a newer one did not cancel: check-runs, then workflow runs.
    # Only cancelled ones: that is the answer. Missing is not finished.
    line=$(awk -F'\t' -v n="$name" '$1 != n { next }
      $3 != "cancelled" { best = $2 ":" $3; exit }
      { last = $2 ":" $3 }
      END { print (best ? best : last) }' <<<"$runs")
    state+="$name=${line:-missing} "
  done
  if [[ $state == *check=completed:* && $state == *guard=completed:* ]]; then
    echo "$state"
    [[ $state == *check=completed:success* && $state == *guard=completed:success* ]] && exit 0
    exit 1
  fi
  if ((SECONDS >= deadline)); then echo "still waiting: $state"; exit 2; fi
  sleep 30
done
