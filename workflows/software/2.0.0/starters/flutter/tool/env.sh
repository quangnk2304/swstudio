# Source to put the project's Flutter on PATH (FVM link first, then the
# global FVM stable install). Sets ROOT; does not change directory.
ROOT="${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")/.." && pwd)}"
export ROOT
export PATH="$ROOT/.fvm/flutter_sdk/bin:$HOME/fvm/versions/stable/bin:$HOME/.pub-cache/bin:$PATH"
