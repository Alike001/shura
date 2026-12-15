// Shura web app. No build step, no backend: it reads the chain through the
// public RPC (vm/qrender on the realm's JSON API) and signs with Adena.
"use strict";

const OWNER = "g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw";
const NETS = {
  testnet: {
    label: "Testnet (Onyx)", chainId: "onyx-1", chainName: "Onyx testnet",
    rpc: "https://rpc.onyx.testnets.gno.land:443", web: "https://onyx.testnets.gno.land",
    core: `gno.land/r/${OWNER}/shura/v1`,
  },
  mainnet: {
    label: "Mainnet", chainId: "gnoland-1", chainName: "Gno.land",
    rpc: "https://rpc.gno.land:443", web: "https://gno.land",
    core: `gno.land/r/${OWNER}/shura/v1`,
  },
  local: {
    label: "Local", chainId: "dev", chainName: "gnodev",
    rpc: "http://127.0.0.1:26657", web: "http://127.0.0.1:8888",
    core: "gno.land/r/dev/shura",
  },
};
const params = new URLSearchParams(location.search);
let netKey = params.get("net") || localStorage.getItem("shura.net") || "testnet";
if (!NETS[netKey]) netKey = "testnet";
if (netKey === "local" && params.get("core")) NETS.local.core = params.get("core");
const net = () => NETS[netKey];
const wallPath = () => net().core + "/wall";
const ROOM = "tavern";

let me = null;        // connected address
let blockSecs = 0;    // average block time, for "x min ago"
let headHeight = 0;

// ---------- chain reads ----------

const b64 = (s) => btoa(unescape(encodeURIComponent(s)));
const unb64 = (s) => decodeURIComponent(escape(atob(s)));

async function rpc(method, params) {
  const r = await fetch(net().rpc, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const j = await r.json();
  if (j.error) throw new Error(j.error.message || "RPC error");
  return j.result;
}

async function render(pkg, path) {
  const res = await rpc("abci_query", { path: "vm/qrender", data: b64(`${pkg}:${path}`) });
  const base = res.response.ResponseBase;
  if (base.Error) throw new Error(base.Log || "query failed");
  return unb64(base.Data || "");
}

async function api(path, pkg = net().core) {
  const text = await render(pkg, "api/" + path);
  const data = JSON.parse(text);
  if (data.error) throw new Error(data.error);
  return data;
}

async function clock() {
  try {
    const st = await rpc("status", {});
    headHeight = +st.sync_info.latest_block_height;
    const t1 = Date.parse(st.sync_info.latest_block_time);
    const back = Math.min(500, headHeight - 1);
    const old = await rpc("block", { height: String(headHeight - back) });
    const t0 = Date.parse(old.block.header.time);
    blockSecs = back > 0 ? (t1 - t0) / 1000 / back : 0;
  } catch (e) { blockSecs = 0; }
}

function ago(h) {
  if (!blockSecs || !headHeight || !h) return `block ${h}`;
  const s = Math.max(0, (headHeight - h) * blockSecs);
  if (s < 90) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} days ago`;
}

// ---------- wallet ----------

function wal() { return window.adena && typeof window.adena.AddEstablish === "function" ? window.adena : null; }

// Some browsers inject the wallet a moment after the page loads.
async function waitAdena(ms = 1500) {
  for (let t = 0; t < ms && !wal(); t += 100) await new Promise((r) => setTimeout(r, 100));
  return wal();
}

function walletHelp(title, body) {
  let d = $("#wallet-dlg");
  if (!d) { d = document.createElement("dialog"); d.id = "wallet-dlg"; document.body.appendChild(d); }
  d.innerHTML = `<h3 style="margin-top:0">${title}</h3>${body}
    <div class="cta" style="margin-top:1.2rem"><button class="btn btn-ink" onclick="location.reload()">Refresh this page</button>
    <button class="btn" onclick="this.closest('dialog').close()">Close</button></div>`;
  d.showModal();
}

async function connect() {
  const btn = $("#connect");
  if (!(await waitAdena())) {
    walletHelp("Adena isn't on this page yet", `<ol>
      <li>Install Adena from <a href="https://www.adena.app/" target="_blank" rel="noopener">adena.app</a> (Chrome, Brave or Firefox).</li>
      <li>Open Adena once and unlock it.</li>
      <li><b>Refresh this page.</b> A wallet installed after the page opened stays invisible until you refresh.</li>
    </ol><p class="muted">On a phone, open this page inside the Adena app's browser.</p>`);
    return null;
  }
  try {
    btn.textContent = "Check Adena…"; btn.disabled = true;
    toast("Adena opens a window: approve Shura there.");
    const est = await wal().AddEstablish("Shura");
    if (est.status !== "success" && est.type !== "ALREADY_CONNECTED") {
      toast(est.type === "CONNECTION_REJECTED" ? "You declined the connection." : (est.message || "Connection refused"));
      return null;
    }
    const acc = await wal().GetAccount();
    if (acc.status !== "success") {
      walletHelp("Unlock Adena", `<p>Adena answered: <i>${esc(acc.message || acc.type || "no account")}</i>.</p><p>Open Adena, unlock it with your password, then click Connect again.</p>`);
      return null;
    }
    me = acc.data.address;
    const n = await wal().GetNetwork().catch(() => null);
    if (n && n.status === "success" && n.data.chainId !== net().chainId) toast(`Adena is on ${n.data.chainId}. Shura will ask to switch to ${net().label} when you sign.`);
    else toast("Connected as " + short(me));
    return me;
  } catch (e) {
    walletHelp("Adena didn't answer", `<p class="muted">${esc(e && e.message || String(e))}</p><p>Open Adena, unlock it, refresh this page and try again.</p>`);
    return null;
  } finally {
    btn.disabled = false; paintWho();
  }
}

async function ensureNetwork() {
  const n = net();
  const cur = await wal().GetNetwork();
  if (cur.status === "success" && cur.data.chainId === n.chainId) return true;
  let sw = await wal().SwitchNetwork(n.chainId);
  if (sw.type === "UNADDED_NETWORK") {
    await wal().AddNetwork({ chainId: n.chainId, chainName: n.chainName, rpcUrl: n.rpc });
    sw = await wal().SwitchNetwork(n.chainId);
  }
  return sw.status === "success" || sw.type === "REDUNDANT_CHANGE_REQUEST";
}

// call signs one MsgCall. Without Adena it offers gnoweb's own form instead.
async function call(pkg, func, args, okMsg) {
  if (!(await waitAdena(600))) { fallback(pkg, func, args); return false; }
  if (!me && !(await connect())) return false;
  try {
  if (!(await ensureNetwork())) { toast("Switch Adena to " + net().label); return false; }
  toast("Check Adena to sign…");
  const res = await wal().DoContract({
    messages: [{ type: "/vm.m_call", value: { caller: me, send: "", pkg_path: pkg, func, args: args.map(String) } }],
    gasFee: 200000, gasWanted: 30000000,
  });
  if (res.status !== "success") {
    toast(cleanErr(res.message || res.data?.message || "The transaction failed"));
    return false;
  }
  toast(okMsg || "Done");
  return true;
  } catch (e) { toast(cleanErr(e && e.message || e)); return false; }
}

function cleanErr(m) {
  const hit = String(m).match(/Data: ([^\n]+)/) || String(m).match(/panic: ([^\n]+)/);
  return (hit ? hit[1] : String(m)).slice(0, 200);
}

function fallback(pkg, func, args) {
  const qs = new URLSearchParams({ func });
  const names = { Vote: ["room", "caseID", "choice", "note"], Appeal: ["room", "caseID", "reason"], Reply: ["room", "caseID", "text"],
    Join: ["room"], Post: ["text"], Report: ["id", "rule", "reason"] }[func] || [];
  names.forEach((n, i) => args[i] !== undefined && qs.set(n, args[i]));
  const url = `${net().web}${pkg.replace(/^gno\.land/, "")}$help&${qs.toString()}`;
  toast("No Adena here: opening gno.land's own form for this action.");
  window.open(url, "_blank", "noopener");
}

// ---------- tiny DOM helpers ----------

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const short = (a) => (a && a.length > 14 ? `${a.slice(0, 7)}…${a.slice(-4)}` : a || "");
const addr = (a) => (a ? `<a class="addr" href="${net().web}/u/${esc(a)}" target="_blank" rel="noopener" title="${esc(a)}">${esc(a === me ? "you" : short(a))}</a>` : "Shura");
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

function toast(msg) {
  const t = $("#toast");
  t.textContent = msg; t.classList.add("on");
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), 4200);
}

const LABEL = { Open: "Under review", Hidden: "Hidden", Kept: "Kept", Appealed: "Appeal", Restored: "Restored", Upheld: "Upheld" };
const stamp = (s, extra = "") => `<span class="stamp s-${esc(s)} ${extra}">${esc(LABEL[s] || s)}</span>`;

function seats(c) {
  const appeal = c.status === "Appealed" || c.status === "Restored" || c.status === "Upheld";
  const yes = appeal ? c.restore : c.hide, no = appeal ? c.uphold : c.keep;
  const [yl, nl] = appeal ? ["Restore", "Uphold"] : ["Hide", "Keep"];
  const row = (n, cls) => {
    let h = "";
    for (let i = 0; i < Math.max(c.needed, n); i++) h += `<span class="seat ${i < n ? cls : ""} ${i >= c.needed ? "extra" : ""}"></span>`;
    return `<span class="row">${h}</span>`;
  };
  return `<div class="seats" aria-label="${yl} ${yes} of ${c.needed}, ${nl} ${no} of ${c.needed}">
    <span>${yl}</span>${row(yes, appeal ? "keep" : "hide")}
    <span>${nl}</span>${row(no, appeal ? "hide" : "keep")}
  </div><div class="need">${c.needed} matching ${c.needed === 1 ? "vote decides" : "votes decide"}</div>`;
}

function caseCard(c, tab) {
  const gone = c.status === "Hidden" || c.status === "Upheld" || c.status === "Appealed";
  return `<article class="file" data-tab="${esc(tab || `Case #${c.id} · ${c.room}`)}">
    <a class="open" href="#/case/${c.id}" aria-label="Open case ${c.id}"></a>
    ${stamp(c.status)}
    <div class="quote ${gone ? "gone" : ""}">${c.excerpt ? esc(c.excerpt) : `<span class="muted">${esc(c.app.split("/").slice(-2).join("/"))} · item ${esc(c.item)}</span>`}</div>
    <div class="meta">${c.ruleText ? `Breaks rule ${c.rule}: ${esc(c.ruleText)} · ` : ""}“${esc(c.reason)}”</div>
    ${seats(c)}
    <div class="meta">Reported ${ago(c.opened)}${c.reporters > 1 ? ` by ${c.reporters} people` : ""}</div>
  </article>`;
}

// ---------- pages ----------

async function pageHome() {
  const [ov, wall] = await Promise.all([api("overview"), api("posts", wallPath()).catch(() => ({ posts: [] }))]);
  const room = ov.rooms.find((r) => r.name === ROOM) || ov.rooms[0];
  const live = ov.waiting[0] || ov.recent[0];
  const st = room ? room.stats : { cases: 0, hidden: 0, kept: 0, appeals: 0, restored: 0, avgBlocksToDecide: 0 };
  const sample = wall.posts.find((p) => p.status === "" && p.text) || { text: "First night at the tavern. Who is building on Gno this week?", author: "" };
  const mins = blockSecs ? Math.max(1, Math.round((st.avgBlocksToDecide * blockSecs) / 60)) : null;

  return `
  <section class="hero">
    <div>
      <h1>No one decides alone.</h1>
      <p class="lede">On most apps, one person can make your post disappear, and you can't appeal. Shura is moderation any Gno app can plug in: a report opens a <b>public case</b>, a room of members <b>decides together</b>, and you can <b>appeal</b> to people who didn't judge the first time.</p>
      <div class="cta">
        <a class="btn btn-ink" href="#/wall">Try it on the Wall</a>
        <a class="btn" href="#/build">Plug it into your app</a>
      </div>
    </div>
    <div>
      <div class="live-label"><span class="live-dot"></span>${live ? (ov.waiting.length ? "Live: waiting for a vote right now" : "Live: the latest decision") : "Live on " + esc(net().label)}</div>
      ${live ? caseCard(live) : `<div class="file" data-tab="No cases yet"><p>The room is quiet. <a href="#/wall">Write on the Wall</a> and see what happens when someone reports it.</p></div>`}
    </div>
  </section>

  <section class="today">
    <h2>The problem, in Gno.land's own words</h2>
    <p>On Gno.land today, one person can decide what disappears, and there is nothing to appeal to. We didn't make this up: here is what the project's own code and documents say.</p>
    <div class="cites">
      <a class="cite" href="https://github.com/gnolang/gno/blob/master/examples/gno.land/r/gnoland/boards2/v0/README.md#flagging" target="_blank" rel="noopener">
        <q>By default the threshold is of a single flag.</q>
        <q>Right now is not possible to show the content of a thread or comment that has been hidden because of moderation.</q>
        <span>boards2 README: Gno.land's official forum. One flag hides a post by default, nothing can be restored, and there is no dispute process yet.</span>
      </a>
      <a class="cite" href="https://github.com/gnolang/gno/blob/master/docs/MANIFESTO.md" target="_blank" rel="noopener">
        <q>This is where I see the greatest need for more Gno code innovation for Gno.land.</q>
        <span>The Gno.land Manifesto, by founder Jae Kwon, in its section on proof-of-human, reputation and moderation systems that anyone can compose.</span>
      </a>
      <a class="cite" href="https://github.com/gnolang/gno/issues/3020" target="_blank" rel="noopener">
        <q>We need one or more good specifications and implementations for a moderation DAO.</q>
        <span>Issue #3020 on the Gno repo asked for a reusable moderation system. It went quiet and was closed automatically as stale in August 2025. Nobody built it.</span>
      </a>
    </div>
  </section>

  <section class="section">
    <h2>What Shura is, plainly</h2>
    <p class="lede" style="max-width:46rem">Shura is a smart contract on Gno.land that any app can use to moderate content <b>together, in public</b>. The app keeps its posts. Shura keeps the <b>cases</b>: who reported what, under which rule, who voted, why, and the result. "Shura" is Arabic for decision by consultation.</p>
    <div class="who3">
      <div><h3>If you post</h3><p>Your post can't vanish on one person's click. You see the case, the rule it supposedly broke, and every vote. You can reply, and appeal once to people who didn't judge it the first time.</p></div>
      <div><h3>If you run a community</h3><p>Start alone (Solo), add a council, then open it to everyone. Write your rules once; every report must cite one. Your room publishes a live record of every decision.</p></div>
      <div><h3>If you build an app</h3><p>Three calls: <code>Flag</code>, <code>IsHidden</code>, <code>Notice</code>. No moderation code of your own. There's a ready adapter for boards2, Gno.land's forum.</p></div>
    </div>
  </section>

  <section class="story">
    <h2>With Shura</h2>
    <div class="story-grid">
      <div class="chapters">
        <div class="ch on" data-step="0"><span class="n">1</span><h3>You post something.</h3><p>It's yours, it's public, it's on-chain.</p><div class="mini">${storyCard(0, sample)}</div></div>
        <div class="ch" data-step="1"><span class="n">2</span><h3>Someone reports it.</h3><p>A report opens a public case and cites one of the room's written rules. Your post stays up while the room looks.</p><div class="mini">${storyCard(1, sample)}</div></div>
        <div class="ch" data-step="2"><span class="n">3</span><h3>The room decides together.</h3><p>Members vote hide or keep, each with a public note. It takes matching votes. Nobody judges their own content, or a report they made.</p><div class="mini">${storyCard(2, sample)}</div></div>
        <div class="ch" data-step="3"><span class="n">4</span><h3>You appeal, to fresh eyes.</h3><p>Whoever voted the first time can't vote on your appeal. If you win, your post comes back, and it counts on the record of those who hid it.</p><div class="mini">${storyCard(3, sample)}</div></div>
      </div>
      <div class="stage" aria-hidden="true">${storyCard(0, sample)}</div>
    </div>
  </section>

  <section class="section">
    <h2>The room's record, live</h2>
    <p class="muted">Big platforms publish a transparency report once a year, as a PDF. Every Shura room has one, live, computed on-chain.</p>
    <div class="numbers">
      <div><b>${st.cases}</b><span>cases in ${esc(room ? room.name : "the room")}</span></div>
      <div><b>${st.hidden}</b><span>hidden after a vote</span></div>
      <div><b>${st.kept}</b><span>reviewed and kept</span></div>
      <div><b>${mins !== null && st.cases ? mins + "m" : "—"}</b><span>average time to decide</span></div>
    </div>
    <div class="two">
      <div>
        <h3>Waiting for a vote</h3>
        ${ov.waiting.length ? ov.waiting.slice(0, 5).map((c) => listRow(c)).join("") : `<p class="muted">Nothing waiting. That's a good sign.</p>`}
      </div>
      <div>
        <h3>Recently decided</h3>
        ${ov.recent.length ? ov.recent.slice(0, 5).map((c) => listRow(c)).join("") : `<p class="muted">No decisions yet.</p>`}
      </div>
    </div>
  </section>

  <section class="section two">
    <div class="status">
      <h2>Where it stands, honestly</h2>
      <ul>
        <li class="ok">Live on Gno.land testnet: the Shura contract and the Wall demo app.</li>
        <li class="ok">Working today: rooms, written rules, reports, votes, appeals, author replies, live room records, a JSON API.</li>
        <li class="ok">The boards2 adapter is tested against boards2's real code. Turning it on for the official forum is up to its owners.</li>
        <li class="wip">Mainnet: deploying with the hackathon's mainnet batch (Dec 16), with vouching and precedent.</li>
        <li class="wip">The first cases on the Wall come from our team's four demo accounts, so you can see every state. They are not users.</li>
        <li class="ok">Open rooms can require vouches from members before a newcomer votes, so one person can't vote with many accounts. Every case shows precedent: how the room ruled before under the same rule. (New in the mainnet version.)</li>
      </ul>
    </div>
    <div class="faq">
      <h2>Questions</h2>
      <details><summary>Is a hidden post deleted?</summary><p>No. It stays on-chain. The app shows a notice that links to the case, and it comes back if an appeal wins.</p></details>
      <details><summary>Who can vote?</summary><p>Members of the room. A Solo room is just its owner, and it says so publicly. A Council room has members the owner added. An Open room is anyone who joins. Authors and reporters never vote on their own case.</p></details>
      <details><summary>What stops a room from being unfair?</summary><p>Every vote is public, with a note. Each member has a record of how often their hide votes were overturned. Appeals need the full number of votes from people who didn't judge the first time. And a room can never go back to Solo.</p></details>
      <details><summary>Do I need tokens? Is there money involved?</summary><p>Only the normal network fee for a transaction. No staking, no betting, no rewards for voting. Moderation never touches anyone's funds.</p></details>
      <details><summary>How is this different from a DAO vote?</summary><p>It's built for content: one case per post, rule citations, recusal, author replies, appeals, notices that apps can show. A DAO vote has none of that.</p></details>
    </div>
  </section>

  <section class="section two">
    <div>
      <h2>The rules Shura keeps</h2>
      <ol class="rules">
        <li>Hidden is not deleted. Apps show a notice that links to the case.</li>
        <li>No one decides alone, unless a room says publicly that it's Solo.</li>
        <li>Nobody judges their own content, or a report they made.</li>
        <li>Appeals go to members who didn't vote the first time, and need the full number of votes.</li>
        <li>Rooms only move forward: Solo, then Council, then Open.</li>
        <li>Every report, vote and note is public, forever.</li>
      </ol>
    </div>
    <div>
      <h2>For builders</h2>
      <p>Three calls. Your app keeps its content; Shura keeps the cases.</p>
      <pre class="code">shura.Flag(cross(cur), "tavern", id, author,
    text, link, reporter, rule, reason)

if shura.IsHidden("tavern", myPath, id) {
    out += shura.Notice("tavern", myPath, id)
}</pre>
      <p><a href="#/build">The full guide, including boards2 →</a></p>
    </div>
  </section>`;
}

function storyCard(step, post) {
  const s = ["", "Open", "Hidden", "Restored"][step];
  const c = { needed: 2, hide: step >= 2 ? 2 : 0, keep: 0, restore: step === 3 ? 2 : 0, uphold: 0, status: step === 3 ? "Restored" : "Open" };
  return `<div class="file" data-tab="${step === 0 ? "On the Wall" : "Case #1 · tavern"}">
    ${s ? stamp(s, "press") : ""}
    <div class="quote ${step === 2 ? "gone" : ""}">${step === 2 ? "Hidden by the tavern room after a vote. The author can appeal." : esc(post.text)}</div>
    ${step === 1 ? `<div class="meta">Breaks rule 2: Be kind · “Too harsh”</div>` : ""}
    ${step >= 1 ? seats(c) : `<div class="meta">${post.author ? "by " + addr(post.author) : "by you"} · just now</div>`}
  </div>`;
}

function listRow(c) {
  return `<p style="margin:.5rem 0"><a href="#/case/${c.id}"><b>#${c.id}</b></a> <span class="tag t-${c.status === "Kept" || c.status === "Restored" ? "keep" : c.status === "Open" || c.status === "Appealed" ? "" : "hide"}">${esc(LABEL[c.status])}</span>${esc(c.reason)}</p>`;
}

function wireStory() {
  const stage = $(".stage");
  if (!stage) return;
  const post = { text: $(".chapters .ch .mini .quote")?.textContent || "" };
  const obs = new IntersectionObserver((es) => {
    es.forEach((e) => {
      if (!e.isIntersecting) return;
      document.querySelectorAll(".chapters .ch").forEach((x) => x.classList.toggle("on", x === e.target));
      stage.innerHTML = e.target.querySelector(".mini").innerHTML;
    });
  }, { rootMargin: "-45% 0px -45% 0px" });
  document.querySelectorAll(".chapters .ch").forEach((ch) => obs.observe(ch));
  void post;
}

async function pageWall() {
  const [wall, room] = await Promise.all([api("posts", wallPath()), api("room/" + ROOM).catch(() => null)]);
  const rules = room ? room.rules : [];
  const posts = wall.posts.map((p) => {
    const hidden = p.status === "Hidden" || p.status === "Appealed" || p.status === "Upheld";
    return `<article class="post ${hidden ? "hidden" : ""}">
      ${p.status ? stamp(p.status) : ""}
      <div class="meta">${addr(p.author)} · ${ago(p.at)}</div>
      <div class="text">${hidden ? "Hidden by the tavern room after a vote." : esc(p.text)}</div>
      <div class="foot-line">
        ${p.case ? `<a href="#/case/${p.case}">${p.status === "Open" ? "Under review" : "See"} case #${p.case} →</a>` : `<button class="linkbtn" data-report="${p.id}">Report</button>`}
      </div>
    </article>`;
  }).join("");
  return `
  <div class="crumbs"><a href="#/">Shura</a> / The Wall</div>
  <div class="two split">
    <div>
      <h1 style="font-size:clamp(2.2rem,5vw,3.4rem)">The Wall</h1>
      <p class="lede">Say something to everyone. This wall has no admin: if a post is reported, the <a href="#/room/${ROOM}">${ROOM}</a> room decides together.</p>
      <p class="muted" style="font-size:.9rem">The first posts and cases here come from our team's four demo accounts, so you can see every kind of decision. Everything after that is real people.</p>
      <form id="post-form" class="panel">
        <label for="post-text" style="margin-top:0">Your post</label>
        <textarea id="post-text" maxlength="280" placeholder="What's on your mind?" required></textarea>
        <div class="btn-row" style="justify-content:space-between;align-items:center"><small id="count">0 / 280</small><button class="btn btn-ink">Post</button></div>
      </form>
      ${posts || `<p class="muted" style="margin-top:1.5rem">The wall is empty. Be the first.</p>`}
    </div>
    <aside>
      <div class="panel">
        <h3>${ROOM}'s rules</h3>
        ${rules.length ? `<ol class="rules">${rules.map((r) => `<li>${esc(r)}</li>`).join("")}</ol>` : `<p class="muted">No written rules yet.</p>`}
        <p class="muted" style="margin-top:.8rem">${room ? `${esc(room.mode)} room · ${room.quorum} matching votes decide · ${plural(room.members, "member")}` : ""}</p>
        <a class="btn" href="#/room/${ROOM}" style="display:inline-block;text-decoration:none;margin-top:.3rem">See the room</a>
      </div>
    </aside>
  </div>
  <dialog id="report-dlg">
    <form method="dialog" id="report-form">
      <h3>Report post #<span id="rp-id"></span></h3>
      <p class="muted">Nothing is hidden now. The room reads your report and votes.</p>
      <label for="rp-rule">Which rule does it break?</label>
      <select id="rp-rule">${rules.map((r, i) => `<option value="${i + 1}">${i + 1}. ${esc(r)}</option>`).join("")}<option value="0">None of these</option></select>
      <label for="rp-reason">Why? (public)</label>
      <input id="rp-reason" maxlength="280" required placeholder="Say what you saw">
      <div class="btn-row"><button class="btn btn-ink" value="send">Send report</button><button class="btn" value="cancel" formnovalidate>Cancel</button></div>
    </form>
  </dialog>`;
}

function wireWall() {
  const ta = $("#post-text");
  if (!ta) return;
  ta.addEventListener("input", () => ($("#count").textContent = `${ta.value.length} / 280`));
  $("#post-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (await call(wallPath(), "Post", [ta.value.trim()], "Posted. It's on-chain.")) setTimeout(route, 1200);
  });
  const dlg = $("#report-dlg");
  document.querySelectorAll("[data-report]").forEach((b) => b.addEventListener("click", () => {
    $("#rp-id").textContent = b.dataset.report; dlg.showModal();
  }));
  dlg.addEventListener("close", async () => {
    if (dlg.returnValue !== "send") return;
    const id = $("#rp-id").textContent, reason = $("#rp-reason").value.trim();
    if (!reason) return toast("Say why you are reporting it.");
    if (await call(wallPath(), "Report", [id, $("#rp-rule").value, reason], "Reported. A case is open.")) setTimeout(route, 1200);
  });
}

async function pageCase(id) {
  const c = await api("case/" + id);
  const room = await api("room/" + c.room);
  const gone = c.status === "Hidden" || c.status === "Appealed" || c.status === "Upheld";
  const appeal = c.status === "Appealed";
  const canAct = c.status === "Open" || appeal;
  const ballots = (bs) => bs.length ? `<ul class="ballots">${bs.map((v) => `<li><span class="tag t-${esc(v.choice)}">${esc(v.choice)}</span>${addr(v.who)}${v.note ? ` · ${esc(v.note)}` : ""}</li>`).join("")}</ul>` : `<p class="muted">No votes yet.</p>`;
  const iAmAuthor = me && me === c.author;

  let action = "";
  if (canAct) {
    const [a, b] = appeal ? ["restore", "uphold"] : ["hide", "keep"];
    action = `<div class="panel" id="act">
      <h3>${appeal ? "Your vote on the appeal" : "Your vote"}</h3>
      <p class="muted">${room.mode === "Solo" ? "This room is Solo: only its owner votes." : `Members can vote, except the author and the reporters${appeal ? ", and anyone who voted the first time" : ""}.`}
      ${room.mode === "Open" ? ` Not a member? <button class="linkbtn" id="join">Join ${esc(room.name)}</button> first: one click.` : ""}</p>
      <div class="btn-row">
        <button class="btn btn-hide" data-choice="${a === "hide" ? "hide" : "uphold"}">${a === "hide" ? "Hide it" : "Keep it hidden"}</button>
        <button class="btn btn-keep" data-choice="${a === "hide" ? "keep" : "restore"}">${a === "hide" ? "Keep it" : "Restore it"}</button>
      </div>
      <label for="note">Why? (public, optional)</label>
      <input id="note" maxlength="280" placeholder="Your note goes on the record">
      <div class="btn-row"><button class="btn btn-ink" id="cast" disabled>Cast vote</button></div>
    </div>`;
    void b;
  }
  if (c.status === "Hidden" && !c.board) {
    action += `<div class="panel" id="appeal-box">
      <h3>Appeal</h3>
      <p class="muted">If you wrote this, you can ask the room to look again, once. People who voted the first time won't judge your appeal.</p>
      <textarea id="appeal-why" maxlength="280" placeholder="Why was the decision wrong?"></textarea>
      <div class="btn-row"><button class="btn btn-ink" id="appeal">Send appeal</button></div>
    </div>`;
  }
  if (canAct && c.author) {
    action += `<div class="panel"><h3>${iAmAuthor ? "Tell your side" : "The author can reply"}</h3>
      <textarea id="reply-text" maxlength="280" placeholder="Your side, in public"></textarea>
      <div class="btn-row"><button class="btn" id="reply">Post reply</button></div></div>`;
  }

  let notice = "";
  if (c.status === "Open") notice = `<div class="note">Under review. The post is still visible while the room decides.</div>`;
  if (c.status === "Hidden") notice = `<div class="note red">Hidden after a vote. Nothing was deleted${c.board ? ". boards2 cannot un-hide threads yet, so this is final." : ", and the author can appeal once."}</div>`;
  if (appeal) notice = `<div class="note">Appeal under review. It needs ${c.needed} matching votes from members who did not judge the first time.${c.eligibleForAppeal !== undefined && c.eligibleForAppeal < c.needed ? ` Only ${c.eligibleForAppeal} can judge it so far: <b>join the room to help decide it.</b>` : ""}</div>`;
  if (c.status === "Kept") notice = `<div class="note green">Kept. The room reviewed the report and kept the post.</div>`;
  if (c.status === "Restored") notice = `<div class="note green">Restored on appeal. The first decision was reversed, and it counts on the record of those who voted to hide.</div>`;
  if (c.status === "Upheld") notice = `<div class="note red">Hidden, confirmed on appeal. This case is closed.</div>`;

  return `
  <div class="crumbs"><a href="#/">Shura</a> / <a href="#/room/${esc(c.room)}">${esc(c.room)}</a> / Case #${c.id}</div>
  <div class="two split">
    <div>
      <h1 style="font-size:clamp(2rem,5vw,3rem)">Case #${c.id}</h1>
      ${stamp(c.status, "big press")}
      ${notice}
      <article class="file" data-tab="What was reported" style="margin-top:2.2rem">
        <div class="quote ${gone ? "gone" : ""}">${esc(c.excerpt || `${c.app} · item ${c.item}`)}</div>
        ${c.ruleText ? `<p><b>Breaks rule ${c.rule}:</b> ${esc(c.ruleText)}</p>` : ""}
        <p><b>Reason:</b> ${esc(c.reason)}</p>
        <div class="meta">Reported by ${addr(c.reporter)}${c.reporters > 1 ? ` and ${c.reporters - 1} more` : ""}${c.author ? ` · written by ${addr(c.author)}` : ""} · ${ago(c.opened)}${c.link ? ` · <a href="${net().web}${esc(c.link)}" target="_blank" rel="noopener">see it in the app</a>` : ""}</div>
      </article>
      <div class="section" style="margin-top:2rem">
        <h2>The decision</h2>
        ${seats({ ...c, status: "Open", needed: room.mode === "Solo" ? 1 : room.quorum })}
        ${ballots(c.first)}
      </div>
      ${precedentHTML(c)}
      ${c.appealBy ? `<div class="section"><h2>The appeal</h2><p>${addr(c.appealBy)} appealed: “${esc(c.appealWhy)}”</p>${seats({ ...c, status: "Appealed" })}${ballots(c.second)}</div>` : ""}
    </div>
    <aside>
      ${action}
      <div class="section" style="margin-top:${action ? "2rem" : "0"}">
        <h3>Docket</h3>
        <ol class="docket">${c.timeline.map((e) => `<li class="${e.who ? "" : "sys"}"><div class="when">${ago(e.at)} · block ${e.at}</div>${addr(e.who)} · ${esc(e.what)}</li>`).join("")}</ol>
      </div>
    </aside>
  </div>`;
}

function wireCase(id, roomName) {
  let choice = null;
  document.querySelectorAll("[data-choice]").forEach((b) => b.addEventListener("click", () => {
    choice = b.dataset.choice;
    document.querySelectorAll("[data-choice]").forEach((x) => x.classList.toggle("pick", x === b));
    $("#cast").disabled = false;
  }));
  $("#cast")?.addEventListener("click", async () => {
    if (await call(net().core, "Vote", [roomName, id, choice, $("#note").value.trim()], "Vote cast. It's on the record.")) setTimeout(route, 1200);
  });
  $("#join")?.addEventListener("click", async () => {
    if (await call(net().core, "Join", [roomName], `Welcome to ${roomName}.`)) setTimeout(route, 1200);
  });
  $("#appeal")?.addEventListener("click", async () => {
    const why = $("#appeal-why").value.trim();
    if (!why) return toast("Say why the decision was wrong.");
    if (await call(net().core, "Appeal", [roomName, id, why], "Appeal sent to a fresh panel.")) setTimeout(route, 1200);
  });
  $("#reply")?.addEventListener("click", async () => {
    const t = $("#reply-text").value.trim();
    if (!t) return toast("Write your reply first.");
    if (await call(net().core, "Reply", [roomName, id, t], "Reply added to the docket.")) setTimeout(route, 1200);
  });
}

function precedentHTML(c) {
  const p = c.precedent;
  if (!p || !c.rule || !p.cases.length) return "";
  return `<div class="section precedent"><h2>Precedent</h2>
    <p>Earlier, under rule ${c.rule} (${esc(c.ruleText)}), this room <b class="t-hide-txt">hid ${p.hidden}</b> and <b class="t-keep-txt">kept ${p.shown}</b>. Rooms that rule the same way every time are rooms people trust.</p>
    ${p.cases.map(listRow).join("")}</div>`;
}

async function pageRoom(name) {
  const r = await api("room/" + name);
  const s = r.stats;
  const mins = blockSecs && s.cases ? Math.max(1, Math.round((s.avgBlocksToDecide * blockSecs) / 60)) + "m" : "—";
  const modeLine = { Solo: "Its owner decides alone, in public.", Council: `Members appointed by the owner. ${r.quorum} matching votes decide.`, Open: `Anyone can join. ${r.quorum} matching votes decide.` }[r.mode];
  const mine = me && r.memberList.find((m) => m.address === me);
  const isMember = !!mine;
  const vouches = r.vouches || 0;
  const canVouch = mine && !mine.pending;
  const pending = r.memberList.filter((m) => m.pending);
  return `
  <div class="crumbs"><a href="#/">Shura</a> / Rooms / ${esc(r.name)}</div>
  <h1 style="font-size:clamp(2.2rem,5vw,3.4rem)">${esc(r.name)}</h1>
  <p class="lede">${esc(r.about)}</p>
  <p><span class="tag">${esc(r.mode)}</span>${esc(modeLine)} Owner ${addr(r.owner)}.</p>
  ${vouches ? `<p class="note-line">Newcomers vote after <b>${vouches} vouch${vouches > 1 ? "es" : ""}</b> from members, so one person can't vote with many addresses. Joining and reporting are open to everyone.</p>` : ""}
  ${r.mode === "Open" ? (isMember ? `<p class="muted">${mine.pending ? `You joined. You can vote once ${vouches - mine.vouchers.length} more member(s) vouch for you: share your address with people in the room.` : "You are a member of this room."}</p>` : `<button class="btn btn-ink" id="join">Join ${esc(r.name)}</button>`) : ""}
  <div class="numbers" style="margin-top:2rem">
    <div><b>${s.cases}</b><span>cases · ${s.open} waiting</span></div>
    <div><b>${s.hidden}</b><span>hidden · ${s.kept} kept</span></div>
    <div><b>${s.appeals}</b><span>appeals · ${s.restored} restored</span></div>
    <div><b>${mins}</b><span>average time to decide</span></div>
  </div>
  <div class="two">
    <div>
      <h2>Rules</h2>
      ${r.rules.length ? `<ol class="rules">${r.rules.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>` : `<p class="muted">No written rules yet. Reports must explain themselves.</p>`}
      <h2 style="margin-top:2.2rem">Cases</h2>
      ${r.cases.length ? r.cases.slice(0, 30).map(listRow).join("") : `<p class="muted">No cases yet.</p>`}
    </div>
    <div>
      <h2>Members' record</h2>
      <p class="muted">Every member's votes are public. <i>Overturned</i> counts hide votes that an appeal later reversed.</p>
      <table><thead><tr><th>Member</th><th>Votes</th><th>Hid</th><th>Overturned</th>${vouches ? "<th>Vouched by</th>" : ""}</tr></thead>
      <tbody>${r.memberList.map((m) => `<tr><td>${addr(m.address)}</td><td class="num">${m.votes}</td><td class="num">${m.hides}</td><td class="num">${m.overturned}</td>${vouches ? `<td>${(m.vouchers || []).map(addr).join(", ")}${m.pending ? ` <span class="tag">needs ${vouches - m.vouchers.length}</span>${canVouch && m.address !== me && !m.vouchers.includes(me) ? ` <button class="btn btn-sm" data-vouch="${esc(m.address)}">Vouch</button>` : ""}` : ""}</td>` : ""}</tr>`).join("")}</tbody></table>
      ${pending.length && canVouch ? `<p class="muted" style="font-size:.9rem">Vouch only for people you know are real and separate. Your vouches stay on your public record.</p>` : ""}
      <h3 style="margin-top:2rem">History</h3>
      <ol class="docket">${r.history.map((e) => `<li><div class="when">${ago(e.at)}</div>${addr(e.who)} · ${esc(e.what)}</li>`).join("")}</ol>
    </div>
  </div>`;
}

async function pageMe() {
  if (!me) {
    return `<div class="crumbs"><a href="#/">Shura</a> / My queue</div>
    <h1 style="font-size:clamp(2.2rem,5vw,3.4rem)">My queue</h1>
    <p class="lede">Cases you can vote on, and anything of yours under review.</p>
    <div class="panel" style="max-width:34rem">
      <button class="btn btn-ink" id="me-connect">Connect Adena</button>
      <label for="me-addr">or look up any address</label>
      <div style="display:flex;gap:.5rem"><input id="me-addr" placeholder="g1…"><button class="btn" id="me-go">Look up</button></div>
    </div>`;
  }
  return queueHTML(me);
}

async function queueHTML(a) {
  const q = await api("queue/" + a);
  return `<div class="crumbs"><a href="#/">Shura</a> / My queue</div>
  <h1 style="font-size:clamp(2.2rem,5vw,3.4rem)">${a === me ? "Your queue" : "Queue for " + esc(short(a))}</h1>
  <p class="muted">Member of: ${q.rooms.length ? q.rooms.map((r) => `<a href="#/room/${esc(r)}">${esc(r)}</a>`).join(", ") : "no room yet. <a href='#/room/tavern'>Join tavern</a> to start voting."}</p>
  ${(q.pendingIn || []).length ? `<p class="note-line">You can vote in ${q.pendingIn.map((r) => `<a href="#/room/${esc(r)}">${esc(r)}</a>`).join(", ")} once members vouch for you. Share your address: <code>${esc(a)}</code></p>` : ""}
  ${(q.canVouch || []).length ? `<div class="section"><h2>Newcomers waiting for a vouch</h2>${q.canVouch.map((v) => `<p>${addr(v.address)} in <a href="#/room/${esc(v.room)}">${esc(v.room)}</a> · ${v.vouchers} of ${v.needed} <button class="btn btn-sm" data-vouch="${esc(v.address)}" data-room="${esc(v.room)}">Vouch</button></p>`).join("")}</div>` : ""}
  <div class="two">
    <div><h2>You can vote on</h2>${q.canVote.length ? q.canVote.map((c) => caseCard(c)).join("") : `<p class="muted">Nothing waiting for you.</p>`}</div>
    <div><h2>Your content under review</h2>${q.aboutMe.length ? q.aboutMe.map((c) => caseCard(c)).join("") : `<p class="muted">Nothing of yours has been reported.</p>`}</div>
  </div>`;
}

function pageBuild() {
  const p = net().core;
  return `<div class="crumbs"><a href="#/">Shura</a> / For builders</div>
  <h1 style="font-size:clamp(2.2rem,5vw,3.4rem)">Plug Shura into your app</h1>
  <p class="lede">Your app keeps its content. Shura keeps the cases. Any realm with user content (posts, profiles, comments, listings) gets fair moderation in three calls.</p>
  <div class="two">
    <div>
      <h3>1. Let people report</h3>
      <p>Shura records your realm's path, so nobody can file reports in your app's name.</p>
      <pre class="code">import "${esc(p)}"

func Report(cur realm, id string, rule int, reason string) {
    p := mustGet(id)
    shura.Flag(cross(cur), "tavern", id, p.Author, p.Text,
        "/r/you/app:"+id, cur.Previous().Address(), rule, reason)
}</pre>
      <h3>2. Respect the decision when you render</h3>
      <pre class="code">if shura.IsHidden("tavern", myPath, id) {
    out += shura.Notice("tavern", myPath, id)
    // "Hidden by tavern after a vote: case #4. The author can appeal."
}</pre>
      <h3>3. Pick a room</h3>
      <p>Use the shared <a href="#/room/tavern">tavern</a> room, or start your own from gno.land: rooms start Solo and move to Council or Open, never back.</p>
    </div>
    <div>
      <h3>boards2</h3>
      <p>A board can hand its flags to a room. A flag then opens a Shura case, and boards2's own hide action waits inside Shura until the room votes to hide.</p>
      <pre class="code">func main(cur realm) {
    p := shura.BoardPolicy(cross(cur), "tavern", owner)
    boards2.SetPermissions(cross(cur), boardID, p)
}</pre>
      <h3>Read API</h3>
      <p>Every page here is built from the realm's JSON API, readable by anyone through <code>vm/qrender</code>:</p>
      <pre class="code">${esc(p)}:api/overview
${esc(p)}:api/room/tavern
${esc(p)}:api/case/1
${esc(p)}:api/queue/g1…</pre>
      <p><a href="https://github.com/Alike001/shura">Source and tests on GitHub</a> · <a href="${net().web}${esc(p.replace(/^gno\.land/, ""))}" target="_blank" rel="noopener">The realm on gno.land</a></p>
    </div>
  </div>`;
}

// ---------- router ----------

async function route() {
  const app = $("#app");
  const h = location.hash.replace(/^#\/?/, "");
  const [page, arg] = h.split("/");
  document.querySelectorAll(".nav a").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#/" + (page || "")));
  try {
    if (!headHeight) await clock();
    let html;
    if (page === "wall") html = await pageWall();
    else if (page === "case" && arg) html = await pageCase(+arg);
    else if (page === "room" && arg) html = await pageRoom(arg);
    else if (page === "me") html = await (arg ? queueHTML(arg) : pageMe());
    else if (page === "build") html = pageBuild();
    else html = await pageHome();
    app.innerHTML = html;
    if (page === "wall") wireWall();
    if (page === "case") {
      const c = await api("case/" + arg);
      wireCase(+arg, c.room);
    }
    document.querySelectorAll("[data-vouch]").forEach((b) => b.addEventListener("click", async () => {
      const room = b.dataset.room || arg;
      if (await call(net().core, "Vouch", [room, b.dataset.vouch], "Vouched. It's on your record.")) setTimeout(route, 1200);
    }));
    if (page === "room") $("#join")?.addEventListener("click", async () => { if (await call(net().core, "Join", [arg], `Welcome to ${arg}.`)) setTimeout(route, 1200); });
    if (page === "me" && !arg) {
      $("#me-connect")?.addEventListener("click", async () => { if (await connect()) route(); });
      $("#me-go")?.addEventListener("click", () => { const a = $("#me-addr").value.trim(); if (a) location.hash = "#/me/" + a; });
    }
    if (!page) wireStory();
    if (page) window.scrollTo(0, 0);
  } catch (e) {
    app.innerHTML = `<div class="section"><h2>Couldn't open this page</h2><p class="muted">${esc(e.message)}</p>
    <p>Shura may not be deployed on ${esc(net().label)} yet. Try another network from the menu at the top.</p></div>`;
  }
}

function paintWho() {
  const b = $("#connect");
  b.textContent = me ? short(me) : "Connect Adena";
  b.classList.toggle("btn-ink", !me);
}

function init() {
  const sel = $("#net");
  sel.innerHTML = Object.entries(NETS).filter(([k]) => k !== "local" || netKey === "local")
    .map(([k, n]) => `<option value="${k}" ${k === netKey ? "selected" : ""}>${n.label}</option>`).join("");
  sel.addEventListener("change", () => { netKey = sel.value; localStorage.setItem("shura.net", netKey); headHeight = 0; $("#realm-link").href = net().web + net().core.replace(/^gno\.land/, ""); route(); });
  $("#realm-link").href = net().web + net().core.replace(/^gno\.land/, "");
  $("#connect").addEventListener("click", async () => { if (me) { location.hash = "#/me"; return; } if (await connect()) route(); });
  window.addEventListener("hashchange", route);
  // Reconnect silently if this site was approved before.
  setTimeout(async () => {
    if (!(await waitAdena())) return;
    try { const acc = await wal().GetAccount(); if (acc.status === "success") { me = acc.data.address; paintWho(); } } catch (e) { /* not connected */ }
  }, 400);
  route();
}
init();
