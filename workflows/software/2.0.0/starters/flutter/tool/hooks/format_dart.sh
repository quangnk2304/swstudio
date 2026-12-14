#!/usr/bin/env bash
# PostToolUse: format the Dart file Claude just wrote. Never blocks.
source "$(dirname "${BASH_SOURCE[0]}")/../env.sh"
file=$(sed -n 's/.*"file_path"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -1)
case "$file" in
  *.dart) [ -f "$file" ] && dart format "$file" >/dev/null 2>&1 ;;
esac
exit 0
