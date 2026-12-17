#!/usr/bin/env python3
"""Turn a seed log (TSV) into docs/EVIDENCE.md with a GnoScan link per transaction."""
import base64, sys
log, chain, core = sys.argv[1], sys.argv[2], sys.argv[3]
dest = sys.argv[4] if len(sys.argv) > 4 else "docs/EVIDENCE.md"
rows = [l.rstrip("\n").split("\t") for l in open(log) if l.strip()]
def hexhash(h):
    try: return base64.b64decode(h).hex()
    except Exception: return h
names = {"g1c6wnme7rppuzajv6pelx6qydyfv9l45s76lcul": "alice"}
out = [f"# On-chain evidence ({chain})", "",
       f"Every transaction below was sent to `{core}` (and its Wall app) by our team: four demo accounts run from a script, and `ali (Adena)`, the builder testing by hand in the web app. They are not users. Click a hash to see it on GnoScan.", "",
       "| # | Account | Call | Arguments | Block | Transaction |", "|---|---|---|---|---|---|"]
for i, (acct, fn, args, height, h) in enumerate(rows, 1):
    x = hexhash(h)
    args = args.replace("|", "\\|")
    out.append(f"| {i} | {acct} | `{fn}` | {args} | {height} | [`{x[:12]}…`](https://gnoscan.io/transactions/details?txhash={x}&chainId={chain}) |")
open(dest, "w").write("\n".join(out) + "\n")
print(len(rows), "transactions")
