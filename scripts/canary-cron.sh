#!/usr/bin/env bash
set -euo pipefail

export PATH="/home/endy/.nvm/versions/node/v24.21.0/bin:/usr/local/bin:/usr/bin:/bin"
export SOLYN_EVIDENCE_DIR="$HOME/.local/state/solyn"
mkdir -p "$SOLYN_EVIDENCE_DIR"
cd /home/endy/projects/reactive-omni/web

exec /usr/bin/flock -n /tmp/solyn-canary.lock \
  /home/endy/.nvm/versions/node/v24.21.0/bin/pnpm tsx scripts/canary.ts
