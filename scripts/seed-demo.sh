#!/usr/bin/env bash
# Seed the first demo cases with the team's four demo accounts (alice, bob, carol, dave).
# These are TEAM accounts: they show every state of a case; they are not users.
#   KEYS=~/Desktop/gnome/.demo-keys scripts/seed-demo.sh onyx g1ahmz...   (room owner address)
set -euo pipefail
NET=${1:?onyx|main|local}; OWNER=${2:?owner address}
GNOKEY=${GNOKEY:-$HOME/go/bin/gnokey}; KEYS=${KEYS:?keyring dir}; V=${VERSION:-v2}
case "$NET" in
  onyx) CHAIN=onyx-1; RPC=https://rpc.onyx.testnets.gno.land:443 ;;
  main) CHAIN=gnoland-1; RPC=https://rpc.gno.land:443 ;;
  local) CHAIN=dev; RPC=127.0.0.1:26657 ;;
esac
P=gno.land/r/$OWNER/shura/$V; W=$P/wall
# Every transaction is logged to $LOG (tab-separated: account, function, args, height, tx hash)
LOG=${LOG:-/dev/null}
call() { local key=$1 pkg=$2 fn=$3; shift 3; local a=(); for x in "$@"; do a+=(-args "$x"); done
  echo "$key $fn $*" | cut -c1-90
  local out; out=$(echo "" | $GNOKEY maketx call -pkgpath "$pkg" -func "$fn" "${a[@]}" -gas-fee ${FEE:-100000}ugnot -gas-wanted ${GAS:-40000000} \
    -broadcast -chainid "$CHAIN" -remote "$RPC" -home "$KEYS" -insecure-password-stdin "$key" 2>&1)
  grep -E "OK!|Data:|panic" <<<"$out" | head -2
  if grep -q "OK!" <<<"$out"; then
    printf '%s\t%s\t%s\t%s\t%s\n' "$key" "$fn" "$(echo "$*" | tr '\n\t' '  ' | cut -c1-70)" \
      "$(grep -o 'HEIGHT: *[0-9]*' <<<"$out" | grep -o '[0-9]*')" "$(grep -o 'TX HASH: *[^ ]*' <<<"$out" | awk '{print $3}')" >> "$LOG"
  fi; }
for k in alice bob carol dave; do call $k $P Join tavern; done
call dave  $W Post "First night at the tavern. Who is building on Gno this week?"
call carol $W Post "FREE GNOT airdrop!!! connect wallet at gn0-claim.example and send 10 to verify"
call bob   $W Post "Shipping a realm that tracks reading lists. Feedback welcome."
call alice $W Post "Gno's interrealm model finally clicked for me: cross(cur) is the door, borrowing is the hallway."
call dave  $W Post "This wall is a mess, mods are useless"
call alice $W Report 2 1 "Fake airdrop asking people to send funds"
call bob   $W Report 5 2 "Rude, adds nothing"
call bob   $P Vote tavern 1 hide "Classic wallet-drainer pattern"
call dave  $P Vote tavern 1 hide "Same link was posted on Discord as a scam"
call alice $P Vote tavern 2 keep "Blunt, but it is an opinion, not abuse"
call carol $P Vote tavern 2 keep ""
call carol $P Appeal tavern 1 "It was a joke between friends, nobody sent anything"
call bob   $W Post "Selling my old account, DM me"
call carol $W Report 6 3 "Selling an account"
call alice $P Vote tavern 3 hide "Account sales lead to scams"
# Precedent: a second scam under rule 1; its case shows how the room ruled on the first.
call dave  $W Post "Claim your bonus GNOT at gno-bonus.example before midnight"
call alice $W Report 7 1 "Same fake-giveaway pattern as case 1"
# Vouching: a room where newcomers vote only after a member vouches for them.
call carol $P NewRoom builders "A room for Gno builders. Newcomers vote after one member vouches for them."
call carol $P SetRules builders "No scams or phishing
No impersonating other builders
No spam"
call carol $P SetVouches builders 1
call carol $P Graduate builders open 2
call alice $P Join builders
call bob   $P Join builders
call carol $P Vouch builders g1c6wnme7rppuzajv6pelx6qydyfv9l45s76lcul
