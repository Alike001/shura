# Shura

**No one decides alone.** Community moderation that any Gno.land app can plug in.

On most apps, one person can make your post disappear and you can't appeal. With Shura, a report opens a **public case**, a room of members **decides together** against written rules, and the author can **appeal** to people who didn't judge the first time. Nothing is ever deleted, and there are no tokens or stakes, only the normal network cost of a transaction. *Shura* is Arabic for "decision by consultation".

| | Link |
|---|---|
| **Web app** (any phone or laptop, signs with Adena) | **https://shura-xi.vercel.app/** |
| **Try it with no wallet** (a guided practice case) | https://shura-xi.vercel.app/#/try |
| **Documentation** (12 pages: problem, how it works, guides, architecture, reference, evidence) | https://shura-xi.vercel.app/#/docs · source: [`web/docs/*.mdx`](web/docs) |
| **Live on Gno.land mainnet** | [`gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v2`](https://gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v2) |
| Live on Onyx testnet (same version) | [`gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v2`](https://onyx.testnets.gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v2) |
| Demo app that uses it (the Wall) | [mainnet](https://gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v2/wall) · [testnet](https://onyx.testnets.gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v2/wall) |
| Every demo transaction, with GnoScan links | [mainnet](docs/EVIDENCE-MAINNET.md) · [testnet](docs/EVIDENCE.md) |
| **Demo video** (2 min) | https://youtu.be/XZRktTbuE3g |

## Try it in 60 seconds

**No wallet:** open [Practice](https://shura-xi.vercel.app/#/try). You report a scam post, vote on it as a member, appeal it as the author, and watch a fresh panel decide. Nothing is sent to the chain.

**With a wallet.** The same Shura runs on both networks; pick one in the menu at the top of the web app:

- **Testnet, free:** open [the web app on the testnet](https://shura-xi.vercel.app/?net=testnet#/start) and get free GNOT from [faucet.gno.land](https://faucet.gno.land) (choose Onyx).
- **Mainnet:** open [the web app](https://shura-xi.vercel.app/). Actions use real GNOT. In our runs most cost well under 1 GNOT and opening a case about 1 GNOT, mostly a storage deposit.

1. Install [Adena](https://www.adena.app/), refresh the page and click **Connect Adena** ([setup guide](https://shura-xi.vercel.app/#/start)).
2. Open **The room** and click **Join tavern** (one approval).
3. Open a case marked *Under review*, pick **Hide it** or **Keep it**, add a note, and **Cast vote**. The page updates by itself and links your transaction on GnoScan.
4. On a case marked *Appeal*, vote again if you didn't judge it the first time.
5. Post on **The Wall**, then report a post and watch a new case open.

**What to look for:** the case page shows who reported, which rule, every vote with its note, the appeal, **precedent** (how the room ruled before under the same rule) and a docket with block heights. The room page shows the rules, a live transparency report, and every member's record. The `builders` room requires a **vouch** before newcomers vote.

## The problem

On Gno.land's official forum, one flag hides a post by default, and the author has no way to dispute it yet.

- **boards2**, Gno.land's official forum. Its [README](https://github.com/gnolang/gno/blob/master/examples/gno.land/r/gnoland/boards2/v0/README.md#flagging): *"By default the threshold is of a single flag"*; *"Right now is not possible to show the content of a thread or comment that has been hidden because of moderation, but future Boards2 versions might implement a way to handle moderation disputes"*. Board admins can raise the threshold, but nothing can be restored and there is no dispute process.
- **The founder's [Manifesto](https://github.com/gnolang/gno/blob/master/docs/MANIFESTO.md)**, in its section on proof-of-human, reputation and moderation: *"This is where I see the greatest need for more Gno code innovation for Gno.land"*. It asks for moderation primitives that realms can import and combine, with no single mandated system.
- **[gnolang/gno#3020](https://github.com/gnolang/gno/issues/3020)** (moul): *"most Gno contracts can easily incorporate a swappable moderation system that may start with their authors as the admins and then switch to a DAO."* It was closed automatically as stale in August 2025, unbuilt.
- **[gnolang/gno#5799](https://github.com/gnolang/gno/issues/5799)** (Project Areas, Leaders & Hot Topics, open) lists content moderation in the UX area.

| | boards2 today | With Shura |
|---|---|---|
| Who decides? | One flag is enough, by default | Several members must agree (a Solo room says publicly that it is one person) |
| Can the author appeal? | No dispute process yet | Yes, once, to people who didn't judge the first time |
| Can a hidden post come back? | Not yet | Yes, if the appeal wins, in apps that ask Shura what to show (boards2 itself can't un-hide yet, even with our adapter) |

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
| Open rooms can require **vouches** from members before a newcomer votes (set before opening, then frozen). | Makes it harder for one person to vote with many addresses. |
| Every report, vote, note and decision is public, with its block height. | Accountability. |
| Each member has a public report card, including hide votes later overturned on appeal. | The moderators are watched too. |

No tokens, no stakes, no money: moderation never touches funds.

## Evidence: check every claim yourself

| Claim | Where to check |
|---|---|
| It is deployed and passed GPAS on **mainnet** and testnet | [mainnet](https://gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v2) · [testnet](https://onyx.testnets.gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v2) · `gnokey query vm/qpkgmeta_json -data gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v2 -remote https://rpc.gno.land:443` returns `"status":"live"` |
| An app already uses it | [The Wall, our demo app](https://gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v2/wall): every report calls `shura.Flag`, every hidden post shows `shura.Notice` |
| A case under review, waiting for votes | [Case #4](https://gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v2:case/4) |
| A post hidden by 2 votes, then appealed by its author | [Case #1](https://gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v2:case/1): the appeal waits for 2 members who did not vote the first time |
| A report the room rejected | [Case #2](https://gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v2:case/2) |
| Rooms publish rules and a live transparency report | [The tavern room](https://gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v2:room/tavern) |
| Apps can read everything as JSON | [`api/overview`](https://gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v2:api/overview), [`api/room/tavern`](https://gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v2:api/room/tavern), [`api/case/1`](https://gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v2:api/case/1) |
| It works with boards2's real code | `gno/shura/filetests/z10_boards2_filetest.gno` runs the real boards2 realm: a flag opens a case, 1 vote does nothing, 2 votes hide the thread |
| It holds up across separate transactions | [`docs/spike/`](docs/spike/): a boards2 flag held by Shura across blocks on a live node |
| Every transaction we made is real and on-chain | [`docs/EVIDENCE-MAINNET.md`](docs/EVIDENCE-MAINNET.md) and [`docs/EVIDENCE.md`](docs/EVIDENCE.md) (testnet): each call, its block and a GnoScan link |
| Precedent works | [Case #4](https://gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v2:case/4): a second scam under rule 1 shows how the room ruled on case #1 |
| Vouching works | [The builders room](https://gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v2:room/builders): bob joined but cannot vote until a member vouches; alice was vouched by carol |
| The fairness rules are enforced, not promised | 17 filetests, below: authors and reporters can't vote, nobody votes twice, appeals go to fresh judges and need the full quorum, rooms never move back, Open rooms freeze their rules, newcomers without vouches cannot vote, precedent counts only earlier cases under the same rule |

### Tested by hand in the web app

Signed with Adena on the live site by the builder (`g1q48jctr3dq9u5jj3x42yzy8hdlhnvkyx34xk7l`), on Dec 17, 2026:

| Network | What happened | Block | Transaction |
|---|---|---|---|
| Mainnet | Joined the tavern room | 2345664 | [`e09e2fea7392…`](https://gnoscan.io/transactions/details?txhash=e09e2fea73921584e74eb6d6c701abc2225624ee56d6b862e39e1801719de544&chainId=gnoland-1) |
| Mainnet | Voted to hide on case #4 | 2345679 | [`01cc2e45f33a…`](https://gnoscan.io/transactions/details?txhash=01cc2e45f33a1d585703ba0f5ac916eabca38932f7bad0212049178534ed4111&chainId=gnoland-1) |
| Mainnet | Cast the deciding vote on case #3, on camera for the demo video. The post was hidden by 2 of 2 votes | 2346815 | [`99bb86356392…`](https://gnoscan.io/transactions/details?txhash=99bb86356392695d30e7170206bc0e79c7910802f57d6e9d394ca0683e45b70b&chainId=gnoland-1) |
| Testnet | Cast the second vote on case #3, which hid the post | 1921825 | [`6592fa69d4a2…`](https://gnoscan.io/transactions/details?txhash=6592fa69d4a24f9a5823b9daf9e9d80196910c22f265d4e00990db641df1bf7d&chainId=onyx-1) |
| Testnet | Voted on the appeal of case #1 | 1921859 | [`b68333255fd9…`](https://gnoscan.io/transactions/details?txhash=b68333255fd9e2d6378874646c5a29feb2ac9e3568baccb2db7a719be180599c&chainId=onyx-1) |
| Testnet | Posted on the Wall | 1921877 | [`faf9d4156405…`](https://gnoscan.io/transactions/details?txhash=faf9d4156405cbe8bd1d0e7e10f7c2a3f4c3c019d635b079eca890cb054ced34&chainId=onyx-1) |
| Testnet | Reported a post, which opened case #5. The app then refused to let the reporter judge it | 1921892 | [`2de8ec4a2825…`](https://gnoscan.io/transactions/details?txhash=2de8ec4a2825abe0f26de197112b688eb87a4c14868776ed7cc28f1f0a4af165&chainId=onyx-1) |
| Testnet | Appealed case #6 after the builder's own post was hidden. The app then refused to let the author judge it | 1922597 | [`cb16fe5761d0…`](https://gnoscan.io/transactions/details?txhash=cb16fe5761d0b710687e6e405996aac0d754c29ebcc53672fae3dcb78bb20fdb&chainId=onyx-1) |

All our transactions, including the scripted ones: [mainnet](docs/EVIDENCE-MAINNET.md) · [testnet](docs/EVIDENCE.md).

**Who made the first cases.** The first posts and cases on the Wall, on mainnet and testnet, were made by our team: four demo accounts, plus the builder's own wallet above, to show every state a case can be in. They are not users and we will not count them as users:
`g1c6wnme7rppuzajv6pelx6qydyfv9l45s76lcul` (alice), `g1x0nu6nfu0upya7uwvh2jjruyd9s2px8u88jr79` (bob), `g1u4nyhlacyj6m5dggpm5s7g7jy8pu6e453c7jhs` (carol), `g1v6d58uxayr4t34nhz6eqptrkrpgsw2acg5czx6` (dave). The script is [`scripts/seed-demo.sh`](scripts/seed-demo.sh).

![Landing page](docs/screens/web-home.png)

## Plug it into your app

Your app keeps its content. Shura keeps the cases.

```go
import "gno.land/r/g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw/shura/v2"

// 1. Let people report. Shura records your realm's path, so reports cannot be faked for another app.
//    rule is the number of the room rule it breaks (0 for "other").
func Report(cur realm, id string, rule int, reason string) {
	p := mustGet(id)
	shura.Flag(cross(cur), "tavern", id, p.Author, p.Text, "/r/you/app:"+id, cur.Previous().Address(), rule, reason)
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

![A case page](docs/screens/web-case.png)

**gno.land itself** is the fallback: the realm renders its own pages, and voting, appealing, replying and posting are forms on those pages. Without Adena, the web app opens gno.land's form for the same action.

| gnoweb page | Path |
|---|---|
| Home: cases waiting for a vote, rooms, start a room | `/r/.../shura/v2` |
| Room: rules, live transparency report, cases, members and report cards, history, join | `/r/.../shura/v2:room/tavern` |
| Case: what was reported, votes with notes, appeal, timeline | `/r/.../shura/v2:case/1` |
| Integration guide | `/r/.../shura/v2:guide` |

## Read API (JSON)

Any app, bot or website can read Shura without a server: query the realm's render path through any Gno RPC (`vm/qrender`). The web app uses nothing else.

| Path | Returns |
|---|---|
| `api/overview` | rooms with stats, cases waiting for a vote, recent decisions |
| `api/room/<name>` | rules, mode, quorum, vouches, transparency report, members with records and vouchers, cases, history |
| `api/case/<id>` | the case, every ballot with notes, appeal, precedent, timeline, how many members can still judge the appeal |
| `api/queue/<address>` | cases this address can vote on, its own content under review, rooms, newcomers it can vouch for |

Realms can call `IsHidden`, `StatusOf`, `CaseOf`, `Notice`, `Rules` and `CanVote` directly.

## Honest limits

- The tavern room is Open with no vouch requirement, so anyone can try voting right away. Real communities should set `SetVouches` before opening, like the builders room.
- boards2 can't un-hide a thread yet, so a boards2 case that ends in *hide* is final there. Turning the adapter on for the official forum is up to boards2's owners.
- The demo cases come from our team's accounts, listed above. We don't count them as users.

## Design sources

Shura follows the moderation constitution Jae Kwon wrote for his own app, [`kourt`](https://github.com/jaekwon/kourt) (`MODERATION.md`): moderation is render-layer only, every act is attributed and logged, m-of-n moderator sets, and appeals. That design is locked inside one app. Shura makes it reusable by every app.

## Layout

```
gno/shura/          core realm: rooms, cases, votes, appeals, read API, boards2 adapter, pages
gno/shura/wall/     demo app and reference integration
web/                the web app (static: index.html, style.css, app.js)
web/docs/           the documentation, as MDX, rendered in the web app
scripts/launch.sh   one-shot launch: deploy core and Wall, open the tavern room with its rules
scripts/seed-demo.sh   demo cases (team accounts), logs every transaction hash
scripts/evidence.py    turns that log into docs/EVIDENCE.md with GnoScan links
gno/shura/filetests 17 tests: full lifecycle, every recusal rule, appeals quorum, boards2
scripts/deploy.sh   deploy to onyx, mainnet or a local node under your address
scripts/local.sh    run everything on your machine: local node, test keys, demo scene, web app
scripts/seed-local.sh  demo scene for a local gnodev node
```

## Run it on your own machine

Everything runs locally too: a local Gno node with both realms, five test accounts, the demo cases, and the web app pointed at it. No wallet and no tokens needed.

**1. Install the Gno tools (once).** You need Go 1.23+ and git.

```sh
git clone https://github.com/gnolang/gno.git ~/gno
cd ~/gno && make install                         # installs gnokey (and gno)
cd contribs/gnodev && make install               # installs gnodev
export GNOROOT=~/gno PATH=$PATH:$(go env GOPATH)/bin
```

**Settings the script reads** (only `GNOROOT` is required):

| Variable | Required | Default | What it is |
|---|---|---|---|
| `GNOROOT` | yes | none | Path to your gno checkout (e.g. `~/gno`). The script copies Shura into its `examples/` so gnodev can load Shura's imports (avl, boards2…). |
| `GNOKEY` | no | `gnokey` | The gnokey binary, if it isn't on your `PATH` (e.g. `~/go/bin/gnokey`). |
| `GNODEV` | no | `gnodev` | The gnodev binary, if it isn't on your `PATH`. |
| `KEYS` | no | `./.local-keys` | Where the five throwaway test keys are stored (git-ignored). |

Ports used: `26657` (node RPC), `8888` (gno.land pages), `8080` (web app). Stop anything else on them first.

**2. Start Shura locally.**

```sh
git clone https://github.com/Alike001/shura.git && cd shura
scripts/local.sh
```

The script:
- creates five throwaway test keys (`test1`, `alice`, `bob`, `carol`, `dave`) in `./.local-keys`, from gnodev's public test seed;
- starts a local node with Shura and the Wall at `gno.land/r/dev/shura` and `gno.land/r/dev/shura/wall`;
- seeds the demo scene: the `tavern` room with its rules, six Wall posts and three cases (one hidden then appealed, one kept, one under review);
- serves the web app.

**3. Open it.**

| What | URL |
|---|---|
| Web app on your local chain | http://localhost:8080/?net=local |
| gno.land's own pages for Shura | http://127.0.0.1:8888/r/dev/shura |
| The Wall | http://127.0.0.1:8888/r/dev/shura/wall |

**4. Act as the test users.** Each key's password is empty (press Enter). For example, dave votes to hide case #3, which is his second matching vote, so the case is decided:

```sh
gnokey maketx call -pkgpath gno.land/r/dev/shura -func Vote \
  -args tavern -args 3 -args hide -args "Selling accounts breaks rule 3" \
  -gas-fee 1000000ugnot -gas-wanted 30000000 -broadcast \
  -chainid dev -remote 127.0.0.1:26657 -home .local-keys dave
```

Then try the rules: `carol` reported case #3, so the same vote as carol fails with *"you reported this, so you cannot judge it"*; as `bob`, the author, it fails with *"you cannot judge your own content"*. Every function is listed in the [reference](https://shura-xi.vercel.app/#/docs/reference).

Press **Ctrl+C** to stop. The node is in memory, so the next run starts fresh.

## Run the tests

Copy `gno/shura` into a gno checkout at `examples/gno.land/r/dev/shura`, then:

```sh
cd examples && gno test ./gno.land/r/dev/shura/
```

## Deploy

```sh
scripts/launch.sh onyx <key>     # deploys .../shura/v2 and .../shura/v2/wall, opens the tavern room
scripts/launch.sh main <key>     # the same on mainnet (gnoland-1)
```

The script checks your key's password with a dry run first, waits for each package to pass GPAS, and stops at the first error.

## License

MIT
