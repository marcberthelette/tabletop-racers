#!/usr/bin/env bash
# Setup script for the project's cloud environment, so a fresh session can run `make check`
# at once. No credentials of any kind belong in that environment.
set -euo pipefail
cd "$(dirname "$0")/.."
make setup
