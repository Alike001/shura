#!/usr/bin/env bash
# Deploy Shura and the Wall under your address, then open the "tavern" room.
#
#   scripts/deploy.sh onyx  <key-name>     # testnet
#   scripts/deploy.sh main  <key-name>     # mainnet (needs real GNOT)
#   scripts/deploy.sh local <key-name>     # a local gnodev/gnoland node
#   VERSION=v1 deploys under .../shura/v1.
#   add "core" or "wall" as a third argument to deploy one part only
#   (the Wall imports Shura, so it may need Shura to be active first).
#
# Paths become gno.land/r/<your-address>/shura and .../shura/wall.
# New packages start inert until a package approver enables them; check with
#   gnokey query vm/qpkgmeta_json -remote <rpc> -data gno.land/r/<addr>/shura
set -euo pipefail

NET=${1:?network: onyx, main or local}
KEY=${2:?gnokey key name}
PART=${3:-all}
GNOKEY=${GNOKEY:-gnokey}
# Optional: KEYHOME=<dir> for another keyring, PWSTDIN=1 to read the passphrase from stdin.
KH=${KEYHOME:+-home $KEYHOME}
PW=${PWSTDIN:+-insecure-password-stdin}
ROOT=$(cd "$(dirname "$0")/.." && pwd)

case "$NET" in
  onyx)  CHAIN=onyx-1;     RPC=https://rpc.onyx.testnets.gno.land:443; WEB=https://onyx.testnets.gno.land ;;
  main)  CHAIN=gnoland-1;  RPC=https://rpc.gno.land:443;                WEB=https://gno.land ;;
  local) CHAIN=${CHAIN:-dev}; RPC=${RPC:-127.0.0.1:26657};             WEB=${WEB:-http://127.0.0.1:8888} ;;
  *) echo "unknown network $NET" >&2; exit 1 ;;
esac

ADDR=$($GNOKEY list $KH | grep -E "^[0-9]+\. $KEY " | grep -o 'g1[0-9a-z]\{38\}' | head -1)
[ -n "$ADDR" ] || { echo "no key named $KEY (create one with: gnokey add $KEY)" >&2; exit 1; }
VERSION=${VERSION-v2}   # set VERSION= (empty) for no version suffix
CORE=gno.land/r/$ADDR/shura${VERSION:+/$VERSION}
WALL=$CORE/wall
echo "deploying as $ADDR to $NET"

BUILD=$(mktemp -d)
trap 'rm -rf "$BUILD"' EXIT
mkdir -p "$BUILD/shura" "$BUILD/wall"
# Ship code only: tests are run locally and stay in the repo.
cp "$ROOT"/gno/shura/*.gno "$ROOT"/gno/shura/gnomod.toml "$BUILD/shura/"
cp "$ROOT"/gno/shura/wall/*.gno "$ROOT"/gno/shura/wall/gnomod.toml "$BUILD/wall/"
rm -f "$BUILD"/*/*_test.gno
sed -i "s#gno.land/r/dev/shura#$CORE#g" "$BUILD"/*/*.gno "$BUILD"/*/gnomod.toml

tx() { $GNOKEY maketx "$@" -gas-fee ${DEPLOY_FEE:-1000000ugnot} -broadcast -chainid "$CHAIN" -remote "$RPC" $KH $PW "$KEY"; }

if [ "$PART" != wall ]; then
  tx addpkg -pkgdir "$BUILD/shura" -pkgpath "$CORE" -gas-wanted 200000000 -max-deposit 30000000ugnot
fi
if [ "$PART" != core ]; then
  tx addpkg -pkgdir "$BUILD/wall" -pkgpath "$WALL" -gas-wanted 80000000 -max-deposit 10000000ugnot
fi

cat <<EOF

Deployed (packages may be inert until approved):
  $WEB/${CORE#gno.land}
  $WEB/${WALL#gno.land}

When both are active, open the demo room:
  $GNOKEY maketx call -pkgpath $CORE -func NewRoom -args tavern -args "The public demo room: anyone can join" \\
    -gas-fee 1000000ugnot -gas-wanted 20000000 -broadcast -chainid $CHAIN -remote $RPC $KEY
  $GNOKEY maketx call -pkgpath $CORE -func Graduate -args tavern -args open -args 2 \\
    -gas-fee 1000000ugnot -gas-wanted 20000000 -broadcast -chainid $CHAIN -remote $RPC $KEY
EOF
