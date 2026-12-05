#!/usr/bin/env bash
# Runs only under `claude plugin eval --scaffold`.
set -euo pipefail
# shellcheck source-path=SCRIPTDIR
source "$(dirname "${BASH_SOURCE[0]}")/../seed.sh"
