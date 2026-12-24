#!/usr/bin/env bash
# Is this machine ready for the hourly release job (docs/current/releasing.md)? The owner runs it
# as the server user, from any clone: `bash scripts/release-check.sh [release clone]`.
# It only reads: nothing is deployed, pushed or changed. Secrets are never printed.
set -uo pipefail

clone=${1:-$HOME/tabletop-racers-release}
repo=marcberthelette/tabletop-racers
failed=0

# check "what must hold" command...
check() {
  local what=$1
  shift
  if "$@" >/dev/null 2>&1; then
    echo "  ok    $what"
  else
    echo "  FAIL  $what"
    failed=1
  fi
}

not_lab() { [ "$(id -un)" != lab ]; }
in_docker_group() { [[ " $(id -nG) " == *" docker "* ]]; }
node_24() { [[ $(node -v) =~ ^v([0-9]+) ]] && [ "${BASH_REMATCH[1]}" -ge 24 ]; }
mode_is() { [ "$(stat -c %a "$2")" = "$1" ]; }
env_has() { grep -q "^$1=." "$clone/.env"; }
in_clone() { git -C "$clone" "$@"; }
ssh_remote() { [[ $(in_clone remote get-url origin) == git@github.com:"$repo"* ]]; }
identity() { in_clone config user.name && in_clone config user.email; }
clean() { in_clone diff --quiet HEAD; }
# A read-only key is refused even by a dry run. No branch is made.
can_push() { GIT_TERMINAL_PROMPT=0 GIT_SSH_COMMAND="$(in_clone config core.sshCommand || echo ssh) -o BatchMode=yes" in_clone push --dry-run -q origin HEAD:refs/heads/release-setup-check; }
cron_table=$(crontab -l 2>/dev/null | grep -v '^[[:space:]]*#')
cron_line() { grep -q 'scripts/release\.sh' <<<"$cron_table"; }
# Cron has its own short PATH: the one set in the crontab, else the system's.
cron_finds() {
  local path
  path=$(sed -n 's/^PATH=//p' <<<"$cron_table" | tail -1)
  env -i PATH="${path:-/usr/bin:/bin}" "$(command -v bash)" -c "command -v $1"
}
github() { curl -fsS --max-time 30 "https://api.github.com/repos/$repo$1"; }
tag_rule() { github /rulesets | tr -d ' \n' | grep -Eq '"target":"tag"[^}]*"enforcement":"active"'; }

echo "User and tools"
check "not run as lab (use the server user)" not_lab
check "this user is in the docker group" in_docker_group
check "Docker Compose answers" docker compose version
check "Docker is running" docker info
check "Node 24 or newer" node_24
for tool in git make curl flock; do
  check "$tool is installed" command -v "$tool"
done

echo "Release clone: $clone"
if [ ! -d "$clone/.git" ]; then
  echo "  FAIL  the release clone is missing: see docs/current/releasing.md, step 3"
  failed=1
else
  check "the release job is in it (merged to main, then cloned)" test -f "$clone/scripts/release.sh"
  check "no local changes" clean
  check "origin uses SSH, for the deploy key" ssh_remote
  check "git user.name and user.email are set" identity
  check "the deploy key can push" can_push
  check ".env is there" test -f "$clone/.env"
  check ".env has mode 600" mode_is 600 "$clone/.env"
  for name in SERVER_UID SERVER_GID TUNNEL_TOKEN; do
    check ".env sets $name" env_has "$name"
  done
  data=$(sed -n 's/^TABLETOP_RACERS_DATA=//p' "$clone/.env" 2>/dev/null | tail -1)
  data=${data:-$HOME/tabletop-racers-data}
  check "the data folder $data exists" test -d "$data"
  check "the data folder has mode 700" mode_is 700 "$data"
fi

echo "Cron"
check "a cron line runs scripts/release.sh" cron_line
for tool in node npm git make docker curl flock; do
  check "cron's PATH finds $tool" cron_finds "$tool"
done

echo "GitHub"
check "api.github.com answers" github ""
check "an active tag rule exists (check yourself that only you bypass it)" tag_rule

if [ "$failed" = 0 ]; then
  echo "Ready. Publish a release, then run: cd $clone && bash scripts/release.sh"
else
  echo "Not ready: fix the FAIL lines above (docs/current/releasing.md)."
fi
exit "$failed"
