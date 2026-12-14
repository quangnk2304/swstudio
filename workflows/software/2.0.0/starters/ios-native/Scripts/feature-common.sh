# Shared helpers for create-feature.sh and remove-feature.sh (sourced, not executed).
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_NAME=StarterApp
FEATURES_PKG="$ROOT/Packages/AppFeatures"
CONTAINER="$ROOT/$APP_NAME/AppContainer.swift"
FLAGS="$ROOT/Packages/AppCore/Sources/CoreConfig/FeatureFlag.swift"
TEST_PLAN="$ROOT/TestPlans/$APP_NAME.xctestplan"
UI_TESTS="$ROOT/${APP_NAME}UITests/Features"
CONFIGS=("$ROOT"/Config/Resources/AppConfig/AppConfig-*.json)

die() { echo "error: $*" >&2; exit 1; }

# Inserts $2 as a new line before the line that equals marker $3 (after trimming) in file $1.
insert_before_marker() {
  local file=$1 line=$2 marker=$3
  grep -qE "^[[:space:]]*$marker[[:space:]]*\$" "$file" || die "marker '$marker' not found in $file"
  awk -v line="$line" -v marker="$marker" '
    { trimmed = $0; gsub(/^[ \t]+|[ \t]+$/, "", trimmed) }
    trimmed == marker { print line }
    { print }
  ' "$file" > "$file.tmp" || { rm -f "$file.tmp"; die "could not edit $file"; }
  mv "$file.tmp" "$file"
}

# Deletes lines matching regex $2 that sit between BEGIN marker $3 and END marker $4 in file $1.
delete_in_block() {
  local file=$1 pattern=$2 begin=$3 end=$4
  awk -v pattern="$pattern" -v begin="$begin" -v end="$end" '
    { trimmed = $0; gsub(/^[ \t]+|[ \t]+$/, "", trimmed) }
    trimmed == begin { inside = 1; print; next }
    trimmed == end { inside = 0; print; next }
    inside && $0 ~ pattern { next }
    { print }
  ' "$file" > "$file.tmp" || { rm -f "$file.tmp"; die "could not edit $file"; }
  mv "$file.tmp" "$file"
}

# Lines between BEGIN marker $2 and END marker $3 in file $1.
block_lines() {
  awk -v begin="$2" -v end="$3" '
    { trimmed = $0; gsub(/^[ \t]+|[ \t]+$/, "", trimmed) }
    trimmed == begin { inside = 1; next }
    trimmed == end { inside = 0 }
    inside
  ' "$1"
}

listed_features() {
  block_lines "$FEATURES_PKG/Package.swift" "// BEGIN GENERATED FEATURES" "// END GENERATED FEATURES" | grep -oE '"[A-Za-z0-9]+"' | tr -d '"'
}

normalize_feature_name() {
  [ -n "${1:-}" ] || die "usage: $(basename "$0") <FeatureName>"
  "$ROOT/Scripts/normalize-name.sh" "$1"
}

lower_camel() { printf '%s%s' "$(printf '%s' "${1:0:1}" | tr '[:upper:]' '[:lower:]')" "${1:1}"; }

pretty_json() { plutil -convert json -r "$1"; }
