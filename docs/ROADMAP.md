# Roadmap

Each item answers a problem we found in Gno.land's own code, issues or docs. Shipped items move to the README.

## Shipped before judging (by Dec 18, 2026)
1. ~~**Mainnet.**~~ Shura v2 and the Wall are live on gnoland-1, the same version as the testnet.
2. ~~**Precedent.**~~ Every case shows earlier decisions under the same rule (`precedent` in `api/case/<id>`).
3. ~~**Share a case.**~~ Every case has Post on X and Copy link buttons. Anyone can open the link without a wallet.
4. ~~**Demo video.**~~ [Two minutes](https://youtu.be/XZRktTbuE3g), with a real deciding vote on mainnet.

## After the hackathon (monthly releases, for the retention checkpoints)
5. ~~**Vouched Open rooms.**~~ Shipped early: `SetVouches` (0 to 3, frozen when a room opens) and `Vouch`. Next: let a room accept vouches from another reputation realm, for the Manifesto's composable reputation.
6. **Curation rooms.** The same engine for lists, not posts: a room decides, in public cases, which realms belong on a directory or a trusted list. Gno.land's own curated lists are decided by a few people today.
7. **Notices for app frontends.** A small script any website can include to show "Hidden by the X room, see the case" next to an item, and to report with one click.
8. **boards2 for real.** Offer the boards2 adapter (`BoardPolicy`) to the boards2 owners, with the tests and the spike as evidence.
9. **Adoption.** Bring Shura to at least one other Gno project; the integration is three calls.

## Never
- Tokens, staking, betting or rewards for voting. Moderation never touches funds.
- Deleting content. Shura only changes what an app shows.
