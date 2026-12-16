# DoraHacks submission text (copy into the BUIDL form)

**Name:** Shura

**Tagline (one line):** No one decides alone: community moderation any Gno app can plug in.

**Deployment (put at the top of Details):**
- Testnet (Onyx): `gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v2`, https://onyx.testnets.gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v2
- Demo app: https://onyx.testnets.gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v2/wall
- Mainnet deployment link: https://gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v2
- Mainnet realm or package path: gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v2
- **Web app: https://shura-xi.vercel.app/** (try a practice case with no wallet: https://shura-xi.vercel.app/#/try)
- On-chain evidence, every demo transaction with a GnoScan link: https://github.com/Alike001/shura/blob/main/docs/EVIDENCE.md
- Code: https://github.com/Alike001/shura
- Demo video: https://youtu.be/WS7jH8enPMU

**Details:**

On Gno.land today, one person decides what disappears, and nobody can appeal. boards2 hides a thread on a single owner flag, and its README says there is no dispute process and hidden content cannot be restored. The founder's Manifesto calls moderation systems "the greatest need for more Gno code innovation" and asks for moderation primitives realms can import. Issue #3020 asks for a swappable moderation system that starts with the author as admin and moves to a DAO. It was closed as stale in 2025, unbuilt.

Shura is that system. A report does not make content vanish. It opens a public case in a room. Members vote hide or keep, and the room sets how many matching votes decide. The author can reply, and can appeal once to members who did not vote the first time. Every report, vote and note is public, and every member has a report card that shows how many of their hide votes were overturned on appeal.

Rules enforced in code and covered by tests:
- Hidden is not deleted: apps show a notice that links to the case.
- No one decides alone, unless a room says publicly that it is Solo.
- Nobody judges their own content or a report they made.
- Appeals need the full quorum from fresh judges.
- Rooms only move forward: Solo, then Council, then Open.

Any realm integrates in three lines (Flag, IsHidden, Notice). The Wall is a live reference app. For boards2, Shura implements boards.Permissions: a flag opens a case and boards2's own hide action is held inside Shura until the room votes to hide. We proved this across separate transactions on a real node, and test it against the real boards2 code.

Every room publishes written rules (reports cite one; rules freeze once a room is Open) and a live transparency report: cases, hidden, kept, appeals won, average time to decide.

The web app is one static page with no install and no server: it reads the chain through the realm's JSON API and signs with Adena. Cases look like case files with a stamp, votes fill council seats, and every step is on a docket. gno.land's own pages work too, as a fallback on any device.

Every case shows precedent: how the room ruled before under the same rule. Open rooms can require vouches from members before newcomers vote, so one person cannot vote with many addresses.

No tokens, no stakes: moderation never touches funds.

**Category / tags:** Infrastructure, Social, Governance, Developer tools
