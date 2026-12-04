#!/usr/bin/env bash
set -euo pipefail

export PATH="/home/endy/.nvm/versions/node/v24.21.0/bin:/usr/local/bin:/usr/bin:/bin"
cd /home/endy/projects/reactive-omni/web
export SOLYN_EVIDENCE_DIR="$HOME/.local/state/solyn"

exec /usr/bin/flock -n /tmp/solyn-reconcile.lock \
  /home/endy/.nvm/versions/node/v24.21.0/bin/pnpm tsx scripts/reconcile.ts
