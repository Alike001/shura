# DoraHacks submission text (copy into the BUIDL form)

**Name:** Shura

**Tagline (one line):** No one decides alone: community moderation any Gno app can plug in.

**Deployment (put at the top of Details):**
- Testnet (Onyx): `gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura`, https://onyx.testnets.gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura
- Demo app: https://onyx.testnets.gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/wall
- Mainnet: added after the final GNOT batch
- Code: https://github.com/Alike001/shura

**Details:**

On Gno.land today, one person decides what disappears, and nobody can appeal. boards2 hides a thread on a single owner flag, and its README says there is no dispute process and hidden content cannot be restored. The founder's Manifesto calls moderation systems "the greatest need for more Gno code innovation" and asks for moderation primitives realms can import. Issue #3020 asks for a swappable moderation system that starts with the author as admin and moves to a DAO. It was never built.

Shura is that system. A report does not make content vanish. It opens a public case in a room. Members vote hide or keep, and the room sets how many matching votes decide. The author can reply, and can appeal once to members who did not vote the first time. Every report, vote and note is public, and every member has a report card that shows how many of their hide votes were overturned on appeal.

Rules enforced in code and covered by tests:
- Hidden is not deleted: apps show a notice that links to the case.
- No one decides alone, unless a room says publicly that it is Solo.
- Nobody judges their own content or a report they made.
- Appeals need the full quorum from fresh judges.
- Rooms only move forward: Solo, then Council, then Open.

Any realm integrates in three lines (Flag, IsHidden, Notice). The Wall is a live reference app. For boards2, Shura implements boards.Permissions: a flag opens a case and boards2's own hide action is held inside Shura until the room votes to hide. We proved this across separate transactions on a real node, and test it against the real boards2 code.

No app to install: Shura is its own gno.land pages, and voting and appealing are forms on those pages, signed with Adena. It works on any phone.

No tokens, no stakes: moderation never touches funds.

**Category / tags:** Infrastructure, Social, Governance, Developer tools
