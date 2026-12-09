#!/usr/bin/env bash
# Stop hook: before Claude finishes a turn with uncommitted TypeScript changes, run the type check and
# the tests related to the changed files. On failure Claude gets the output and keeps working.
# Cheap when nothing changed: exits right away.
set -uo pipefail
input="$(cat)"
# Do not loop: if Claude is already continuing because of this hook, let it stop.
case "$input" in *'"stop_hook_active":true'*|*'"stop_hook_active": true'*) exit 0 ;; esac

root="${CLAUDE_PROJECT_DIR:-$(pwd)}"
cd "$root" || exit 0
[ -d node_modules ] || exit 0

changed="$( { git diff --name-only HEAD 2>/dev/null; git ls-files --others --exclude-standard 2>/dev/null; } \
  | grep -E '\.(ts|tsx)$' | grep -v '^\.claude/' | sort -u | while read -r f; do [ -f "$f" ] && echo "$f"; done )"
[ -z "$changed" ] && exit 0

if ! out="$(npm run --silent typecheck 2>&1)"; then
  echo "Type check failed (npm run typecheck). Fix before finishing:" >&2
  printf '%s\n' "$out" | head -40 >&2
  exit 2
fi

# shellcheck disable=SC2086
if ! out="$(npx vitest related --run --passWithNoTests $changed 2>&1)"; then
  echo "Tests related to the changed files failed (npx vitest related). Fix before finishing:" >&2
  printf '%s\n' "$out" | tail -40 >&2
  exit 2
fi
exit 0
