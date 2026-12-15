#!/usr/bin/env bash
# Run Shura on your own machine: a local Gno node with the realms loaded,
# five throwaway test keys, and the demo scene (rooms, posts, cases, votes).
#
#   scripts/local.sh            # then open the URLs it prints; Ctrl+C stops the node
#
# Needs gnodev and gnokey on your PATH (from a gno checkout: `make install` and
# `cd contribs/gnodev && make install`) and GNOROOT pointing at that checkout.
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)
GNOKEY=${GNOKEY:-gnokey}; GNODEV=${GNODEV:-gnodev}
KEYS=${KEYS:-$ROOT/.local-keys}
# gnodev's well-known PUBLIC test mnemonic. Local testing only: never send real funds to these keys.
MN="source bonus chronic canvas draft south burst lottery vacant surface solve popular case indicate oppose farm nothing bullet exhibit title speed wink action roast"

mkdir -p "$KEYS"
i=0
for k in test1 alice bob carol dave; do
  $GNOKEY list -home "$KEYS" 2>/dev/null | grep -q "^[0-9]*\. $k " || \
    printf '%s\n\n\n' "$MN" | $GNOKEY add "$k" -recover -index $i -home "$KEYS" -insecure-password-stdin -quiet >/dev/null 2>&1
  i=$((i+1))
done
ACCTS=()
for k in test1 alice bob carol dave; do
  a=$($GNOKEY list -home "$KEYS" | grep -E "^[0-9]+\. $k " | grep -o 'g1[0-9a-z]\{38\}')
  ACCTS+=(-add-account "$a=1000000000000ugnot")
done

# gnodev loads a realm's imports (avl, boards2, …) from the gno checkout's examples,
# so the realms go there too, as gno.land/r/dev/shura.
: "${GNOROOT:?set GNOROOT to your gno checkout, e.g. export GNOROOT=~/gno}"
DEST="$GNOROOT/examples/gno.land/r/dev/shura"
rm -rf "$DEST"; mkdir -p "$DEST"; cp -R "$ROOT/gno/shura/." "$DEST/"

echo "Starting the local node (log: $KEYS/gnodev.log)…"
(cd "$GNOROOT" && $GNODEV local -no-watch "${ACCTS[@]}" -paths gno.land/r/dev/shura,gno.land/r/dev/shura/wall) >"$KEYS/gnodev.log" 2>&1 &
NODE=$!
trap 'kill $NODE 2>/dev/null' EXIT
for _ in $(seq 1 90); do curl -s 127.0.0.1:26657/status >/dev/null 2>&1 && break; sleep 1; done
sleep 3

echo "Seeding the demo scene…"
GNOKEY=$GNOKEY HOME_KEYS="$KEYS" "$ROOT/scripts/seed-local.sh"

echo "Serving the web app…"
(cd "$ROOT/web" && python3 -m http.server 8080 >/dev/null 2>&1) &
WEBPID=$!
trap 'kill $NODE $WEBPID 2>/dev/null' EXIT
cat <<MSG

Ready.
  Web app (local chain): http://localhost:8080/?net=local
  gnoweb pages:          http://127.0.0.1:8888/r/dev/shura
  The Wall:              http://127.0.0.1:8888/r/dev/shura/wall
  Act as a test user:    $GNOKEY maketx call -pkgpath gno.land/r/dev/shura -func Vote \\
                           -args tavern -args 3 -args hide -args "my note" \\
                           -gas-fee 1000000ugnot -gas-wanted 30000000 -broadcast \\
                           -chainid dev -remote 127.0.0.1:26657 -home $KEYS dave
                         (keys: test1 alice bob carol dave; password: press Enter)
Press Ctrl+C to stop.
MSG
wait $NODE
