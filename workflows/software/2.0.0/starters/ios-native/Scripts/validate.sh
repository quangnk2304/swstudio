#!/bin/bash
# Project validation. Usage:
#   validate.sh project                 resolved build settings of all 6 configurations follow the identity rules
#   validate.sh env                     AppConfig-*.json files are valid; copy script rejects bad input
#   validate.sh bundle <App.app> <Env>  built app contains only its own environment resources
#   validate.sh modules                 module boundaries and feature wiring are consistent
#   validate.sh all                     project + env + modules
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP_NAME=StarterApp
PROJECT="$ROOT/$APP_NAME.xcodeproj"
ENVS=(Dev Staging Production)
# Always pass an explicit DerivedData path: it must not depend on the host's Xcode preferences.
DERIVED_DATA="${DERIVED_DATA:-$ROOT/build/DerivedData}"
failures=0

fail() { echo "FAIL: $*" >&2; failures=$((failures + 1)); }
pass() { echo "ok:   $*"; }
lower() { printf '%s' "$1" | tr '[:upper:]' '[:lower:]'; }
identity() { awk -v k="$1" '$1 == k && $2 == "=" { sub(/^[^=]*= ?/, ""); print; exit }' "$ROOT/Config/Identity.xcconfig"; }

expected_bundle_id() { # <base> <Env>
  if [ "$2" = Production ]; then echo "$1"; else echo "$1.$(lower "$2")"; fi
}
expected_display_name() { # <name> <Env>
  if [ "$2" = Production ]; then echo "$1"; else echo "$1$2"; fi
}

validate_project() {
  local env mode config settings get
  for env in "${ENVS[@]}"; do
    for mode in Debug Release; do
      config="$mode-$env"
      local before=$failures
      settings=$(xcodebuild -showBuildSettings -project "$PROJECT" -scheme "$APP_NAME-$env" -configuration "$config" \
        -derivedDataPath "$DERIVED_DATA" 2>/dev/null) \
        || { fail "$config: xcodebuild -showBuildSettings failed"; continue; }
      get() { awk -v k="$1" '$1 == k && $2 == "=" { sub(/^[^=]*= ?/, ""); print; exit }' <<<"$settings"; }
      local base name
      base=$(get APP_BUNDLE_ID_BASE); name=$(get APP_DISPLAY_NAME)
      [ -n "$base" ] || fail "$config: APP_BUNDLE_ID_BASE is empty"
      [[ "$name" =~ ^[A-Za-z][A-Za-z0-9]*$ ]] || fail "$config: APP_DISPLAY_NAME '$name' is not ASCII alphanumeric"
      check() { # <setting> <expected>
        local actual; actual=$(get "$1")
        [ "$actual" = "$2" ] || fail "$config: $1 = '$actual', expected '$2'"
      }
      check APP_ENVIRONMENT "$env"
      check PRODUCT_NAME "$APP_NAME"
      check PRODUCT_BUNDLE_IDENTIFIER "$(expected_bundle_id "$base" "$env")"
      check INFOPLIST_KEY_CFBundleDisplayName "$(expected_display_name "$name" "$env")"
      check ASSETCATALOG_COMPILER_APPICON_NAME "AppIcon-$env"
      check ENABLE_USER_SCRIPT_SANDBOXING YES
      check SWIFT_VERSION 6.0
      if [ "$failures" -eq "$before" ]; then pass "$config settings"; fi
    done
  done
}

validate_env() {
  local env file
  for env in "${ENVS[@]}"; do
    file="$ROOT/Config/Resources/AppConfig/AppConfig-$env.json"
    if out=$(run_copy "$env" "$file" 2>&1); then pass "AppConfig-$env.json"; else fail "AppConfig-$env.json: $out"; fi
  done
  # Negative self-checks: the copy script must reject wrong input.
  local tmp; tmp=$(mktemp -d); trap 'rm -rf "$tmp"' RETURN
  printf '{bad' > "$tmp/AppConfig-Dev.json"
  expect_reject "invalid JSON" Dev "$tmp/AppConfig-Dev.json"
  printf '{"environment":"Dev","apiBaseURL":"https://x.example.com",}' > "$tmp/AppConfig-Dev.json"
  expect_reject "trailing comma" Dev "$tmp/AppConfig-Dev.json"
  printf '{"environment":"Production","apiBaseURL":"https://x.example.com"}' > "$tmp/AppConfig-Dev.json"
  expect_reject "environment mismatch" Dev "$tmp/AppConfig-Dev.json"
  printf '{"environment":"Dev","apiBaseURL":"http://x.example.com"}' > "$tmp/AppConfig-Dev.json"
  expect_reject "non-https apiBaseURL" Dev "$tmp/AppConfig-Dev.json"
  expect_reject "missing file" Dev "$tmp/missing/AppConfig-Dev.json"
  expect_reject "file for another environment" Staging "$ROOT/Config/Resources/AppConfig/AppConfig-Dev.json"
  expect_reject "unknown environment" Qa "$ROOT/Config/Resources/AppConfig/AppConfig-Dev.json"
}

run_copy() { # <Env> <src>; copies into a scratch output
  local out; out=$(mktemp -d)
  APP_ENVIRONMENT="$1" SCRIPT_INPUT_FILE_1="$2" SCRIPT_OUTPUT_FILE_0="$out/AppConfig.json" \
    "$ROOT/Scripts/copy-environment-resources.sh" >/dev/null
  local rc=$?; rm -rf "$out"; return $rc
}

expect_reject() { # <label> <Env> <src>
  if run_copy "$2" "$3" >/dev/null 2>&1; then fail "copy script accepted $1"; else pass "copy script rejects $1"; fi
}

validate_bundle() { # <App.app> <Env>
  local app="${1:-}" env="${2:-}"
  [ -d "$app" ] || { fail "app bundle not found: $app"; return; }
  [[ " ${ENVS[*]} " == *" $env "* ]] || { fail "unknown environment '$env'"; return; }
  local before=$failures plist="$app/Info.plist" pval
  pval() { plutil -extract "$1" raw -o - "$plist" 2>/dev/null || true; }
  local bundle_id expected_id display expected_display
  bundle_id=$(pval CFBundleIdentifier); expected_id=$(expected_bundle_id "$(identity APP_BUNDLE_ID_BASE)" "$env")
  [ "$bundle_id" = "$expected_id" ] || fail "CFBundleIdentifier = '$bundle_id', expected '$expected_id'"
  display=$(pval CFBundleDisplayName); expected_display=$(expected_display_name "$(identity APP_DISPLAY_NAME)" "$env")
  [ "$display" = "$expected_display" ] || fail "CFBundleDisplayName = '$display', expected '$expected_display'"
  [ "$(pval APP_ENVIRONMENT)" = "$env" ] || fail "Info.plist APP_ENVIRONMENT = '$(pval APP_ENVIRONMENT)', expected '$env'"
  [ "$(pval CFBundleIcons.CFBundlePrimaryIcon.CFBundleIconName)" = "AppIcon-$env" ] || fail "Info.plist CFBundleIconName = '$(pval CFBundleIcons.CFBundlePrimaryIcon.CFBundleIconName)', expected 'AppIcon-$env'"

  local configs; configs=$(find "$app" -iname 'AppConfig*.json' | sed "s|^$app/||")
  [ "$configs" = "AppConfig.json" ] || fail "expected exactly AppConfig.json in bundle, found: $(echo $configs)"
  local bundled="$app/AppConfig.json" src="$ROOT/Config/Resources/AppConfig/AppConfig-$env.json"
  if [ -f "$bundled" ]; then
    cmp -s "$bundled" "$src" || fail "bundled AppConfig.json differs from AppConfig-$env.json (stale?)"
    [ "$(plutil -extract environment raw -o - "$bundled")" = "$env" ] || fail "bundled AppConfig.json is not $env"
  fi
  [ -z "$(find "$app" -name 'GoogleService-Info*.plist')" ] || fail "Firebase plist found in bundle (Firebase is not part of v1)"
  [ -f "$app/PrivacyInfo.xcprivacy" ] || fail "PrivacyInfo.xcprivacy missing from bundle"
  [ -z "$(find "$app" -name '*.xcconfig' -o -name '*.xctestplan' -o -name '*.sh' -o -name '*.md')" ] \
    || fail "project files leaked into bundle: $(find "$app" -name '*.xcconfig' -o -name '*.xctestplan' -o -name '*.sh' -o -name '*.md' | sed "s|^$app/||")"
  if [ "$failures" -eq "$before" ]; then pass "$env bundle $(basename "$app") ($bundle_id, $display)"; fi
}

# Features listed in the generated block of Packages/AppFeatures/Package.swift.
listed_features() {
  awk '/BEGIN GENERATED FEATURES/{f=1; next} /END GENERATED FEATURES/{f=0} f' "$ROOT/Packages/AppFeatures/Package.swift" \
    | grep -oE '"[A-Za-z0-9]+"' | tr -d '"'
}

validate_modules() {
  local before=$failures hits name
  # Features never import other features.
  hits=$(grep -rnE '^(@testable )?import Feature' "$ROOT/Packages/AppFeatures/Sources" || true)
  [ -z "$hits" ] || fail "feature imports another feature:"$'\n'"$hits"
  # Core never imports features.
  hits=$(grep -rnE '^(@testable )?import (Feature|AppFeatures)' "$ROOT/Packages/AppCore/Sources" || true)
  [ -z "$hits" ] || fail "AppCore imports a feature:"$'\n'"$hits"
  # Alamofire stays inside CoreNetworking.
  hits=$(grep -rnE '^import Alamofire' "$ROOT/$APP_NAME" "$ROOT/Packages" --include='*.swift' | grep -v '/Packages/AppCore/Sources/CoreNetworking/' || true)
  [ -z "$hits" ] || fail "Alamofire imported outside CoreNetworking:"$'\n'"$hits"
  # CoreConfig and CoreUI do not depend on networking.
  hits=$(grep -rnE '^import CoreNetworking' "$ROOT/Packages/AppCore/Sources/CoreConfig" "$ROOT/Packages/AppCore/Sources/CoreUI" || true)
  [ -z "$hits" ] || fail "CoreConfig/CoreUI import CoreNetworking:"$'\n'"$hits"

  # Every listed feature has sources, tests, resources and a test plan entry; nothing unlisted is left behind.
  local plan="$ROOT/TestPlans/$APP_NAME.xctestplan" listed
  listed=$(listed_features)
  for name in $listed; do
    [ -d "$ROOT/Packages/AppFeatures/Sources/Feature$name" ] || fail "Feature$name: missing Sources/Feature$name"
    [ -d "$ROOT/Packages/AppFeatures/Sources/Feature$name/Resources" ] || fail "Feature$name: missing Resources/"
    [ -d "$ROOT/Packages/AppFeatures/Tests/Feature${name}Tests" ] || fail "Feature$name: missing Tests/Feature${name}Tests"
    grep -q "\"Feature${name}Tests\"" "$plan" || fail "Feature$name: Feature${name}Tests missing from $(basename "$plan")"
  done
  local dir
  for dir in "$ROOT"/Packages/AppFeatures/Sources/Feature* "$ROOT"/Packages/AppFeatures/Tests/Feature*Tests; do
    [ -d "$dir" ] || continue
    name=$(basename "$dir"); name=${name#Feature}; name=${name%Tests}
    grep -qx "$name" <<<"$listed" || fail "$(basename "$dir") exists but Feature$name is not listed in Package.swift"
  done
  # Test plan entries point at existing targets.
  for name in $(grep -oE '"Feature[A-Za-z0-9]+Tests"' "$plan" | tr -d '"'); do
    name=${name#Feature}; name=${name%Tests}
    grep -qx "$name" <<<"$listed" || fail "test plan references Feature${name}Tests, which is not a listed feature"
  done
  if [ "$failures" -eq "$before" ]; then pass "module boundaries and feature wiring ($(echo $listed))"; fi
}

case "${1:-}" in
  project) validate_project ;;
  env) validate_env ;;
  bundle) validate_bundle "${2:-}" "${3:-}" ;;
  modules) validate_modules ;;
  all) validate_project; validate_env; validate_modules ;;
  *) echo "usage: $0 project|env|modules|bundle <App.app> <Env>|all" >&2; exit 2 ;;
esac

if [ "$failures" -gt 0 ]; then echo "$failures check(s) failed" >&2; exit 1; fi
