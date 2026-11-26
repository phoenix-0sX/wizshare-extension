#!/usr/bin/env bash
# AMO reviewers rebuild the extension from the sources zip. This proves that rebuild matches
# what we ship. Run after `pnpm zip:firefox` (CI does).
set -euo pipefail
shopt -s nullglob
ext=(.output/*-firefox.zip)
src=(.output/*-sources.zip)
[ ${#ext[@]} -eq 1 ] && [ ${#src[@]} -eq 1 ] || { echo "Run 'pnpm zip:firefox' first" >&2; exit 1; }

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
mkdir "$work/shipped" "$work/src"
unzip -q "${ext[0]}" -d "$work/shipped"
unzip -q "${src[0]}" -d "$work/src"
(cd "$work/src" && pnpm install --frozen-lockfile >/dev/null && pnpm build:firefox >/dev/null)

if diff -r "$work/shipped" "$work/src/.output/firefox-mv3"; then
  echo "✓ sources zip reproduces the shipped Firefox extension exactly"
else
  echo "✗ rebuild from the sources zip differs from the shipped extension" >&2
  exit 1
fi
