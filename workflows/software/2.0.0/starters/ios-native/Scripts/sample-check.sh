#!/bin/bash
# Template-only (excluded from generated projects): `Scripts/sample-check.sh <generated project dir>`.
# Run by `make sample`. Checks no template leftovers, all environments build, unit + UI tests pass and the
# feature add/flag/remove round trip is exact. It commits inside the generated project, so never point it at real work.
set -euo pipefail
cd "${1:?usage: sample-check.sh <generated project dir>}"
APP_NAME=$(basename "$(ls -d ./*.xcodeproj)" .xcodeproj)
DERIVED_DATA="${DERIVED_DATA:-$PWD/build/DerivedData}"
make_args=(DERIVED_DATA="$DERIVED_DATA" ${DESTINATION:+DESTINATION="$DESTINATION"})
step() { echo; echo "==> $*"; }

step "no template leftovers"
if grep -rIil -e "starter""app" -e "com.ex""ample" --exclude-dir=build --exclude-dir=.git .; then
  echo "error: template token left in the files above" >&2; exit 1
fi
step "Claude settings and skills"
python3 -I -m json.tool .claude/settings.json >/dev/null
! grep -q 'test-generator\|make sample' .claude/settings.json || { echo "error: template-only rule in settings.json" >&2; exit 1; }
bash .claude/hooks/guard-bash.sh --self-test
for skill in verify new-feature remove-feature fix-bug; do [ -f ".claude/skills/$skill/SKILL.md" ] || { echo "error: missing skill $skill" >&2; exit 1; }; done
[ ! -e .claude/skills/new-project ] || { echo "error: template-only skill new-project was copied" >&2; exit 1; }
step "validate"
make validate "${make_args[@]}"
for env in dev staging production; do
  step "build $env"
  make build ENV=$env "${make_args[@]}"
done
step "unit tests"
make test ENV=dev "${make_args[@]}"
step "UI tests (iPhone + iPad)"
make test-ui ENV=dev "${make_args[@]}"

step "add feature"
git add -A && git commit -q -m "Before sample feature" --allow-empty
Scripts/create-feature.sh "Sample Check"
make build ENV=dev "${make_args[@]}"
make test ENV=dev "${make_args[@]}"
step "flag is on in Dev and off in Production bundles"
make build ENV=production "${make_args[@]}"
flag() { plutil -extract flags.sampleCheck raw "$DERIVED_DATA/Build/Products/Debug-$1-iphonesimulator/$APP_NAME.app/AppConfig.json"; }
[ "$(flag Dev)" = true ] && [ "$(flag Production)" = false ] || { echo "error: unexpected flag values" >&2; exit 1; }

step "remove feature"
git add -A && git commit -q -m "Add SampleCheck feature"
Scripts/remove-feature.sh SampleCheck
git diff --quiet HEAD~1 || { echo "error: removal did not restore the previous state:" >&2; git diff --stat HEAD~1 >&2; exit 1; }
make build ENV=dev "${make_args[@]}"
make test ENV=dev "${make_args[@]}"
echo; echo "Sample check passed."
