#!/bin/sh
# Xcode Run Script phase: copies Config/Resources/AppConfig/AppConfig-$APP_ENVIRONMENT.json
# into the app bundle as AppConfig.json. Inputs/outputs are declared in the build phase:
#   SCRIPT_INPUT_FILE_0  = this script
#   SCRIPT_INPUT_FILE_1  = $(SRCROOT)/Config/Resources/AppConfig/AppConfig-$(APP_ENVIRONMENT).json
#   SCRIPT_OUTPUT_FILE_0 = $(TARGET_BUILD_DIR)/$(UNLOCALIZED_RESOURCES_FOLDER_PATH)/AppConfig.json
set -eu

fail() { echo "error: copy-environment-resources: $*" >&2; exit 1; }

case "${APP_ENVIRONMENT:-}" in
  Dev|Staging|Production) ;;
  *) fail "APP_ENVIRONMENT must be Dev, Staging or Production (got '${APP_ENVIRONMENT:-}')" ;;
esac

src="${SCRIPT_INPUT_FILE_1:-}"
dst="${SCRIPT_OUTPUT_FILE_0:-}"
[ -n "$src" ] && [ -n "$dst" ] || fail "build phase inputs/outputs are not declared"
[ "$(basename "$src")" = "AppConfig-$APP_ENVIRONMENT.json" ] || fail "input $src does not match APP_ENVIRONMENT=$APP_ENVIRONMENT"
[ -f "$src" ] || fail "missing $src"

# Strict JSON parse (plutil alone accepts trailing commas, JSONDecoder does not).
osascript -l JavaScript -e 'function run(argv) { JSON.parse($.NSString.stringWithContentsOfFileEncodingError(argv[0], $.NSUTF8StringEncoding, null).js) }' "$src" >/dev/null 2>&1 \
  || fail "$src is not valid JSON"
file_env=$(plutil -extract environment raw -o - "$src" 2>/dev/null) || fail "$src has no \"environment\" field"
[ "$file_env" = "$APP_ENVIRONMENT" ] || fail "$src declares environment '$file_env', expected '$APP_ENVIRONMENT'"
api=$(plutil -extract apiBaseURL raw -o - "$src" 2>/dev/null) || fail "$src has no \"apiBaseURL\" field"
case "$api" in https://?*) ;; *) fail "$src apiBaseURL must be an https URL (got '$api')" ;; esac

mkdir -p "$(dirname "$dst")"
cp "$src" "$dst"
echo "Copied $(basename "$src") -> $dst"
