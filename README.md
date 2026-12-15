# Shura

**No one decides alone.** Community moderation that any Gno app can plug in.

*Shura* is Arabic for "decision by consultation".

| | Link |
|---|---|
| **Web app** (any phone, signs with Adena) | **https://shura-xi.vercel.app/** |
| Live on Onyx testnet | [`gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v1`](https://onyx.testnets.gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v1) |
| Demo app (the Wall) | [`.../shura/v1/wall`](https://onyx.testnets.gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v1/wall) |
| Mainnet | coming with the final GNOT batch |

## Evidence: check every claim yourself

| Claim | Where to check |
|---|---|
| It is deployed and passed GPAS on testnet | [`gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v1`](https://onyx.testnets.gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v1) · `gnokey query vm/qpkgmeta_json -data gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v1 -remote https://rpc.onyx.testnets.gno.land:443` returns `"status":"live"` |
| A real app uses it | [The Wall](https://onyx.testnets.gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v1/wall): every report calls `shura.Flag`, every hidden post shows `shura.Notice` |
| A case under review, waiting for votes | [Case #3](https://onyx.testnets.gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v1:case/3) |
| A post hidden by 2 votes, then appealed by its author | [Case #1](https://onyx.testnets.gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v1:case/1): the appeal waits for 2 members who did not vote the first time |
| A report the room rejected | [Case #2](https://onyx.testnets.gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v1:case/2) |
| Rooms publish rules and a live transparency report | [The tavern room](https://onyx.testnets.gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v1:room/tavern) |
| Apps can read everything as JSON | [`api/overview`](https://onyx.testnets.gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v1:api/overview), [`api/room/tavern`](https://onyx.testnets.gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v1:api/room/tavern), [`api/case/1`](https://onyx.testnets.gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v1:api/case/1) |
| It works with boards2's real code | `gno/shura/filetests/z10_boards2_filetest.gno` runs the real boards2 realm: a flag opens a case, 1 vote does nothing, 2 votes hide the thread |
| It holds up across separate transactions | [`docs/spike/`](docs/spike/): a boards2 flag held by Shura across blocks on a live node |
| The fairness rules are enforced, not promised | 17 filetests, below: authors and reporters can't vote, nobody votes twice, appeals go to fresh judges and need the full quorum, rooms never move back, Open rooms freeze their rules, newcomers without vouches cannot vote, precedent counts only earlier cases under the same rule |

**Who made the first cases.** The posts and cases on the testnet Wall were made by our team's four demo accounts, to show every state a case can be in. They are not users and we will not count them as users:
`g1c6wnme7rppuzajv6pelx6qydyfv9l45s76lcul` (alice), `g1x0nu6nfu0upya7uwvh2jjruyd9s2px8u88jr79` (bob), `g1u4nyhlacyj6m5dggpm5s7g7jy8pu6e453c7jhs` (carol), `g1v6d58uxayr4t34nhz6eqptrkrpgsw2acg5czx6` (dave). The script is [`scripts/seed-demo.sh`](scripts/seed-demo.sh).

![Landing page](docs/screens/web-home.png)

## The problem

On Gno.land today, one person decides what disappears, and nobody can appeal.

- **boards2**, Gno.land's official forum. Its [README](https://github.com/gnolang/gno/blob/master/examples/gno.land/r/gnoland/boards2/v0/README.md#flagging): *"By default the threshold is of a single flag"*; *"Right now is not possible to show the content of a thread or comment that has been hidden because of moderation, but future Boards2 versions might implement a way to handle moderation disputes"*. Board admins can raise the threshold, but nothing can be restored and there is no dispute process.
- **The founder's [Manifesto](https://github.com/gnolang/gno/blob/master/docs/MANIFESTO.md)**, in its section on proof-of-human, reputation and moderation: *"This is where I see the greatest need for more Gno code innovation for Gno.land"*. It asks for moderation primitives that realms can import and combine, with no single mandated system.
- **[gnolang/gno#3020](https://github.com/gnolang/gno/issues/3020)** (moul): *"most Gno contracts can easily incorporate a swappable moderation system that may start with their authors as the admins and then switch to a DAO."* It was closed automatically as stale in August 2025, unbuilt.
- **[gnolang/gno#5799](https://github.com/gnolang/gno/issues/5799)** (Project Areas, Leaders & Hot Topics, open) lists content moderation in the UX area.

Every realm with user content either has no moderation or reinvents a one-admin delete button.

## What Shura does

A report does not make content vanish. It opens a **public case**:

1. **Report.** Anyone reports a post and gives a reason. The post stays visible.
2. **Decide.** Members of a room vote *hide* or *keep*. The room sets how many matching votes decide (2 to 9).
3. **Appeal.** The author can appeal once. Members who voted the first time cannot judge the appeal, and an appeal needs the full vote count from fresh judges.

Rules enforced in code, each covered by a test:

| Rule | Why |
|---|---|
| Hidden is not deleted. Apps show a notice that links to the case. | Moderation controls what is shown, never what exists. |
| No one decides alone, unless a room says publicly that it is Solo. | m-of-n decisions. |
| Nobody judges their own content or a report they made. | Recusal. |
| Appeals go to members who did not vote the first time, and need the full quorum. | A real second look. |
| Rooms move forward only: Solo, then Council, then Open. | An owner cannot take power back (#3020). |
| Every report cites the room's written rules; rules freeze once a room is Open. | Principled decisions. |
| Every case shows **precedent**: how the room ruled before under the same rule. | Consistency anyone can check. |
| Open rooms can require **vouches** from members before a newcomer votes (set before opening, then frozen). | One person can't vote with many addresses. |
| Every report, vote, note and decision is public, with its block height. | Accountability. |
| Each member has a public report card, including hide votes later overturned on appeal. | The moderators are watched too. |

No tokens, no stakes, no money: moderation never touches funds.

## Plug it into your app

Your app keeps its content. Shura keeps the cases.

```go
import "gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura"

// 1. Let people report. Shura records your realm's path, so reports cannot be faked for another app.
func Report(cur realm, id string, reason string) {
	p := mustGet(id)
	shura.Flag(cross(cur), "tavern", id, p.Author, p.Text, "/r/you/app:"+id, cur.Previous().Address(), reason)
}

// 2. Respect the decision in Render.
if shura.IsHidden("tavern", myPath, id) {
	out += shura.Notice("tavern", myPath, id) // "Hidden by tavern after a vote: case #4. The author can appeal."
}
```

The Wall ([`gno/shura/wall`](gno/shura/wall/wall.gno)) is the reference integration.

### boards2

boards2 lets each board use any `boards.Permissions`. `shura.BoardPolicy` returns one in which a flag opens a Shura case and **holds boards2's own hide action until the room votes to hide**. The held action is a boards2 closure stored in Shura's state and run in a later transaction. We proved this on a real local node before building (see [`docs/spike`](docs/spike)) and test it against the real boards2 code in [`z10_boards2_filetest.gno`](gno/shura/filetests/z10_boards2_filetest.gno).

A transaction cannot carry an interface value, so a board owner installs it from a `gnokey maketx run` script:

```go
func main(cur realm) {
	p := shura.BoardPolicy(cross(cur), "tavern", boardOwner)
	boards2.SetPermissions(cross(cur), boardID, p)
}
```

## Use it from any device

**The web app** ([shura-xi.vercel.app](https://shura-xi.vercel.app/)) is one static page: no install, no build step, no server. It reads the chain directly through the public RPC and the realm's JSON API, and signs with Adena. Every case is a case file with a stamp (red *hidden*, green *kept*, amber *under review*), the votes fill **council seats**, and every step is on a **docket**.

![The web app](docs/screens/web-home.png)

**gno.land itself** is the fallback: the realm renders its own pages, and voting, appealing, replying and posting are forms on those pages. Without Adena, the web app opens gno.land's form for the same action.

| gnoweb page | Path |
|---|---|
| Home: cases waiting for a vote, rooms, start a room | `/r/.../shura` |
| Room: rules, live transparency report, cases, members and report cards, history, join | `/r/.../shura:room/tavern` |
| Case: what was reported, votes with notes, appeal, timeline | `/r/.../shura:case/1` |
| Integration guide | `/r/.../shura:guide` |

## Design sources

Shura follows the moderation constitution Jae Kwon wrote for his own app, [`kourt`](https://github.com/jaekwon/kourt) (`MODERATION.md`): moderation is render-layer only, every act is attributed and logged, m-of-n moderator sets, and appeals. That design is locked inside one app. Shura makes it reusable by every app.

## Layout

```
gno/shura/          core realm: rooms, cases, votes, appeals, read API, boards2 adapter, pages
gno/shura/wall/     demo app and reference integration
web/                the web app (static: index.html, style.css, app.js)
scripts/launch.sh   one-shot launch: deploy, open the tavern room with its rules
gno/shura/filetests 17 tests: full lifecycle, every recusal rule, appeals quorum, boards2
scripts/deploy.sh   deploy to onyx, mainnet or a local node under your address
scripts/seed-local.sh  demo scene for a local gnodev node
```

## Run the tests

Copy `gno/shura` into a gno checkout at `examples/gno.land/r/dev/shura`, then:

```sh
cd examples && gno test ./gno.land/r/dev/shura/
```

## Deploy

```sh
scripts/deploy.sh onyx <key> core   # then, once Shura is live:
scripts/deploy.sh onyx <key> wall
```

## License

MIT
