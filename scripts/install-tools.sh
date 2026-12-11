#!/usr/bin/env bash
# Download the pinned check tools into .tools/bin and verify their checksums. No root needed.
set -euo pipefail
cd "$(dirname "$0")/.."
bin="$PWD/.tools/bin"
mkdir -p "$bin"

case "$(uname -s)-$(uname -m)" in
  Linux-x86_64)
    gitleaks=(linux_x64 551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb)
    oasdiff=(linux_amd64 bbea2c3c731e5f68fca65d459a239cc8cd55b2e9a0b67322c001c0c2d1ffb4c5)
    vacuum=(linux_x86_64 dda7f381ad4429b0a788b888e646989554246c0116e93b7cf577b1ed1e8864c5) ;;
  Linux-aarch64)
    gitleaks=(linux_arm64 e4a487ee7ccd7d3a7f7ec08657610aa3606637dab924210b3aee62570fb4b080)
    oasdiff=(linux_arm64 486ec62e9bbd2c8e4f4223c873f5bac8348440bfb25e8c0b3cb8046e25745817)
    vacuum=(linux_arm64 28994fff7f72ddb9bc3db693ac02bd02bd10673d2d4bb5a1e11bf1a0a3c62feb) ;;
  Darwin-arm64)
    gitleaks=(darwin_arm64 b40ab0ae55c505963e365f271a8d3846efbc170aa17f2607f13df610a9aeb6a5)
    oasdiff=(darwin_all fa712c8034ed9acef1c38c14210369e1e5713ba7d9baadc2a94bf95a99973455)
    vacuum=(darwin_arm64 f98de69865bcf87fa0f04635ed1e086e0a7f15e81a3d5117a2343a3cb592c262) ;;
  Darwin-x86_64)
    gitleaks=(darwin_x64 dfe101a4db2255fc85120ac7f3d25e4342c3c20cf749f2c20a18081af1952709)
    oasdiff=(darwin_all fa712c8034ed9acef1c38c14210369e1e5713ba7d9baadc2a94bf95a99973455)
    vacuum=(darwin_x86_64 0bba67c8d4a213dbfd57c0355c3fe79eb0bf5eee059b781e9e515adc0c375851) ;;
  *) echo "unsupported platform: $(uname -s)-$(uname -m)" >&2; exit 1 ;;
esac

fetch() { # name version repo platform sha256
  [ -x "$bin/$1" ] && [ "$(cat "$bin/.$1" 2>/dev/null)" = "$2" ] && return
  local tmp; tmp=$(mktemp -d)
  curl -fsSL -o "$tmp/a.tgz" "https://github.com/$3/releases/download/v$2/$1_$2_$4.tar.gz"
  echo "$5  $tmp/a.tgz" | { command -v sha256sum >/dev/null && sha256sum -c - || shasum -a 256 -c -; } >/dev/null
  tar -xzf "$tmp/a.tgz" -C "$tmp" "$1"
  install -m 755 "$tmp/$1" "$bin/$1"
  echo "$2" > "$bin/.$1"
  rm -rf "$tmp"
}

# With names (`install-tools.sh gitleaks`) only those; without, all of them.
wanted=" ${*:-gitleaks oasdiff vacuum} "
[[ $wanted == *" gitleaks "* ]] && fetch gitleaks 8.30.1 gitleaks/gitleaks "${gitleaks[@]}"
[[ $wanted == *" oasdiff "* ]] && fetch oasdiff 1.43.0 oasdiff/oasdiff "${oasdiff[@]}"
[[ $wanted == *" vacuum "* ]] && fetch vacuum 0.43.0 daveshanley/vacuum "${vacuum[@]}"
exit 0
