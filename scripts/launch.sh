#!/usr/bin/env bash
# One-shot launch of Shura v1: deploy, open the tavern room, fund demo accounts.
#   scripts/launch.sh onyx shura          (asks for your passphrase once)
set -euo pipefail
NET=${1:?onyx or main}; KEY=${2:?key name}
export GNOKEY=${GNOKEY:-$HOME/go/bin/gnokey} VERSION=${VERSION:-v1} PWSTDIN=1
ROOT=$(cd "$(dirname "$0")/.." && pwd)
case "$NET" in
  onyx) CHAIN=onyx-1; RPC=https://rpc.onyx.testnets.gno.land:443 ;;
  main) CHAIN=gnoland-1; RPC=https://rpc.gno.land:443 ;;
  local) CHAIN=dev; RPC=127.0.0.1:26657 ;;
esac
KH=${KEYHOME:+-home $KEYHOME}
ADDR=$($GNOKEY list $KH | grep -E "^[0-9]+\. $KEY " | grep -o 'g1[0-9a-z]\{38\}' | head -1)
CORE=gno.land/r/$ADDR/shura/$VERSION
pw() { printf '%s\n' "$PASS"; }
# Ask for the key's password (the one you chose at `gnokey add`, NOT the 12/24 seed words).
# It is checked by signing a dry run; nothing is sent.
for try in 1 2 3; do
  IFS= read -rsp "Password for key '$KEY' (NOT the seed words; typing is hidden): " PASS; echo
  OUT=$(pw | $GNOKEY maketx send -to "$ADDR" -send 1ugnot -gas-fee 1000000ugnot -gas-wanted 2000000 \
      -broadcast -simulate only -chainid "$CHAIN" -remote "$RPC" -insecure-password-stdin $KH "$KEY" 2>&1 || true)
  if ! grep -qi "invalid account password\|decryption failed\|wrong password" <<<"$OUT"; then
    echo "Password OK. Don't type anything else: the rest runs by itself."; break
  fi
  echo "That password did not unlock '$KEY' ($try/3)."
  if [ "$try" = 3 ]; then
    echo "Forgot it? Reset it with your seed words (same address, same funds):"
    echo "  $GNOKEY delete $KEY && $GNOKEY add $KEY --recover"
    exit 1
  fi
done

live() { $GNOKEY query vm/qpkgmeta_json -data "$1" -remote "$RPC" 2>/dev/null | grep -q '"status":"live"'; }
wait_live() {
  echo "waiting for $1 to be approved (GPAS)…"
  for _ in $(seq 1 120); do live "$1" && { echo "  live"; return 0; }; sleep 10; done
  echo "  still not live after 20 min; rerun later with: scripts/deploy.sh $NET $KEY wall" >&2; return 1
}
call() { local fn=$1; shift; local a=(); for x in "$@"; do a+=(-args "$x"); done
  pw | $GNOKEY maketx call -pkgpath "$CORE" -func "$fn" "${a[@]}" -gas-fee 2000000ugnot -gas-wanted 30000000 \
    -broadcast -chainid "$CHAIN" -remote "$RPC" -insecure-password-stdin $KH "$KEY" | grep -E "OK!|Data:" ; }

deploy() { local out; out=$(pw | "$ROOT/scripts/deploy.sh" "$NET" "$KEY" "$1" 2>&1 || true)
  grep -E "deploying|OK!|Data:|PKGPATH" <<<"$out" || true
  if grep -q "Error =--" <<<"$out"; then echo "Deploy of $1 failed (see Data: above). Nothing else was sent." >&2; exit 1; fi; }
live "$CORE" || deploy core
wait_live "$CORE"
live "$CORE/wall" || deploy wall
wait_live "$CORE/wall"

call NewRoom tavern "The public room behind the Wall. Anyone can join and vote." || true
call SetRules tavern "No scams, phishing or fake giveaways
Be kind: no insults or harassment
No buying or selling accounts
No spam or repeated ads" || true
call Graduate tavern open 2 || true

if [ "$NET" = onyx ] || [ "$NET" = local ]; then
  for to in g1c6wnme7rppuzajv6pelx6qydyfv9l45s76lcul g1x0nu6nfu0upya7uwvh2jjruyd9s2px8u88jr79 g1u4nyhlacyj6m5dggpm5s7g7jy8pu6e453c7jhs g1v6d58uxayr4t34nhz6eqptrkrpgsw2acg5czx6; do
    pw | $GNOKEY maketx send -to "$to" -send 12000000ugnot -gas-fee 1000000ugnot -gas-wanted 2000000 \
      -broadcast -chainid "$CHAIN" -remote "$RPC" -insecure-password-stdin $KH "$KEY" | grep -E "OK!|Data:"
  done
fi
echo "Launched: $CORE"
