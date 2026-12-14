#!/usr/bin/env bash
# Fast verify for what changed since the last commit (staged, unstaged,
# untracked). Same checks as `melos run verify`, scoped:
# - a change in packages/ re-tests everything (every feature depends on it)
# - a change in a feature re-tests that feature and the app
# Prints nothing and exits 0 when nothing relevant changed.
set -uo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/env.sh"
cd "$ROOT" || exit 1

changed=$(git status --porcelain --untracked-files=all | awk '{print $NF}' | grep -E '\.(dart|yaml|arb|json)$' || true)
[ -z "$changed" ] && exit 0

touched=$(echo "$changed" | grep -oE '^(packages|features|apps)/[^/]+' | sort -u || true)
root=$(echo "$changed" | grep -qE '^(tool|test)/' && echo yes || true)

if echo "$touched" | grep -q '^packages/'; then
  tested=$(ls -d packages/* features/* apps/* 2>/dev/null)
elif echo "$touched" | grep -q '^features/'; then
  tested=$(printf '%s\n' $touched apps/app | sort -u)
else
  tested=$touched
fi

dirs=$(for d in $touched; do [ -e "$d" ] && echo "$d"; done)
[ -n "$root" ] && dirs="$dirs tool test"
[ -z "$(echo $dirs)" ] && exit 0
fail=0

dart format --set-exit-if-changed $dirs >/dev/null || { echo "dart format: files not formatted (run dart format $dirs)"; fail=1; }
dart analyze --fatal-infos $dirs || fail=1
dart run tool/check_architecture.dart || fail=1
for p in $tested; do
  [ -d "$p/test" ] || continue
  if grep -q 'sdk: flutter' "$p/pubspec.yaml"; then
    (cd "$p" && flutter test --coverage --reporter=failures-only) || fail=1
  else
    (cd "$p" && dart test --reporter=failures-only) || fail=1
  fi
done
echo "$tested" | grep -q '^features/' && { dart run tool/check_coverage.dart || fail=1; }
[ -n "$root" ] && { dart test test --reporter=failures-only || fail=1; }
exit $fail
