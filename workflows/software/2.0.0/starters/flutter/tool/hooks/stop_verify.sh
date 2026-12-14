#!/usr/bin/env bash
# Stop: refuse to finish while changed packages fail verify. Exit 2 sends
# the output back to Claude. On the retry (stop_hook_active) it reports
# but lets Claude stop, so an unfixable failure cannot loop forever.
input=$(cat)
source "$(dirname "${BASH_SOURCE[0]}")/../env.sh"
out=$("$ROOT/tool/verify_changed.sh" 2>&1)
[ $? -eq 0 ] && exit 0
echo "Verify failed for changed packages. Fix before finishing:" >&2
echo "$out" | tail -60 >&2
echo "$input" | grep -qE '"stop_hook_active"[[:space:]]*:[[:space:]]*true' && exit 0
exit 2
