#!/usr/bin/env bash
# SessionStart: in a fresh cloud container install dependencies so tests, types and the hooks work.
# Locally (node_modules already there) it does nothing.
set -uo pipefail
cd "${CLAUDE_PROJECT_DIR:-$(pwd)}" || exit 0
if [ ! -d node_modules ]; then
  npm ci --no-audit --no-fund --loglevel=error >/dev/null 2>&1 \
    && echo "Talon: npm ci done." \
    || echo "Talon: npm ci failed, run it by hand before tests."
fi
exit 0
