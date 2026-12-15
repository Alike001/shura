# Roadmap

Each item answers a problem we found in Gno.land's own code, issues or docs. Shipped items move to the README.

## Before judging (by Dec 18, 2026)
1. **Mainnet.** Shura v1 and the Wall on gnoland-1, same paths as testnet, linked at the top of the DoraHacks build.
2. ~~**Precedent.**~~ Shipped: every case shows earlier decisions under the same rule (`precedent` in `api/case/<id>`).
3. **Share a case.** Every case has a clean link and a one-line summary built for X and Discord, so a decision can be discussed where people already are.
4. **Demo video.** A 2-minute walk-through: the problem in Gno.land's own words, one report from post to appeal, three lines to plug it into an app.

## After the hackathon (monthly releases, for the retention checkpoints)
5. ~~**Vouched Open rooms.**~~ Shipped early: `SetVouches` (0 to 3, frozen when a room opens) and `Vouch`. Next: let a room accept vouches from another reputation realm, for the Manifesto's composable reputation.
6. **Curation rooms.** The same engine for lists, not posts: a room decides, in public cases, which realms belong on a directory or a trusted list. Gno.land's own curated lists are decided by a few people today.
7. **Notices for app frontends.** A small script any website can include to show "Hidden by the X room, see the case" next to an item, and to report with one click.
8. **boards2 for real.** Offer the boards2 adapter (`BoardPolicy`) to the boards2 owners, with the tests and the spike as evidence.
9. **Adoption.** Bring Shura to at least one other Gno project; the integration is three calls.

## Never
- Tokens, staking, betting or rewards for voting. Moderation never touches funds.
- Deleting content. Shura only changes what an app shows.
