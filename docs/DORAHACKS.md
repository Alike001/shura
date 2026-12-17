# DoraHacks submission text

**Name:** Shura

**Brief description:** No one decides alone: community moderation any Gno.land app can plug in. Reports open public cases, rooms vote, authors can appeal to fresh judges.

**Details (paste everything below this line):**

---

Mainnet deployment link: https://gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v2

Mainnet realm or package path: gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v2

**Try it in 60 seconds, no wallet:** https://shura-xi.vercel.app/#/try

- Web app (live on mainnet): https://shura-xi.vercel.app
- Demo video: https://youtu.be/WS7jH8enPMU
- The Wall, an app that uses Shura: https://gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v2/wall
- Docs, 12 pages: https://shura-xi.vercel.app/#/docs
- Every mainnet demo transaction, with GnoScan links: https://github.com/Alike001/shura/blob/main/docs/EVIDENCE-MAINNET.md
- Code: https://github.com/Alike001/shura
- Testnet, same version: https://onyx.testnets.gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v2

## The problem

On most apps, one person can make your post disappear, and you can't appeal. Gno.land has the same gap, in its own words:

- boards2, the official forum: "By default the threshold is of a single flag". Hidden content can't be shown again yet, and there is no dispute process.
- The Manifesto, on proof-of-human, reputation and moderation systems: "This is where I see the greatest need for more Gno code innovation for Gno.land."
- Issue #3020 asked for a moderation system any realm could use. It was closed as stale in 2025, unbuilt.

## How it works

1. **Report.** A report opens a public case that cites one of the room's written rules. The post stays visible.
2. **Decide.** Members vote hide or keep, with public notes. The room sets how many matching votes decide.
3. **Appeal.** The author can appeal once, to members who didn't judge the first time.

Hidden is never deleted: the app shows a notice that links to the case.

## Key features

- **Recusal in code:** nobody judges their own post or a report they made, and first-round judges sit out the appeal.
- **Precedent:** each case shows how the room ruled before under the same rule.
- **Vouched rooms:** a room can require members to vouch for newcomers before they vote, which makes voting with many addresses harder.
- **Rooms only move forward:** Solo, then Council, then Open. An owner can't take power back.
- **Public records:** every vote, every member's overturned decisions, and a live transparency report per room.
- **Share any case** on X or by link. Anyone can open it without a wallet.
- **Plugs into any realm with three calls:** Flag, IsHidden, Notice. The Wall is a working example.
- **boards2 adapter:** holds boards2's own hide action until the room votes. Tested against the real boards2 code; using it on the official forum is up to its owners.

## Tech stack

- Two Gno realms on mainnet and testnet, using interrealm calls. 17 filetests on the Gno VM.
- A JSON API rendered by the realm, so there is no server.
- A static web app that reads the chain over RPC and signs with Adena.

## Honest notes

- The first cases come from our team's four demo accounts, to show every state of a case. They are not users and we don't count them.
- No tokens, no stakes, no betting.
