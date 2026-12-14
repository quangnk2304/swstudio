#!/bin/bash
# Removes a feature module: Scripts/remove-feature.sh <Name> [--force]
# Refuses if anything outside the feature and its generated registration lines references it,
# or if its folders have uncommitted changes (unless --force). Never touches app data on devices.
set -euo pipefail
source "$(dirname "$0")/feature-common.sh"

name=$(normalize_feature_name "${1:-}") || exit 1
force=${2:-}
flag=$(lower_camel "$name")
target="Feature$name"
sources="$FEATURES_PKG/Sources/$target"
tests="$FEATURES_PKG/Tests/${target}Tests"

listed_features | grep -qx "$name" || die "$target is not listed in Packages/AppFeatures/Package.swift"

# Inbound references: any mention outside the feature's own folders and the generated marker blocks.
refs=$(grep -rnE "\\b($target|${name}Feature)\\b|(^|[^A-Za-z0-9_])\\.$flag\\b|FeatureFlag\\.$flag\\b" \
  "$ROOT/$APP_NAME" "$ROOT/Packages" "$ROOT/${APP_NAME}UITests" --include='*.swift' \
  | grep -v "^$sources/" | grep -v "^$tests/" | grep -v "^$UI_TESTS/${name}UITests.swift:" || true)
allowed=$( { block_lines "$CONTAINER" "// BEGIN GENERATED FEATURE IMPORTS" "// END GENERATED FEATURE IMPORTS"
             block_lines "$CONTAINER" "// BEGIN GENERATED FEATURES" "// END GENERATED FEATURES"
             block_lines "$FLAGS" "// BEGIN GENERATED FEATURES" "// END GENERATED FEATURES"; } )
inbound=""
while IFS= read -r hit; do
  [ -n "$hit" ] || continue
  text=${hit#*:*:}
  grep -qxF -- "$text" <<<"$allowed" || inbound+="$hit"$'\n'
done <<<"$refs"
[ -z "$inbound" ] || die "other code still references $target; remove these references first:"$'\n'"$inbound"

if [ "$force" != "--force" ] && git -C "$ROOT" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  dirty=$(git -C "$ROOT" status --porcelain -- "$sources" "$tests" "$UI_TESTS/${name}UITests.swift")
  [ -z "$dirty" ] || die "uncommitted changes in $target (commit them or pass --force):"$'\n'"$dirty"
fi

delete_in_block "$FEATURES_PKG/Package.swift" "\"$name\"," "// BEGIN GENERATED FEATURES" "// END GENERATED FEATURES"
delete_in_block "$FLAGS" "^[[:space:]]*case $flag\$" "// BEGIN GENERATED FEATURES" "// END GENERATED FEATURES"
delete_in_block "$CONTAINER" "^import $target\$" "// BEGIN GENERATED FEATURE IMPORTS" "// END GENERATED FEATURE IMPORTS"
delete_in_block "$CONTAINER" "${name}Feature[(]" "// BEGIN GENERATED FEATURES" "// END GENERATED FEATURES"
for config in "${CONFIGS[@]}"; do
  if plutil -extract "flags.$flag" raw "$config" >/dev/null 2>&1; then
    plutil -remove "flags.$flag" "$config" && pretty_json "$config"
  fi
done
count=$(plutil -extract testTargets raw "$TEST_PLAN")
for ((i = count - 1; i >= 0; i--)); do
  if [ "$(plutil -extract "testTargets.$i.target.name" raw "$TEST_PLAN")" = "${target}Tests" ]; then
    plutil -remove "testTargets.$i" "$TEST_PLAN"
  fi
done
pretty_json "$TEST_PLAN"
# Delete source folders last, after every registration edit succeeded.
rm -rf "$sources" "$tests" "$UI_TESTS/${name}UITests.swift"

"$ROOT/Scripts/validate.sh" modules
echo "Removed $target and flag '$flag'. Next: make build ENV=dev && make test ENV=dev"
