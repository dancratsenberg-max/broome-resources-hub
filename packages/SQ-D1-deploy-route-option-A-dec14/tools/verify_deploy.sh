#!/usr/bin/env bash
# verify_deploy.sh <county> - acceptance for a Pages deploy (read-only; no AI calls, no writes)
set -euo pipefail
C="$1"; P="$C-resources-hub"
case "$C" in broome) H="https://resourcehubs.org"; T="Broome Resources Hub";; tioga) H="https://tioga.resourcehubs.org"; T="Tioga Resources Hub";; jefferson) H="https://jefferson.resourcehubs.org"; T="Jefferson Resources Hub";; *) exit 2;; esac
fail(){ echo "FAIL: $*"; exit 1; }
if [ -z "${SKIP_CF:-}" ]; then
D=$(curl -fsS -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" "https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/pages/projects/$P")
echo "$D" | python3 -c 'import sys,json; d=json.load(sys.stdin)["result"]["latest_deployment"]; print("deployment", d["id"], "uses_functions", d.get("uses_functions"), d["latest_stage"]["status"]); assert d.get("uses_functions") is True, "uses_functions not true"; assert d["latest_stage"]["status"]=="success"' || fail "deployment record"
fi
sleep ${WAIT:-20}
G=$(curl -fsS "$H/api/ask?verify=$(date +%s)") ; echo "GET /api/ask -> $G"; echo "$G" | grep -q '"on":' || fail "/api/ask GET did not answer from Functions"
POST=$(curl -fsS -X POST -H 'content-type: application/json' -H "origin: $H" --data '{"q":""}' "$H/api/ask") ; echo "POST /api/ask (empty) -> $POST"
echo "$POST" | grep -Eq '"ids":\[\]|"on":false' || fail "/api/ask POST not functional"
HT=$(curl -fsS "$H/?verify=$(date +%s)"); echo "$HT" | grep -q "<title>$T</title>" || fail "homepage title"
N=$(curl -fsS "$H/data/$C/listings.json?verify=$(date +%s)" | python3 -c 'import sys,json; print(len(json.load(sys.stdin)))'); echo "homepage title OK; listings count $N"
[ -f "site/$C/data/$C/listings.json" ] && { E=$(python3 -c "import json;print(len(json.load(open('site/$C/data/$C/listings.json'))))"); [ "$N" = "$E" ] || fail "listings count $N != tree $E"; }
grep -q 'brh-quick-exit\|quick-exit' <<<"$HT" || fail "Quick Exit missing on homepage"
echo "ACCEPTANCE PASSED for $C"
