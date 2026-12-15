# Shura: community moderation that plugs into any Gno app

Status: idea LOCKED 2026-12-15 (evidence: `research/gnolang-org/validation.md` §B–D; spike: `spike/README.md`).
Name: **Shura** (Arabic: decision by consultation), chosen by Ali 2026-12-15. Tagline: "No one decides alone."

## 1. The problem (cited, not assumed)

On Gno.land today, **one person decides what disappears**, and nobody can appeal.

| Evidence | Source |
|---|---|
| boards2 (the team's flagship social app): an owner hides content with **one flag**; hidden content **cannot be restored**; **no dispute process** ("future versions might implement… moderation disputes"). | `r/gnoland/boards2/v0/README.md` |
| Founder: moderation/reputation systems are "**the greatest need for more Gno code innovation**", wants "a composable library of … **moderation primitives** that realms can import", "no universal mandated system". | MANIFESTO (Open Innovation; Future Work) |
| moul (core): "a **swappable moderation system that may start with their authors as the admins and then switch to a DAO**", "adhere to a good interface". Never built, closed stale. | gnolang/gno #3020 |
| The founder spent weeks designing moderation (m-of-n sets, appeals, public log, "hidden ≠ deleted") — but locked inside his own prediction-market app, not reusable. | `jaekwon/kourt` MODERATION.md |
| UX judge @alexiscolin's area explicitly lists **content moderation** and boards v2. | gnolang/gno #5799 |
| Competitors: **0 of 691** hackathon builds do content moderation (re-checked 2026-12-15 via GitHub: still 0; nearest are escrow "disputes" and prediction-market juries). | `competitors.md`, GitHub sweep |

Every realm with user content (boards, profiles, galleries, comments) either has no moderation or reinvents a one-admin delete button.

## 2. What we build

**A moderation layer any Gno app can plug in.** A flag no longer makes content vanish at once. It opens a **public case**. A small council decides it together, every decision is on the record, and the author can **appeal to people who did not judge the first time**.

Three pieces:

1. **Core realm**: rooms (a moderation policy each), cases, votes, appeals, the public log, and moderator report cards.
2. **boards2 adapter**: a room acts as a `boards.Permissions`, so a board switches to community moderation with one `SetPermissions` call. Proven on a real node in the spike.
3. **Demo app, "the Wall"**: a tiny public post wall on mainnet, moderated by a room, so anyone (judges included) can post, report, vote and appeal in minutes.

Any other realm integrates in three lines: `Report(...)` to open a case, `IsHidden(room, id)` in its Render, and a link to the case.

## 3. Rules the product follows (from the founder's own moderation constitution, kourt)

- **Hidden, not deleted.** Moderation only controls what is shown. The app shows a tombstone that links to the case.
- **No single-person takedowns** (unless the room is explicitly in Solo mode): m-of-n.
- **Every act is attributed, reasoned and logged** (who, what, why, block height).
- **Appeal goes to a fresh panel.** Anyone who voted on the case is recused.
- **Graduation.** A room starts as Solo (author is admin), then hands over to a Council and later to Open membership in one call (#3020).
- Moderation never touches money. Halal: no stakes, bonds or bets.

## 4. Wow features

| # | Feature | Why it lands |
|---|---|---|
| 1 | **Flag becomes a case.** A flag gets a countdown hold plus m-of-n approval, never an instant vanish. | Fixes boards2's own stated gap |
| 2 | **Tombstone with a receipt.** "Hidden by the Tavern council: case #4, 2 of 3, appeal open" | Transparent, shareable |
| 3 | **Appeal to a fresh jury.** Original deciders are recused; the content is restored if the appeal wins. | Nobody else has it |
| 4 | **Grow-up switch.** Solo → Council → Open | moul's exact spec |
| 5 | **Moderator report card.** Each moderator's decisions and how many were overturned on appeal | Accountability of the powerful |
| 6 | **One-transaction boards2 plug-in** | Proven, technical depth |
| 7 | **Every case is a permalink** with a block-height timeline | Demo-able, linkable from anywhere |

## 5. Design: "dumb" by choice, so it runs on any device

- **No custom frontend to install or load.** The whole product is the realm's own `Render` pages on gnoweb (gno.land). These are plain server-rendered pages: any phone, any browser, slow networks, no JavaScript needed to read.
- **Actions are prefilled links.** Buttons such as "Approve", "Reject" and "Appeal" open gnoweb's action page with the arguments already filled. Sign with Adena (extension/mobile) or copy the ready-made `gnokey` command it shows.
- **UX rules:**
  - One sentence explains each page.
  - One primary action per screen.
  - Plain words: "hide", "keep", "appeal" (not "permission", "callback").
  - Status is always visible: Open, Held, Hidden, Kept, Appealed, Restored.
  - Every number links to its evidence.
  - Pages stay readable on a 360px screen: short lines, small tables, no wide code blocks.
- Optional later: a one-file static landing/explainer page (no build step) for the README and video.

## 6. Plan against the clock (now 2026-12-15 03:40 UTC)

| By | Milestone |
|---|---|
| Dec 15 ~15:00 UTC | Core realm + Wall built, tests green, local gnodev demo |
| Dec 15 ~18:00 UTC | Deployed on **onyx**, approval (inert → active) requested, GPAS checked. **Hard cutoff Dec 16 01:00 UTC** for free mainnet GNOT |
| Dec 16 | Appeals polish, boards2 adapter on onyx, report cards, README |
| Dec 17 | **Mainnet** deploy (GNOT batch arrives Dec 16 13:00 UTC), seed demo cases, record video, submit on DoraHacks |
| Dec 18 01:00 UTC | Submission closes |

## 7. Judging fit

- **Technical (40%)**: cross-realm interface injection; held callbacks across transactions; recusal and m-of-n logic; filetests plus a multi-transaction integration test.
- **User appeal (20%)**: anyone can try it on mainnet in two minutes from a phone.
- **Creativity (20%)**: first community moderation build in the hackathon; brings the founder's own moderation constitution to every app.
- **Docs and demo (20%)**: README with evidence, live case permalinks, video.
- **Retention prize**: every action (post, report, vote, appeal, join) is a direct call to our realms.
