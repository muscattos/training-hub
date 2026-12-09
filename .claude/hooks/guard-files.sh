#!/usr/bin/env bash
# PreToolUse guard for Edit/Write: blocks changes that CLAUDE.md forbids.
#  - secrets: .env, .env.local, … (only .env.example may be edited)
#  - migrations that are already on main: they were (or will be) pasted into the Supabase SQL Editor,
#    so a change would never reach the database. Write a new migration instead.
# Exit 2 = block, stderr goes back to Claude as the reason.
set -euo pipefail
input="$(cat)"
file="$(printf '%s' "$input" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const j=JSON.parse(s);process.stdout.write((j.tool_input&&(j.tool_input.file_path||j.tool_input.notebook_path))||"")}catch{}})')"
[ -z "$file" ] && exit 0

root="${CLAUDE_PROJECT_DIR:-$(pwd)}"
# Windows (Git Bash) passes C:\... paths: normalise slashes so the checks below still match.
file="${file//\\//}"; root="${root//\\//}"
rel="${file#"$root"/}"
case "$rel" in */supabase/migrations/*) rel="supabase/migrations/${rel##*/supabase/migrations/}" ;; esac  # root prefix did not match (e.g. drive letter case)
base="$(basename "$rel")"

case "$base" in
  .env.example) ;;
  .env|.env.*)
    echo "Blocked: $rel holds secrets. Secrets live only in .env.local and Vercel env (CLAUDE.md, Bezpečnost). Edit .env.example with placeholder values instead." >&2
    exit 2 ;;
esac

case "$rel" in
  supabase/migrations/*.sql)
    if git -C "$root" cat-file -e "origin/main:$rel" 2>/dev/null || git -C "$root" cat-file -e "main:$rel" 2>/dev/null; then
      echo "Blocked: $rel is already on main (applied by hand in the SQL Editor). Never edit an applied migration; create a new one with the /migrace skill." >&2
      exit 2
    fi ;;
esac
exit 0
