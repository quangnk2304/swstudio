#!/bin/bash
# Template-only: creates a new standalone project from this template. See --help.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
swift run --quiet --package-path "$root/Tools/ProjectGenerator" create-project --template "$root" "$@"
