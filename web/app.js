// Shura web app. No build step, no backend: it reads the chain through the
// public RPC (vm/qrender on the realm's JSON API) and signs with Adena.
"use strict";

const OWNER = "g1ahmzlnup9fmmcsk9ajy4xxm69teasv6jkq2fcw";
const NETS = {
  testnet: {
    label: "Testnet (Onyx)", chainId: "onyx-1", chainName: "Onyx testnet",
    rpc: "https://rpc.onyx.testnets.gno.land:443", web: "https://onyx.testnets.gno.land",
    core: `gno.land/r/${OWNER}/shura/v2`,
    older: [`gno.land/r/${OWNER}/shura/v1`], // used only until v2 is deployed
  },
  mainnet: {
    label: "Mainnet", chainId: "gnoland-1", chainName: "Gno.land",
    rpc: "https://rpc.gno.land:443", web: "https://gno.land",
    core: `gno.land/r/${OWNER}/shura/v2`,
  },
  local: {
    label: "Local", chainId: "dev", chainName: "gnodev",
    rpc: "http://127.0.0.1:26657", web: "http://127.0.0.1:8888",
    core: "gno.land/r/dev/shura",
  },
};
const params = new URLSearchParams(location.search);
let netKey = params.get("net") || localStorage.getItem("shura.net") || "mainnet";
if (!NETS[netKey]) netKey = "testnet";
if (netKey === "local" && params.get("core")) NETS.local.core = params.get("core");
const net = () => NETS[netKey];
const wallPath = () => net().core + "/wall";
const ROOM = "tavern";

let me = null;        // connected address
// a number of blocks as a short duration: 12m, 6h, 3d
function span(blocks) {
  if (!blockSecs) return "—";
  const m = Math.max(1, Math.round((blocks * blockSecs) / 60));
  return m < 90 ? m + "m" : m < 2880 ? Math.round(m / 60) + "h" : Math.round(m / 1440) + "d";
}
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
    </ol><p class="muted">On a phone, open this page inside the Adena app's browser.</p>
    <p><a href="#/start" onclick="this.closest('dialog').close()">Full setup guide</a> · <a href="#/try" onclick="this.closest('dialog').close()">Try it without a wallet</a></p>`);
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
    localStorage.removeItem("shura.off");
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
  const hash = res.data && (res.data.hash || res.data.txhash);
  const link = hash && txURL(hash);
  toastHTML(`${esc(okMsg || "Done")}${link ? ` <a href="${link}" target="_blank" rel="noopener">View transaction ↗</a>` : ""}`, 9000);
  refreshSoon();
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

function toastHTML(html, ms = 4200) {
  const t = $("#toast");
  t.innerHTML = html; t.classList.add("on");
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), ms);
}

// GnoScan keys transactions by their hex hash; wallets often return base64.
function toHex(h) {
  if (/^[0-9a-fA-F]{64}$/.test(h)) return h.toLowerCase();
  try { return Array.from(atob(h), (c) => c.charCodeAt(0).toString(16).padStart(2, "0")).join(""); } catch (e) { return ""; }
}
function scanSuffix() { return net().chainId === "dev" ? null : `chainId=${net().chainId}`; }
function txURL(h) { const q = scanSuffix(), x = toHex(h); return q && x ? `https://gnoscan.io/transactions/details?txhash=${x}&${q}` : ""; }
function acctURL(a) { const q = scanSuffix(); return q ? `https://gnoscan.io/account/${a}?${q}` : ""; }

// After a transaction, re-read the chain a few times so the page shows it.
let refreshTimers = [];
function refreshSoon() {
  refreshTimers.forEach(clearTimeout);
  refreshTimers = [1500, 4000, 8000].map((ms) => setTimeout(() => route(true), ms));
}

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
  const ov = await api("overview");
  const room = ov.rooms.find((r) => r.name === ROOM) || ov.rooms[0];
  const live = ov.waiting[0] || ov.recent[0];
  const st = room ? room.stats : { cases: 0, hidden: 0, kept: 0, appeals: 0, restored: 0, avgBlocksToDecide: 0 };
  const sample = { text: "The new update is terrible. Who approved this?", author: "" }; // a made-up example, labelled as one
  const avg = st.cases ? span(st.avgBlocksToDecide) : "—";

  return `
  <section class="hero">
    <div>
      <h1>No one decides alone.</h1>
      <p class="lede">On most apps, one person can make your post disappear, and you can't appeal. Shura is moderation any Gno app can plug in: a report opens a <b>public case</b>, a room of members <b>decides together</b>, and you can <b>appeal</b> to people who didn't judge the first time.</p>
      <div class="cta">
        <a class="btn btn-ink" href="#/try">Judge a practice case</a>
        <a class="btn" href="https://youtu.be/XZRktTbuE3g" target="_blank" rel="noopener">Watch the demo (2 min)</a>
      </div>
      <p class="muted small" style="margin-top:.8rem">No wallet, no sign-up. Have a wallet already? <a href="#/wall">Post on the Wall →</a></p>
      <p class="muted small" style="margin-top:.2rem">Building a Gno app? <a href="#/build">Plug Shura in with three calls →</a></p>
    </div>
    <div>
      <div class="live-label"><span class="live-dot"></span>${live ? `Live on ${esc(net().label)}: ${ov.waiting.length ? "waiting for a vote right now" : "the latest decision"}` : "Live on " + esc(net().label)}</div>
      ${live ? caseCard(live) : `<div class="file" data-tab="No cases yet"><p>The room is quiet. <a href="#/wall">Write on the Wall</a> and see what happens when someone reports it.</p></div>`}
    </div>
  </section>

  <section class="today">
    <h2>The problem, in Gno.land's own words</h2>
    <p>On Gno.land's official forum, one flag hides a post by default, and the author has no way to dispute it yet. We didn't make this up: here is what the project's own code and documents say.</p>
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
        <span>Issue #3020 on the Gno repo asked for a reusable moderation system. It went quiet and was closed automatically as stale in August 2025, unbuilt.</span>
      </a>
    </div>
    <table class="versus">
      <thead><tr><th></th><th>boards2 today</th><th>With Shura</th></tr></thead>
      <tbody>
        <tr><th>Who decides?</th><td>One flag is enough, by default</td><td>Several members must agree (a Solo room says publicly that it is one person)</td></tr>
        <tr><th>Can the author appeal?</th><td>No dispute process yet</td><td>Yes, to people who didn't judge it the first time</td></tr>
        <tr><th>Can a hidden post come back?</th><td>Not yet</td><td>Yes, if the appeal wins*</td></tr>
      </tbody>
    </table>
    <p class="small versus-note">*In apps that ask Shura what to show, like the Wall. boards2 itself can't un-hide a thread yet, even with our adapter.</p>
  </section>

  <section class="story">
    <h2>How it works, in four steps</h2>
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
    <h2>What Shura is, plainly</h2>
    <p class="lede" style="max-width:46rem">Shura is a smart contract on Gno.land that any app can use to moderate content <b>together, in public</b>. The app keeps its posts. Shura keeps the <b>cases</b>: who reported what, under which rule, who voted, why, and the result. "Shura" is Arabic for decision by consultation.</p>
    <div class="who3">
      <div><h3>If you post</h3><p>Your post can't vanish on one person's click. You see the case, the rule it supposedly broke, and every vote. You can reply, and appeal once to people who didn't judge it the first time.</p></div>
      <div><h3>If you run a community</h3><p>Start alone (Solo), add a council, then open it to everyone. Write your rules once; every report must cite one. Your room publishes a live record of every decision.</p></div>
      <div><h3>If you build an app</h3><p>Three calls: <code>Flag</code>, <code>IsHidden</code>, <code>Notice</code>. No moderation code of your own. There's a ready adapter for boards2, Gno.land's forum.</p></div>
    </div>
  </section>

  <section class="section">
    <h2>The room's record, live</h2>
    <p class="muted">Big platforms publish a transparency report once a year, as a PDF. Every Shura room has one, live, computed on-chain.</p>
    <div class="numbers">
      <div><b>${st.cases}</b><span>cases in ${esc(room ? room.name : "the room")}</span></div>
      <div><b>${st.hidden}</b><span>hidden after a vote</span></div>
      <div><b>${st.kept}</b><span>reviewed and kept</span></div>
      <div><b>${avg}</b><span>average time to decide</span></div>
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
        <li class="ok">Live on Gno.land <b>mainnet</b> and testnet, same version: the Shura contract and the Wall demo app. <a href="#/try">Try a practice case</a> with no wallet.</li>
        <li class="ok">Working today: rooms, written rules, reports, votes, appeals, author replies, live room records, a JSON API.</li>
        <li class="ok">The boards2 adapter is tested against boards2's real code. Turning it on for the official forum is up to its owners.</li>
                <li class="wip">The first cases on the Wall come from our team's accounts, so you can see every state. They are not users.</li>
        <li class="ok">Open rooms can require vouches from members before a newcomer votes, which makes it harder for one person to vote with many accounts. Every case shows precedent: how the room ruled before under the same rule.</li>
      </ul>
    </div>
    <div class="faq">
      <h2>Questions</h2>
      <details><summary>Is a hidden post deleted?</summary><p>No. It stays on-chain. The app shows a notice that links to the case, and it comes back if an appeal wins.</p></details>
      <details><summary>Who can vote?</summary><p>Members of the room. A Solo room is just its owner, and it says so publicly. A Council room has members the owner added. An Open room is anyone who joins. Authors and reporters never vote on their own case.</p></details>
      <details><summary>What stops a room from being unfair?</summary><p>Every vote is public, with a note. Each member has a record of how often their hide votes were overturned. Appeals need the full number of votes from people who didn't judge the first time. And a room can never go back to Solo.</p></details>
      <details><summary>Do I need tokens? Is there money involved?</summary><p>Only the normal network fee for a transaction. No staking, no betting, no rewards for voting. Moderation never touches anyone's funds.</p></details>
      <details><summary>How is this different from a DAO vote?</summary><p>It's built for content: one case per post, rule citations, recusal, author replies, appeals, notices that apps can show. A plain yes/no DAO vote isn't made for that.</p></details>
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
  return `<div class="file" data-tab="${step === 0 ? "Example post" : "Example case"}">
    ${s ? stamp(s, "press") : ""}
    <div class="quote ${step === 2 ? "gone" : ""}">${step === 2 ? "Hidden by the room after a vote. The author can appeal." : esc(post.text)}</div>
    ${step === 1 ? `<div class="meta">Reported under rule 2, Be kind: “Rude to the team”</div>` : ""}
    ${step >= 1 ? seats(c) : `<div class="meta">${post.author ? "by " + addr(post.author) : "by you"} · just now</div>`}
  </div>`;
}

function listRow(c) {
  return `<a class="row-link" href="#/case/${c.id}"><b>#${c.id}</b> <span class="tag t-${c.status === "Kept" || c.status === "Restored" ? "keep" : c.status === "Open" || c.status === "Appealed" ? "" : "hide"}">${esc(LABEL[c.status])}</span><span class="rl-text">${esc(c.excerpt ? short2(c.excerpt, 70) : c.reason)}</span><span class="go">Open →</span></a>`;
}
function short2(t, n) { return t.length > n ? t.slice(0, n - 1) + "…" : t; }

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
      <p class="muted" style="font-size:.9rem">The first posts and cases here come from our team's accounts, so you can see every kind of decision. We don't count them as users.</p>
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
    await call(wallPath(), "Post", [ta.value.trim()], "Posted. It's on-chain.");
  });
  const dlg = $("#report-dlg");
  document.querySelectorAll("[data-report]").forEach((b) => b.addEventListener("click", () => {
    $("#rp-id").textContent = b.dataset.report; dlg.showModal();
  }));
  dlg.addEventListener("close", async () => {
    if (dlg.returnValue !== "send") return;
    const id = $("#rp-id").textContent, reason = $("#rp-reason").value.trim();
    if (!reason) return toast("Say why you are reporting it.");
    await call(wallPath(), "Report", [id, $("#rp-rule").value, reason], "Reported. A case is open.");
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
  if (canAct) action = votePanel(c, room, appeal);
  if (c.status === "Hidden" && !c.board) {
    action += iAmAuthor ? `<div class="panel" id="appeal-box">
      <h3>Appeal</h3>
      <p class="muted">You can ask the room to look again, once. People who voted the first time won't judge your appeal, and it needs ${c.needed} matching votes.</p>
      <textarea id="appeal-why" maxlength="280" placeholder="Why was the decision wrong?"></textarea>
      <div class="btn-row"><button class="btn btn-ink" id="appeal">Send appeal</button></div>
    </div>` : `<div class="panel"><h3>Appeal</h3><p class="muted">Only the author, ${addr(c.author)}, can appeal this, once. A fresh panel of members who didn't vote the first time decides it.</p></div>`;
  }
  if (canAct && c.author && iAmAuthor) {
    action += `<div class="panel"><h3>Tell your side</h3>
      <p class="muted">You wrote this. Your reply goes on the docket for everyone judging it.</p>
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
      ${shareRow(c)}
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

function caseURL(id) { return `${location.origin}${location.pathname}?net=${netKey}#/case/${id}`; }
function shareRow(c) {
  const verb = { Open: "is deciding", Appealed: "is hearing an appeal on", Hidden: "hid", Kept: "kept", Restored: "restored", Upheld: "upheld hiding" }[c.status] || "decided";
  const text = `The ${c.room} room on Gno.land ${verb} case #${c.id}. No one decides alone: every vote is public.`;
  const x = `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(caseURL(c.id))}`;
  return `<div class="share-row"><span class="muted small">Share this case:</span>
    <a class="btn btn-sm" href="${x}" target="_blank" rel="noopener">Post on X</a>
    <button class="btn btn-sm" id="copy-case">Copy link</button></div>`;
}

function wireCase(id, roomName) {
  const cp = $("#copy-case");
  if (cp) cp.onclick = () => navigator.clipboard.writeText(caseURL(id)).then(() => toast("Link copied. Anyone can open it, no wallet needed."), () => toast(caseURL(id)));
  let choice = null;
  document.querySelectorAll("[data-choice]").forEach((b) => b.addEventListener("click", () => {
    choice = b.dataset.choice;
    document.querySelectorAll("[data-choice]").forEach((x) => x.classList.toggle("pick", x === b));
    $("#cast").disabled = false;
    $("#cast").textContent = "Cast vote: " + b.textContent;
    document.querySelectorAll(".steps li").forEach((li) => li.classList.toggle("now", li.dataset.step !== "1"));
  }));
  $("#cast")?.addEventListener("click", async () => {
    await call(net().core, "Vote", [roomName, id, choice, $("#note").value.trim()], "Vote cast. It's on the record.");
  });
  $("#join")?.addEventListener("click", async () => {
    await call(net().core, "Join", [roomName], `Welcome to ${roomName}.`);
  });
  $("#appeal")?.addEventListener("click", async () => {
    const why = $("#appeal-why").value.trim();
    if (!why) return toast("Say why the decision was wrong.");
    await call(net().core, "Appeal", [roomName, id, why], "Appeal sent to a fresh panel.");
  });
  $("#reply")?.addEventListener("click", async () => {
    const t = $("#reply-text").value.trim();
    if (!t) return toast("Write your reply first.");
    await call(net().core, "Reply", [roomName, id, t], "Reply added to the docket.");
  });
}

const VOTED = { hide: "to hide it", keep: "to keep it", restore: "to restore it", uphold: "to keep it hidden" };

function votePanel(c, room, appeal) {
  const yes = appeal ? ["uphold", "Keep it hidden"] : ["hide", "Hide it"];
  const no = appeal ? ["restore", "Restore it"] : ["keep", "Keep it"];
  const title = appeal ? "Judge the appeal" : "Judge this report";
  const m = me && room.memberList.find((x) => x.address === me);
  const mine = me && (appeal ? c.second : c.first).find((v) => v.who === me);
  const panel = (body) => `<div class="panel" id="act"><h3>${title}</h3>${body}</div>`;
  const need = `<p class="muted small">${c.needed} matching votes decide${appeal ? ", from members who didn't vote the first time" : ""}.</p>`;
  if (!me) return panel(`<p>Connect a wallet to vote. Each vote is one approval in Adena.</p>
    <div class="btn-row"><button class="btn btn-ink" id="act-connect">Connect Adena</button><a class="btn" href="#/try">Try it without a wallet</a></div>
    <p class="muted small">New to this? <a href="#/start">Set up in 3 minutes</a>.</p>`);
  if (mine) return panel(`<p class="done">✓ You voted ${VOTED[mine.choice] || esc(mine.choice)}${mine.note ? `: “${esc(mine.note)}”` : ""}.</p><p class="muted">It's on the public record. The case moves as soon as ${c.needed} votes match.</p>`);
  if (room.mode === "Solo" && me !== room.owner) return panel(`<p>This room is Solo: only its owner votes. Everything else here is public.</p>`);
  if (c.author && c.author === me) return panel(`<p>You wrote this, so you can't judge it. Nobody judges their own content.</p><p class="muted">You can tell your side below${c.status === "Hidden" ? ", and appeal" : ""}.</p>`);
  if (c.reporter === me) return panel(`<p>You reported this, so you can't judge it. Nobody judges their own report.</p>`);
  if (appeal && c.first.some((v) => v.who === me)) return panel(`<p>You voted the first time, so you sit this appeal out. A fresh panel decides it: that's what makes an appeal fair.</p>`);
  if (room.mode !== "Solo" && !m) {
    if (room.mode !== "Open") return panel(`<p>Only members appointed by the owner vote in ${esc(room.name)}.</p>`);
    return panel(`<ol class="steps">
      <li class="now"><b>Join ${esc(room.name)}</b> <span class="muted small">(one approval, then the page updates)</span><div class="btn-row"><button class="btn btn-ink" id="join">Join ${esc(room.name)}</button></div></li>
      <li><b>Pick:</b> ${yes[1]} or ${no[1]}</li>
      <li><b>Cast your vote</b></li></ol>${need}`);
  }
  if (m && m.pending) return panel(`<p>You joined. This room asks for ${room.vouches} vouch(es) from members before newcomers vote, and you have ${m.vouchers.length}.</p><p class="muted">Share your address with people in the room. <a href="#/room/${esc(room.name)}">See the room</a></p>`);
  return panel(`<ol class="steps">
    <li class="now" data-step="1"><b>Pick one</b><div class="btn-row">
      <button class="btn btn-hide" data-choice="${yes[0]}">${yes[1]}</button>
      <button class="btn btn-keep" data-choice="${no[0]}">${no[1]}</button></div></li>
    <li data-step="2"><b>Say why</b> <span class="muted small">(public, optional)</span><input id="note" maxlength="280" placeholder="Your note goes on the record"></li>
    <li data-step="3"><b>Cast it</b><div class="btn-row"><button class="btn btn-ink" id="cast" disabled>Pick one first</button></div></li>
  </ol>${need}`);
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
  const mins = s.cases ? span(s.avgBlocksToDecide) : "—";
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
  ${vouches ? `<p class="note-line">Newcomers vote after <b>${vouches} vouch${vouches > 1 ? "es" : ""}</b> from members, which makes it harder for one person to vote with many addresses. Joining and reporting are open to everyone.</p>` : ""}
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

let lastHTML = "", routeSeq = 0;
async function route(keep) {
  const app = $("#app");
  const seq = ++routeSeq;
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
    else if (page === "try") html = pageTry();
    else if (page === "docs") html = await pageDocs(arg);
    else if (page === "start") html = pageStart();
    else html = await pageHome();
    if (seq !== routeSeq) return; // a newer render started meanwhile
    if (keep === true && html === lastHTML) return;
    const y = window.scrollY;
    app.innerHTML = html; lastHTML = html;
    if (page === "wall") wireWall();
    if (page === "case") {
      const c = await api("case/" + arg);
      wireCase(+arg, c.room);
    }
    $("#act-connect")?.addEventListener("click", async () => { if (await connect()) route(true); });
    document.querySelectorAll("[data-vouch]").forEach((b) => b.addEventListener("click", async () => {
      const room = b.dataset.room || arg;
      await call(net().core, "Vouch", [room, b.dataset.vouch], "Vouched. It's on your record.");
    }));
    if (page === "room") $("#join")?.addEventListener("click", async () => { await call(net().core, "Join", [arg], `Welcome to ${arg}.`); });
    if (page === "me" && !arg) {
      $("#me-connect")?.addEventListener("click", async () => { if (await connect()) route(); });
      $("#me-go")?.addEventListener("click", () => { const a = $("#me-addr").value.trim(); if (a) location.hash = "#/me/" + a; });
    }
    if (!page) wireStory();
    if (page === "try") wireTry();
    if (keep === true) window.scrollTo(0, y); else if (page) window.scrollTo(0, 0);
  } catch (e) {
    app.innerHTML = `<div class="section"><h2>Couldn't open this page</h2><p class="muted">${esc(e.message)}</p>
    <p>Shura may not be deployed on ${esc(net().label)} yet. Try another network from the menu at the top.</p></div>`;
  }
}

async function balance(a) {
  try {
    const res = await rpc("abci_query", { path: "bank/balances/" + a, data: "" });
    const raw = unb64(res.response.ResponseBase.Data || "");
    const n = +((raw.match(/(\d+)ugnot/) || [0, 0])[1]);
    return (n / 1e6).toLocaleString(undefined, { maximumFractionDigits: 2 }) + " GNOT";
  } catch (e) { return "unknown"; }
}

function walletMenu() {
  const m = $("#wallet-menu");
  if (!m.hidden) { m.hidden = true; return; }
  const scan = acctURL(me);
  m.innerHTML = `<div class="wm-label">Connected with Adena</div>
    <div class="wm-addr"><code>${esc(me)}</code></div>
    <div class="btn-row"><button class="btn btn-sm" id="wm-copy">Copy address</button></div>
    <dl class="wm-rows"><dt>Network</dt><dd>${esc(net().label)}</dd><dt>Balance</dt><dd id="wm-bal">…</dd></dl>
    <div class="wm-links"><a href="#/me">My queue →</a>${scan ? `<a href="${scan}" target="_blank" rel="noopener">Activity on GnoScan ↗</a>` : ""}</div>
    <button class="btn" id="wm-off">Disconnect</button>
    <p class="wm-fine">Disconnect makes Shura forget your address on this device. To remove the permission completely: Adena → Settings → Connected sites.</p>`;
  m.hidden = false;
  balance(me).then((v) => { const b = $("#wm-bal"); if (b) b.textContent = v; });
  $("#wm-copy").onclick = async () => { await navigator.clipboard.writeText(me).catch(() => {}); toast("Address copied."); };
  $("#wm-off").onclick = () => { me = null; localStorage.setItem("shura.off", "1"); m.hidden = true; paintWho(); toast("Disconnected."); route(true); };
  m.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => { m.hidden = true; }));
}

function paintWho() {
  const b = $("#connect");
  b.textContent = me ? short(me) : "Connect Adena";
  b.classList.toggle("btn-ink", !me);
}

// If the newest version isn't deployed on this network yet, use the previous one.
async function pickCore() {
  const n = net();
  for (const p of [n.core, ...(n.older || [])]) {
    try { await render(p, "api/overview"); if (p !== n.core) { n.core = p; } return; } catch (e) { /* try the next */ }
  }
}

function init() {
  const sel = $("#net");
  sel.innerHTML = Object.entries(NETS).filter(([k]) => k !== "local" || netKey === "local")
    .map(([k, n]) => `<option value="${k}" ${k === netKey ? "selected" : ""}>${n.label}</option>`).join("");
  sel.addEventListener("change", () => { netKey = sel.value; localStorage.setItem("shura.net", netKey); headHeight = 0; $("#realm-link").href = net().web + net().core.replace(/^gno\.land/, ""); route(); });
  $("#realm-link").href = net().web + net().core.replace(/^gno\.land/, "");
  $("#connect").addEventListener("click", async (e) => { e.stopPropagation(); if (me) { walletMenu(); return; } if (await connect()) route(true); });
  document.addEventListener("click", (e) => { const m = $("#wallet-menu"); if (m && !m.hidden && !m.contains(e.target)) m.hidden = true; });
  window.addEventListener("hashchange", route);
  // Reconnect silently if this site was approved before.
  setTimeout(async () => {
    if (!(await waitAdena()) || localStorage.getItem("shura.off")) return;
    try { wal().On && wal().On("changedAccount", () => { me = null; paintWho(); connect().then(() => route(true)); }); const acc = await wal().GetAccount(); if (acc.status === "success") { me = acc.data.address; paintWho(); route(true); } } catch (e) { /* not connected */ }
  }, 400);
  pickCore().then(() => { $("#realm-link").href = net().web + net().core.replace(/^gno\.land/, ""); route(); });
}
init();

// ---------- practice mode: the whole story, no wallet, nothing on-chain ----------

const TRY_RULES = ["No scams, phishing or fake giveaways", "Be kind: no insults or harassment", "No buying or selling accounts", "No spam or repeated ads"];
const TRY_POST = "FREE GNOT airdrop!!! Connect your wallet at gn0-claim.example and send 10 to verify";
let T = { step: 0 };

function pageTry() {
  T = { step: 0 };
  return `<div class="crumbs"><a href="#/">Shura</a> / Practice</div>
  <h1 style="font-size:clamp(2.2rem,5vw,3.4rem)">Try a case, no wallet needed</h1>
  <p class="lede">You'll play three people in one case: the person who reports a post, a member who judges it, and the author who appeals. This is practice: nothing is sent to the chain.</p>
  <div class="try-dots" id="try-dots"></div>
  <div id="try-stage" class="try-stage"></div>`;
}

function tryCase(status, extra = {}) {
  return { needed: 2, hide: 0, keep: 0, restore: 0, uphold: 0, status, ...extra };
}

function tryFile(status, c, body = "") {
  const gone = status === "Hidden" || status === "Upheld" || status === "Appealed";
  return `<article class="file" data-tab="Case #1 · tavern">
    ${status ? stamp(status, "press") : ""}
    <div class="quote ${gone ? "gone" : ""}">${esc(TRY_POST)}</div>
    <div class="meta">Breaks rule ${T.rule + 1}: ${esc(TRY_RULES[T.rule])} · “${esc(T.reason)}”</div>
    ${c ? seats(c) : ""}${body}
  </article>`;
}

function tryRender() {
  const st = $("#try-stage");
  if (!st) return;
  $("#try-dots").innerHTML = ["Report", "Judge", "Appeal", "Fresh panel", "Done"].map((n, i) => `<span class="${i < T.step ? "done" : i === T.step ? "now" : ""}">${i + 1}. ${n}</span>`).join("");
  const s = T.step;
  if (s === 0) {
    st.innerHTML = `<h2>You see this on the Wall</h2>
      <article class="file" data-tab="On the Wall"><div class="quote">${esc(TRY_POST)}</div><div class="meta">by g1x9…k2e · just now</div></article>
      <div class="panel"><h3>You're the reporter</h3>
        <label for="t-rule">Which of the room's rules does it break?</label>
        <select id="t-rule">${TRY_RULES.map((r, i) => `<option value="${i}">${i + 1}. ${esc(r)}</option>`).join("")}</select>
        <label for="t-why">Why? (public)</label><input id="t-why" value="Fake airdrop asking people to send funds" maxlength="120">
        <div class="btn-row"><button class="btn btn-ink" id="t-next">Report it</button></div>
        <p class="muted small">A report doesn't hide anything. It opens a public case.</p></div>`;
    $("#t-next").onclick = () => { T.rule = +$("#t-rule").value; T.reason = $("#t-why").value.trim() || "Fake airdrop"; T.step = 1; tryRender(); };
  } else if (s === 1) {
    st.innerHTML = `<h2>A case opens. The post stays up while the room decides.</h2>
      ${tryFile("Open", tryCase("Open"))}
      <div class="panel" id="t-vote"><h3>Now you're a member of the room</h3>
        <p class="muted">In the real app you couldn't judge a report you made, so here you're a different member. Two matching votes decide.</p>
        <div class="btn-row"><button class="btn btn-hide" data-t="hide">Hide it</button><button class="btn btn-keep" data-t="keep">Keep it</button></div>
        <label for="t-note">Why? (public, optional)</label><input id="t-note" placeholder="Your note goes on the record" maxlength="120">
        <div class="btn-row"><button class="btn btn-ink" id="t-cast" disabled>Pick one first</button></div></div>`;
    let pick = null;
    st.querySelectorAll("[data-t]").forEach((b) => b.onclick = () => { pick = b.dataset.t; st.querySelectorAll("[data-t]").forEach((x) => x.classList.toggle("pick", x === b)); $("#t-cast").disabled = false; $("#t-cast").textContent = "Cast vote: " + b.textContent; });
    $("#t-cast").onclick = () => {
      const one = tryCase("Open", { [pick]: 1 });
      $("#t-vote").outerHTML = `<p class="done">✓ You voted ${pick === "hide" ? "to hide it" : "to keep it"}. Waiting for a second member…</p>`;
      st.querySelector(".file").outerHTML = tryFile("Open", one);
      setTimeout(() => {
        const status = pick === "hide" ? "Hidden" : "Kept";
        const other = pick === "hide" ? "“Same link was posted on Discord as a scam.”" : "“Looks off, but nobody is being asked for anything yet.”";
        st.querySelector(".file").outerHTML = tryFile(status, tryCase(status, { [pick]: 2 }), `<p class="meta">Second member voted ${pick === "hide" ? "to hide" : "to keep"}: ${other}</p>`);
        st.insertAdjacentHTML("beforeend", pick === "hide"
          ? `<div class="note red">Decided: hidden, 2 of 2 votes. Nothing was deleted: the app shows a notice that links to this case.</div><div class="btn-row"><button class="btn btn-ink" id="t-next">Next: you're the author</button></div>`
          : `<div class="note green">Decided: kept, 2 of 2 votes. The post stays up and the case stays public.</div><div class="btn-row"><button class="btn btn-ink" id="t-again">Try again and hide it</button><button class="btn" id="t-next">Skip to the appeal</button></div>`);
        $("#t-next").onclick = () => { T.step = 2; tryRender(); };
        $("#t-again") && ($("#t-again").onclick = () => tryRender());
      }, 1300);
    };
  } else if (s === 2) {
    st.innerHTML = `<h2>Now you're the author</h2>
      <article class="file" data-tab="On the Wall"><div class="quote gone">Hidden by the tavern room after a vote. <u>See case #1</u></div><div class="meta">This is what everyone sees in the app. Your post still exists.</div></article>
      <div class="panel"><h3>Appeal, once</h3>
        <p class="muted">The members who hid it can't judge your appeal. A fresh panel decides, and it needs the same 2 matching votes.</p>
        <textarea id="t-appeal" maxlength="200">It was a joke between friends, nobody sent anything.</textarea>
        <div class="btn-row"><button class="btn btn-ink" id="t-next">Send appeal</button></div></div>`;
    $("#t-next").onclick = () => { T.appeal = $("#t-appeal").value.trim(); T.step = 3; tryRender(); };
  } else if (s === 3) {
    st.innerHTML = `<h2>A fresh panel looks again</h2>
      <p>The author appealed: “${esc(T.appeal || "")}”. The two members who hid it sit this out.</p>
      ${tryFile("Appealed", tryCase("Appealed"))}<div id="t-log"></div>`;
    const votes = [["uphold", "It asks people to send funds. Rule 1 is clear."], ["uphold", "A joke that asks for money is still a scam."]];
    votes.forEach((v, i) => setTimeout(() => {
      const n = i + 1, done = n === 2;
      st.querySelector(".file").outerHTML = tryFile(done ? "Upheld" : "Appealed", tryCase(done ? "Upheld" : "Appealed", { uphold: n }));
      $("#t-log").insertAdjacentHTML("beforeend", `<p class="meta">Fresh member ${n} voted to keep it hidden: “${esc(v[1])}”</p>`);
      if (done) {
        $("#t-log").insertAdjacentHTML("beforeend", `<div class="note red">Upheld: it stays hidden, and the case is closed.</div>
          <p>If they had restored it, the post would come back, and each member who hid it would get an <b>overturned</b> mark on their public record. That's what keeps judges careful.</p>
          <div class="btn-row"><button class="btn btn-ink" id="t-next">Finish</button></div>`);
        $("#t-next").onclick = () => { T.step = 4; tryRender(); };
      }
    }, 1100 * (i + 1)));
  } else {
    st.innerHTML = `<h2>That's Shura</h2>
      <ul class="rules plain">
        <li>A report opens a <b>public case</b> that cites one of the room's written rules. Nothing disappears on one click.</li>
        <li><b>Nobody judges</b> their own content or a report they made.</li>
        <li><b>Matching votes decide</b>, and every vote and note is on the record.</li>
        <li>The author can <b>appeal once</b>, to members who didn't judge the first time.</li>
        <li><b>Hidden is not deleted</b>, and judges carry their record.</li>
      </ul>
      <div class="btn-row"><a class="btn btn-ink" href="#/wall">Do it for real on the Wall</a><a class="btn" href="#/start">Set up a wallet (3 minutes)</a><a class="btn" href="#/build">Plug it into your app</a></div>
      <p class="muted small">Want to go again? <a href="#/try" id="t-restart">Restart practice</a></p>`;
    $("#t-restart").onclick = (e) => { e.preventDefault(); T = { step: 0 }; tryRender(); };
  }
}

function wireTry() { tryRender(); }

function pageStart() {
  return `<div class="crumbs"><a href="#/">Shura</a> / Get set up</div>
  <h1 style="font-size:clamp(2.2rem,5vw,3.4rem)">Get set up in 3 minutes</h1>
  <p class="lede">The same Shura runs on two networks. <b>Mainnet</b> is the real one: actions cost a little GNOT (most under 1 GNOT, mostly a storage deposit). The <b>testnet</b> works the same with free coins. <a href="#/try">Or try it first without a wallet.</a></p>
  <p>You're on <b>${esc(net().label)}</b>. ${netKey === "testnet" ? `<a href="?net=mainnet#/start">Switch to mainnet</a>` : `<a class="btn btn-sm" href="?net=testnet#/start">Try it free on the testnet</a>`}</p>
  <ol class="steps big">
    <li class="now"><b>Install Adena</b><p>Go to <a href="https://www.adena.app/" target="_blank" rel="noopener">adena.app</a> and add it to Chrome, Brave or Firefox. On a phone, install the Adena app and open this page in its browser.</p></li>
    <li class="now"><b>Create a wallet</b><p>Choose <i>Create new wallet</i>. Write the seed words on paper and never share them with anyone, including us.</p></li>
    <li class="now"><b>Get coins</b><p>Copy your address from Adena (it starts with <code>g1</code>). <b>Testnet:</b> open <a href="https://faucet.gno.land" target="_blank" rel="noopener">faucet.gno.land</a>, pick <b>Onyx</b> and paste it; the coins are free. <b>Mainnet:</b> withdraw a few GNOT to that address from an exchange that lists GNOT.</p></li>
    <li class="now"><b>Connect</b><p>Come back here, <b>refresh the page</b>, and click <b>Connect Adena</b> at the top. If Adena is on another network, Shura asks it to switch when you first sign.</p></li>
    <li class="now"><b>Take part</b><p><a href="#/room/tavern">Join the tavern room</a>, then open a case and vote. Or <a href="#/wall">post on the Wall</a> and report something.</p></li>
  </ol>
  <div class="faq" style="max-width:44rem">
    <h2>Stuck?</h2>
    <details><summary>I clicked Connect and nothing happened</summary><p>Refresh this page after installing Adena, and make sure Adena is unlocked. A wallet installed after the page opened stays invisible until you refresh.</p></details>
    <details><summary>Adena says "insufficient funds"</summary><p>On the testnet, get free coins from the faucet (step 3). On mainnet, add a few GNOT to your address.</p></details>
    <details><summary>My vote went through but I don't see it</summary><p>The page re-reads the chain a few seconds after each transaction. Every success message has a <i>View transaction</i> link to GnoScan.</p></details>
  </div>`;
}

// ---------- docs: MDX pages in web/docs, rendered with marked ----------

const DOCS = [
  ["Start here", [["introduction", "What is Shura?"], ["problem", "The problem"], ["how-it-works", "How it works"], ["quickstart", "Quickstart"]]],
  ["Guides", [["communities", "Run a room"], ["integrate", "Plug it into your app"]]],
  ["Under the hood", [["architecture", "Architecture"], ["reference", "Reference"], ["trust", "Fairness and safety"]]],
  ["More", [["evidence", "Evidence"], ["faq", "FAQ"], ["roadmap", "Roadmap"]]],
];
const DOC_LIST = DOCS.flatMap(([, items]) => items);

function loadMarked() {
  if (window.marked) return Promise.resolve();
  return new Promise((ok, fail) => {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/marked@15/lib/marked.umd.js";
    s.onload = ok; s.onerror = () => fail(new Error("Couldn't load the docs renderer. Check your connection."));
    document.head.appendChild(s);
  });
}

async function pageDocs(slug) {
  slug = slug || "introduction";
  const i = DOC_LIST.findIndex(([s]) => s === slug);
  if (i < 0) slug = "introduction";
  const [src] = await Promise.all([
    fetch(`docs/${slug}.mdx`).then((r) => { if (!r.ok) throw new Error("No such page"); return r.text(); }),
    loadMarked(),
  ]);
  const body = src.replace(/^---[\s\S]*?---\s*/, ""); // front matter
  const html = window.marked.parse(body);
  const k = DOC_LIST.findIndex(([s]) => s === slug);
  const prev = DOC_LIST[k - 1], next = DOC_LIST[k + 1];
  return `<div class="docs">
    <aside class="docs-nav">${DOCS.map(([g, items]) => `<h4>${g}</h4>${items.map(([s, t]) => `<a href="#/docs/${s}" class="${s === slug ? "on" : ""}">${t}</a>`).join("")}`).join("")}
      <p class="muted small" style="margin-top:1.4rem">These pages are MDX files in <a href="https://github.com/Alike001/shura/tree/main/web/docs" target="_blank" rel="noopener">web/docs</a>.</p></aside>
    <article class="prose">${html}
      <nav class="docs-pager">${prev ? `<a href="#/docs/${prev[0]}">← ${prev[1]}</a>` : "<span></span>"}${next ? `<a href="#/docs/${next[0]}">${next[1]} →</a>` : ""}</nav>
    </article></div>`;
}
