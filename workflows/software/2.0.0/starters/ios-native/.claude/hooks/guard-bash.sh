#!/bin/bash
# PreToolUse hook for Bash: blocks commands that permission prefix rules cannot reliably catch.
# Exit 2 blocks the call and shows the message to Claude. Self-test: .claude/hooks/guard-bash.sh --self-test
set -uo pipefail

check() { # <command>; prints a reason and returns 1 when the command must be blocked
  local c=$1
  # Recursive rm of /, ~ or $HOME in any flag order or quoting.
  if grep -Eq '(^|[;&|(`[:space:]])(/bin/|/usr/bin/)?rm[[:space:]]+([^;&|]*[[:space:]])?-[a-zA-Z]*[rR][a-zA-Z]*[[:space:]]+([^;&|]*[[:space:]])?("?(/|/\*|~|~/|~/\*|\$HOME|\$\{HOME\}|\$HOME/\*)"?)([[:space:];&|]|$)' <<<"$c"; then
    echo "recursive rm of / or the home directory"; return 1
  fi
  # Force push in any position: --force, --force-with-lease, -f, or a +refspec.
  if grep -Eq '(^|[;&|[:space:]])git([[:space:]]+-C[[:space:]]+[^[:space:]]+)?[[:space:]]+push([[:space:]]|$)' <<<"$c" \
     && grep -Eq '[[:space:]](--force(-with-lease)?(=[^[:space:]]*)?|-f|-[a-zA-Z]*f[a-zA-Z]*|\+[^[:space:]]+)([[:space:]]|$)' <<<"${c#*push}"; then
    echo "force push"; return 1
  fi
  # git diff/log/show --output=<file> writes files despite being "read-only" commands.
  if grep -Eq '(^|[;&|[:space:]])git([[:space:]]+-C[[:space:]]+[^[:space:]]+)?[[:space:]]+(diff|log|show)([[:space:]].*)?[[:space:]]--output' <<<"$c"; then
    echo "git --output writes files"; return 1
  fi
  return 0
}

if [ "${1:-}" = "--self-test" ]; then
  fails=0
  for c in 'rm -rf /' 'rm -fr /' 'rm -rf /*' '/bin/rm -rf ~' 'rm -rf ~/' 'rm -r -f "$HOME"' 'cd x && rm -Rf ${HOME}' \
           'git push --force' 'git push origin main --force' 'git push -f origin' 'git -C . push -f' 'git push origin +main' \
           'git push --force-with-lease' 'git diff --output=/tmp/x' 'git log -p --output=README.md'; do
    check "$c" >/dev/null && { echo "NOT BLOCKED: $c"; fails=$((fails + 1)); }
  done
  for c in 'rm -rf build' 'rm -rf build/DerivedData' 'rm -rf ~/Library/Developer/Xcode/DerivedData/x' 'rm file' \
           'git push' 'git push origin main' 'git push origin feature-f' 'git diff' 'git log --oneline' \
           'git show HEAD -- file' 'make build ENV=dev' 'echo rm -rf /'; do
    reason=$(check "$c") || { [ "$c" = 'echo rm -rf /' ] || { echo "WRONGLY BLOCKED: $c ($reason)"; fails=$((fails + 1)); }; }
  done
  [ "$fails" -eq 0 ] && echo "guard-bash self-test passed" || { echo "$fails self-test failure(s)"; exit 1; }
  exit 0
fi

command=$(plutil -extract tool_input.command raw -o - - 2>/dev/null) || exit 0
if ! reason=$(check "$command"); then
  echo "Blocked by .claude/hooks/guard-bash.sh: $reason. Ask the user to run it themselves if it is really needed." >&2
  exit 2
fi
exit 0
