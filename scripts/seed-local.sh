#!/usr/bin/env bash
# Seed a local gnodev node with a demo scene (keys: test1 alice bob carol dave).
set -euo pipefail
HOME_KEYS=${HOME_KEYS:?keyring dir}; GNOKEY=${GNOKEY:-gnokey}; P=${P:-gno.land/r/dev/shura}
call() { local key=$1 pkg=$2 fn=$3; shift 3; local args=(); for a in "$@"; do args+=(-args "$a"); done
  echo "" | $GNOKEY maketx call -pkgpath "$pkg" -func "$fn" "${args[@]}" -gas-fee 1000000ugnot -gas-wanted 30000000 \
    -broadcast -chainid dev -remote 127.0.0.1:26657 -home "$HOME_KEYS" -insecure-password-stdin "$key" | grep -E "OK!|ERROR|panic" ; }
call test1 $P NewRoom tavern "The public room behind the Wall. Anyone can join."
call test1 $P SetRules tavern "No scams, phishing or fake giveaways
Be kind: no insults or harassment
No buying or selling accounts
No spam or repeated ads"
call test1 $P Graduate tavern open 2
for k in alice bob carol dave; do call $k $P Join tavern; done
W=$P/wall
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
call test1 $P Join tavern || true
call carol $P Appeal tavern 1 "It was a joke between friends, nobody sent anything"
call bob   $W Post "Selling my old account, DM me"
call carol $W Report 6 3 "Selling an account"
call alice $P Vote tavern 3 hide "Account sales lead to scams"
