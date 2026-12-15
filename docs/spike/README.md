# Spike: pluggable moderation policy for boards2 (2026-12-14)

Question: can a moderation policy declared in OUR realm be injected into boards2 via
`SetPermissions(boardID, boards.Permissions)`, hold a moderation action, and release it later
after community approval made by direct calls to our realm, across separate transactions?

Answer: **YES** (PASS on a real local gnoland node, gno master @ 9956370).

| Test | How | Result |
|---|---|---|
| `modpolicy/filetests/z_e1_filetest.gno` | single tx: deferred (store boards2 callback, run on 2nd approval) | pass |
| `modpolicy/filetests/z_e2_filetest.gno` | single tx: pre-approval then enforcement | pass |
| `spike_modpolicy.txtar` | **real node, separate txs**: setup → mod1 `FlagThread` (held, thread still visible) → mod2 `Approve` in our realm in a later block → boards2 emits `ThreadFlagged` (caller = mod1) and the thread is hidden | **PASS** (`spike_run.log`) |

Run (from a gno clone with these files copied under `examples/gno.land/r/spike/` and
`gno.land/pkg/integration/testdata/`; set TMPDIR/GOTMPDIR to a disk with space):
`go test ./gno.land/pkg/integration/ -run TestTestdata/spike_modpolicy -count=1 -v`
The txtar uses a copy of boards2 (`r/spike/boardscopy`, package renamed, realm owner = test1),
because the real boards2 owner is the GovDAO T1 multisig.

## Findings / constraints for the design
1. Closures from boards2 persist in our realm's state and execute correctly in a later tx (interrealm v2 OK).
   boards2's callback re-checks state on execution (e.g. "already hidden" panics), so stale actions fail safely.
2. Cost: holding one action stored ~3.9 KB in our realm (≈0.39 GNOT deposit) + ~3.75 KB in boards. Must slim the
   pending record (store only what's needed) before mainnet.
3. **Only the boards2 realm owner (GovDAO T1) can call `SetPermissions`**, even per board (it checks realm-level
   `PermissionPermissionsUpdate`). Adoption on the official boards2 therefore goes through GovDAO, which is what
   open PR #6147 `ProposeSetPermissions` exists for. For the hackathon, the mainnet demo needs our own community
   realm, with the boards2 integration proven on boards2 code (this spike) + gnodev/onyx.
4. Our policy realm can import only `p/gnoland/boards/v0` (the interface) and hardcode permission IDs, so any
   app implementing the same interface can use it (not only boards2).
5. println output is not shown for `maketx call`, so verify via events/Render.
