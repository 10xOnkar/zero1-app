"use strict";
/* =====================================================================
   Operation AIR 1 — GATE 2027 (CS + DA) inside zerO1
   Same Google Sheet, four extra tabs (the Sheet stays the single source of truth):
     GATE Syllabus · GATE Log · GATE Mocks · GATE Settings
   Design rules: overlap first (shared CS+DA topics count for both papers),
   fit study into the real day (Calendar gaps), keep the screen minimal.
   Uses helpers from index.html: $, api, SBASE, tokenValid, signIn, toast,
   setStatus, bump, fmt, todayStr, ctx2d, drawBars, cfg, curTab.
   ===================================================================== */

const G_TABS = {
  syl:  { title: "GATE Syllabus", head: ["Paper","Subject","Topic","Status","Confidence","Minutes","Qs","Correct","Revisions","Last Studied","Next Revision"] },
  log:  { title: "GATE Log",      head: ["Date","Paper","Subject","Topic","Type","Minutes","Qs","Correct","Recall","Note"] },
  mock: { title: "GATE Mocks",    head: ["Date","Paper","Test","Marks","Max","Attempted","Correct","Wrong","Minutes","Weak Areas"] },
  set:  { title: "GATE Settings", head: ["Key","Value"] }
};
const G_INTERVALS = [1, 3, 7, 15, 30, 60, 90];          // spaced-revision ladder (days)
const G_W = { "Not Started":0, "Learning":.25, "Practising":.5, "Needs Improvement":.4, "Revision":.75, "Completed":1 };
const G_SCLS = { "Not Started":"s0", "Learning":"s1", "Practising":"s2", "Revision":"s3", "Completed":"s4", "Needs Improvement":"s5" };
const G_RANKS = ["Recruit","Cadet","Private","Lance Corporal","Corporal","Sergeant","Staff Sergeant","Lieutenant","Captain","Major","Lt Colonel","Colonel","Brigadier","General","Field Marshal"];
const G_DEFAULT_SET = [["CS exam date","2027-02-06"],["DA exam date","2027-02-07"],["Dates confirmed","no"],["Daily target hours","6"],["Study window","06:00-23:00"],["Auto-plan Calendar","yes"],["Prep start","2026-11-18"]];

/* Syllabus seed — matched to the official GATE 2027 CS and DA syllabi (IIT Madras, Jul 2026).
   Later official changes arrive through gate-info.json (checked weekly) and are applied to the Sheet once.
   p: CS | DA | BOTH (BOTH = studied once, counts for both papers). Row order = study priority.
   pool decides which daily mission block picks the topic. */
const G_SYL = [
  // ---- maths (weak flank) — shared parts first
  { p:"BOTH", s:"Linear Algebra", pool:"math", t:["Matrices, determinants & rank","Systems of linear equations & Gaussian elimination","Eigenvalues & eigenvectors","LU decomposition"] },
  { p:"BOTH", s:"Probability & Statistics", pool:"math", t:["Counting, axioms & events","Conditional probability & Bayes' theorem","Random variables (discrete & continuous)","Distributions: uniform, binomial, Poisson, exponential, normal","Mean, median, mode & standard deviation"] },
  { p:"BOTH", s:"Calculus", pool:"math", t:["Limits, continuity & differentiability","Maxima & minima"] },
  { p:"DA", s:"Linear Algebra", pool:"math", t:["Vector spaces, subspaces & linear independence","Projection, orthogonal, idempotent & partition matrices","Quadratic forms","Rank–nullity & projections","Singular value decomposition"] },
  { p:"DA", s:"Probability & Statistics", pool:"math", t:["Joint, marginal & conditional distributions","Conditional expectation & variance","Covariance & correlation","Bernoulli, standard normal, t & chi-squared; CDF & conditional PDF","Central limit theorem & confidence intervals","Hypothesis tests: z, t & chi-squared"] },
  { p:"DA", s:"Calculus", pool:"math", t:["Taylor series","Single-variable optimization"] },
  { p:"CS", s:"Calculus", pool:"math", t:["Mean value theorem","Integration"] },
  { p:"CS", s:"Discrete Mathematics", pool:"math", t:["Propositional & first-order logic","Sets, relations, functions, partial orders & lattices","Monoids & groups","Graphs: connectivity, matching, colouring","Combinatorics: counting, recurrences, generating functions"] },
  // ---- CS core — shared programming/DS/DBMS first
  { p:"BOTH", s:"Data Structures", pool:"cs", t:["Stacks & queues","Linked lists","Trees & binary search trees","Hashing & hash tables"] },
  { p:"BOTH", s:"Algorithms", pool:"cs", t:["Linear & binary search","Sorting: selection, bubble, insertion","Divide & conquer: merge sort, quicksort","Graph traversals (BFS / DFS)","Shortest paths"] },
  { p:"BOTH", s:"Databases", pool:"cs", t:["ER model","Relational algebra & tuple calculus","SQL","Integrity constraints & normal forms","File organization & indexing (B / B+ trees)"] },
  { p:"CS", s:"Programming in C", pool:"cs", t:["C: pointers, arrays, scope & parameter passing","Recursion"] },
  { p:"CS", s:"Data Structures", pool:"cs", t:["Arrays & binary heaps","Graphs: representation"] },
  { p:"CS", s:"Algorithms", pool:"cs", t:["Asymptotic time & space complexity","Greedy algorithms","Dynamic programming","Minimum spanning trees"] },
  { p:"CS", s:"Digital Logic", pool:"cs", t:["Boolean algebra & minimization","Combinational circuits","Sequential circuits","Number representation & computer arithmetic"] },
  { p:"CS", s:"Computer Organization", pool:"cs", t:["Machine instructions & addressing modes","ALU & control unit (hardwired, microprogrammed)","Instruction pipelining & hazards","Cache memory & mapping","Memory interfacing & hierarchy (performance)","I/O: interrupts & DMA"] },
  { p:"CS", s:"Operating Systems", pool:"cs", t:["System calls, processes & threads","IPC, concurrency & synchronization","Deadlock","CPU & I/O scheduling","Memory management & virtual memory","File systems"] },
  { p:"CS", s:"Databases", pool:"cs", t:["Transactions & concurrency control"] },
  { p:"CS", s:"Theory of Computation", pool:"cs", t:["Regular expressions & finite automata","Regular languages & pumping lemma","Context-free grammars & PDAs","Context-free languages","Turing machines & undecidability"] },
  { p:"CS", s:"Computer Networks", pool:"cs", t:["Principles of layering","Switching (circuit, packet, virtual circuit) & performance metrics","Data link: error detection, MAC, Ethernet","Routing: distance vector & link state","IPv4: fragmentation, CIDR, NAT","TCP: flow & congestion control, socket API","DNS & HTTP"] },
  { p:"CS", s:"Compiler Design", pool:"cs", t:["Lexical analysis","Parsing","Syntax-directed translation","Runtime environments","Intermediate code generation","Local optimisation","Data-flow analysis: constant propagation, liveness, CSE"] },
  // ---- DA core
  { p:"DA", s:"Algorithms", pool:"da", t:["Introduction to graph theory"] },
  { p:"DA", s:"Programming in Python", pool:"da", t:["Python: types, control flow & functions","Python: lists, dicts & code tracing"] },
  { p:"DA", s:"Machine Learning", pool:"da", t:["Simple & multiple linear regression","Ridge regression","Logistic regression","k-nearest neighbours","Naive Bayes classifier","Linear discriminant analysis","Support vector machines","Decision trees","Bias–variance & cross-validation (LOO, k-fold)","Multi-layer perceptron & feed-forward networks","Clustering: k-means / k-medoid","Hierarchical clustering (single / complete linkage)","Dimensionality reduction & PCA"] },
  { p:"DA", s:"Artificial Intelligence", pool:"da", t:["Uninformed search","Informed search","Adversarial search","Propositional & predicate logic","Conditional independence representation","Exact inference: variable elimination","Approximate inference: sampling"] },
  { p:"DA", s:"Databases", pool:"da", t:["Data transformation: normalization, discretization, sampling, compression","Warehouse modelling: multidimensional schemas","Concept hierarchies","Measures: categorization & computation"] },
  // ---- aptitude (both papers, 15 marks each)
  { p:"BOTH", s:"General Aptitude", pool:"apt", t:["Verbal aptitude","Quantitative aptitude","Analytical aptitude","Spatial aptitude"] }
];

let G = { cal:{ day:"", events:[], allDay:[], err:"", stamp:0 }, loaded:false, loading:false, stamp:0, tabsOk:false, syl:[], log:[], mocks:[], set:{}, setRows:[],
          paper: (localStorage.getItem("z1gpaper") || "CS"), open:{}, subjKeys:[], cur:null, curTitle:"" };

/* ---------- small helpers ---------- */
const gNum = v => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
const gKey = t => t.p + "|" + t.s + "|" + t.t;
const gH = m => { const h = m / 60; return (h >= 10 ? h.toFixed(0) : h.toFixed(1).replace(/\.0$/, "")) + "h"; };
const gPct = v => Math.round(100 * v) + "%";
function gEsc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c])); }
function gTag(p){ return '<span class="tag ' + p.toLowerCase() + '">' + (p === "BOTH" ? "CS+DA" : p) + '</span>'; }
function gNormDate(v){
  v = String(v || "").trim(); if (!v) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const d = new Date(v); return isNaN(d) ? "" : fmt(d);
}
function gAddDays(n, base){ const d = base ? new Date(base + "T00:00:00") : new Date(); d.setDate(d.getDate() + n); return fmt(d); }
function gDaysBetween(a, b){ return Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 864e5); }
function gTargetMin(){ return Math.round((gNum(G.set["Daily target hours"]) || 6) * 60); }
function gPoolOf(p, s){
  const d = G_SYL.find(x => x.p === p && x.s === s);
  if (d) return d.pool;
  if (/aptitude/i.test(s)) return "apt";
  return p === "DA" ? "da" : "cs";
}
function gFind(k){ return G.syl.find(t => gKey(t) === k) || null; }
function gStatus(t){
  if (!t.min && !t.qs) return "Not Started";
  const acc = t.qs ? t.cor / t.qs : 0;
  if (t.qs >= 10 && acc < 0.5) return "Needs Improvement";
  if (t.rev >= 3 && t.qs >= 20 && acc >= 0.7 && t.conf >= 4) return "Completed";   // learned + practised + revised
  if (t.rev >= 1 && t.qs >= 10) return "Revision";
  if (t.qs > 0) return "Practising";
  return "Learning";
}
function gInPaper(t, P){ return t.p === P || t.p === "BOTH"; }
function gProgress(P){
  const ts = G.syl.filter(t => gInPaper(t, P));
  return ts.length ? ts.reduce((a, t) => a + (G_W[t.status] || 0), 0) / ts.length : 0;
}
function gOverall(){ return (gProgress("CS") + gProgress("DA")) / 2; }
function gSplit(entries){
  let cs = 0, da = 0;
  entries.forEach(e => { if (e.p === "CS") cs += e.min; else if (e.p === "DA") da += e.min; else { cs += e.min / 2; da += e.min / 2; } });
  return { cs, da };
}
function gDue(){
  const d0 = todayStr();
  return G.syl.filter(t => t.next && t.next <= d0 && t.status !== "Not Started")
    .sort((a, b) => a.next < b.next ? -1 : a.next > b.next ? 1 : (a.conf || 0) - (b.conf || 0));
}
function gWeakList(){
  return G.syl.filter(t => t.status === "Needs Improvement" || (t.qs >= 5 && t.cor / t.qs < 0.7) || (t.min > 0 && t.conf && t.conf <= 2))
    .sort((a, b) => (a.qs ? a.cor / a.qs : .6) - (b.qs ? b.cor / b.qs : .6));
}
function gAccTxt(t){ return t.qs ? gPct(t.cor / t.qs) + " acc" : "no Qs yet"; }

/* ---------- sheet I/O ---------- */
const gRange = (k, a) => "'" + G_TABS[k].title + "'!" + a;
const gURL = (k, a) => SBASE() + "/values/" + encodeURIComponent(gRange(k, a));

function gSeedRows(){
  const rows = [];
  G_SYL.forEach(d => d.t.forEach(t => rows.push([d.p, d.s, t, "Not Started", "", 0, 0, 0, 0, "", ""])));
  return rows;
}
async function gEnsureTabs(){
  const meta = await api(SBASE() + "?fields=sheets.properties.title");
  const have = new Set((meta.sheets || []).map(s => s.properties.title));
  const missing = Object.keys(G_TABS).filter(k => !have.has(G_TABS[k].title));
  if (!missing.length) return;
  await api(SBASE() + ":batchUpdate", { method: "POST", body: JSON.stringify({ requests: missing.map(k => ({
    addSheet: { properties: { title: G_TABS[k].title, gridProperties: { frozenRowCount: 1 }, tabColor: { red: .49, green: .77, blue: 1 } } }
  })) }) });
  const data = missing.map(k => ({ range: gRange(k, "A1"),
    values: [G_TABS[k].head].concat(k === "syl" ? gSeedRows() : k === "set" ? G_DEFAULT_SET : []) }));
  await api(SBASE() + "/values:batchUpdate", { method: "POST", body: JSON.stringify({ valueInputOption: "RAW", data }) });
}
function gParse(syl, log, mock, set){
  G.syl = [];
  (syl || []).forEach((r, i) => {
    if (!r || !r[2] || String(r[3] || "").trim() === "Dropped") return;      // removed from the official syllabus
    let p = String(r[0] || "CS").trim().toUpperCase(); if (!["CS","DA","BOTH"].includes(p)) p = "CS";
    const t = { row: i + 2, p, s: String(r[1] || "Other").trim(), t: String(r[2]).trim(), conf: gNum(r[4]), min: gNum(r[5]), qs: gNum(r[6]),
                cor: gNum(r[7]), rev: gNum(r[8]), last: gNormDate(r[9]), next: gNormDate(r[10]) };
    t.pool = gPoolOf(t.p, t.s); t.status = gStatus(t);
    G.syl.push(t);
  });
  G.log = (log || []).filter(r => r && r[0]).map(r => ({ date: gNormDate(r[0]), p: String(r[1] || "").toUpperCase(), s: r[2] || "", t: r[3] || "",
    type: r[4] || "", min: gNum(r[5]), qs: gNum(r[6]), cor: gNum(r[7]), rating: r[8] || "", note: r[9] || "" }));
  G.mocks = (mock || []).filter(r => r && r[0]).map(r => ({ date: gNormDate(r[0]), p: String(r[1] || "CS").toUpperCase(), name: r[2] || "",
    marks: gNum(r[3]), max: gNum(r[4]) || 100, att: gNum(r[5]), cor: gNum(r[6]), wr: gNum(r[7]), min: gNum(r[8]), weak: r[9] || "" }))
    .sort((a, b) => a.date < b.date ? -1 : 1);
  G.setRows = (set || []).filter(r => r && r[0]).map(r => [r[0], r[1] || ""]);
  gApplySet();
}
function gApplySet(){
  G.set = {};
  G_DEFAULT_SET.forEach(r => G.set[r[0]] = r[1]);
  G.setRows.forEach(r => G.set[r[0]] = r[1]);
  G.set["CS exam date"] = gNormDate(G.set["CS exam date"]) || "2027-02-06";
  G.set["DA exam date"] = gNormDate(G.set["DA exam date"]) || "2027-02-07";
}
function gCacheSave(){ try{ localStorage.setItem("z1gate", JSON.stringify({ syl: G.syl, log: G.log, mocks: G.mocks, setRows: G.setRows })); }catch(e){} }
function gHydrate(){
  try{
    const c = JSON.parse(localStorage.getItem("z1gate") || "null");
    if (!c) return;
    G.syl = c.syl || []; G.log = c.log || []; G.mocks = c.mocks || []; G.setRows = c.setRows || [];
    gApplySet(); G.loaded = G.syl.length > 0;
  }catch(e){}
}
async function gateLoad(manual){
  if (!tokenValid() || !cfg.sheetId || G.loading) return;
  G.loading = true;
  try{
    if (!G.tabsOk){ await gEnsureTabs(); G.tabsOk = true; }
    const ranges = [["syl","A2:K2000"],["log","A2:J30000"],["mock","A2:J1000"],["set","A2:B60"]]
      .map(x => "ranges=" + encodeURIComponent(gRange(x[0], x[1]))).join("&");
    const js = await api(SBASE() + "/values:batchGet?" + ranges);
    const v = (js.valueRanges || []).map(r => r.values || []);
    gParse(v[0], v[1], v[2], v[3]);
    G.loaded = true; G.stamp = Date.now();
    await gCalLoad();
    gCacheSave();
    if (!G.info) await gInfoLoad();
    await gApplyInfo();
    gateRender(); gRenderStrip();
    if (gAuto()) gCalSync(true);
    if (manual) toast("AIR 1 data synced ↻");
  }catch(e){ if (manual) toast(e.message); else setStatus("⚠ AIR 1: " + e.message, true); }
  G.loading = false;
}
async function gPutTopic(t){
  t.status = gStatus(t);
  await api(gURL("syl", "A" + t.row + ":K" + t.row) + "?valueInputOption=RAW", { method: "PUT",
    body: JSON.stringify({ values: [[t.p, t.s, t.t, t.status, t.conf || "", t.min, t.qs, t.cor, t.rev, t.last, t.next]] }) });
}
async function gAppend(k, row){
  await api(gURL(k, "A1") + ":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS", { method: "POST", body: JSON.stringify({ values: [row] }) });
}

/* ---------- daily mission (overlap-first, adapts to yesterday) ---------- */
const gMKey = d => "z1gm-" + d;
function gReadMission(d){ try{ return JSON.parse(localStorage.getItem(gMKey(d)) || "null"); }catch(e){ return null; } }
function gItemDone(it, d){
  return G.log.some(l => l.date === d && (it.k === "weekly-test" ? l.type === "Test" : (l.p + "|" + l.s + "|" + l.t) === it.k));
}
function gTypeFor(t){
  if (t.status === "Not Started") return "Learn";
  if (t.status === "Learning") return t.min >= 150 ? "Practice" : "Learn";
  return "Practice";
}
function gPick(pool, used){
  const c = G.syl.filter(t => t.pool === pool && !used.has(gKey(t)) && t.status !== "Completed" && t.status !== "Revision");
  const active = s => ["Learning","Practising","Needs Improvement"].includes(s);
  // finish what is started; among equals, shared CS+DA topics first (one effort, two papers)
  return c.find(t => active(t.status) && t.p === "BOTH") || c.find(t => active(t.status))
      || c.find(t => t.status === "Not Started" && t.p === "BOTH") || c.find(t => t.status === "Not Started") || null;
}
function gWhy(t, base){ return base; }

/* ---------- rank-1 roadmap: the phase decides what each day's mission looks like ----------
   Counted back from your first paper (E). Cover → Drill → Mock → Taper. Rebuilt every day from your real
   progress, so the pace adapts: fall behind and blocks get shorter but more topics per day. */
const G_PHASES = [
  { id: "cover", name: "Cover",  icon: "📘", until: -28, goal: "Learn every topic once with its PYQs" },
  { id: "drill", name: "Drill",  icon: "🎯", until: -12, goal: "PYQs on every topic, subject tests Wed + Sun, fix weak spots" },
  { id: "mock",  name: "Mock",   icon: "🧪", until: -2,  goal: "Full mock every other day + analysis, revise weak areas" },
  { id: "taper", name: "Taper",  icon: "🧘", until: 0,   goal: "Formula sheets and light revision only, sleep well" }
];
function gFirstExam(){ return [G.set["CS exam date"], G.set["DA exam date"]].filter(Boolean).sort()[0] || "2027-02-06"; }
function gRoadmap(d0){
  d0 = d0 || todayStr();
  const E = gFirstExam(), left = gDaysBetween(d0, E);
  let i = G_PHASES.findIndex(ph => left > -ph.until);
  if (i < 0) i = G_PHASES.length - 1;
  const ph = G_PHASES[i], phaseEnd = gAddDays(ph.until, E), daysInPhase = Math.max(1, gDaysBetween(d0, phaseEnd));
  const real = G.syl.filter(t => t.pool !== "apt");
  const fresh = real.filter(t => t.status === "Not Started").length;
  const coverEnd = gAddDays(G_PHASES[0].until, E), coverDays = Math.max(1, gDaysBetween(d0, coverEnd));
  const pace = ph.id === "cover" ? fresh / coverDays : 0;
  // pace actually achieved: topics first studied in the last 7 days
  const first = {}; G.log.forEach(l => { const k = l.p + "|" + l.s + "|" + l.t; if (!first[k] || l.date < first[k]) first[k] = l.date; });
  const wk = gAddDays(-7, d0), done7 = Object.values(first).filter(d => d > wk && d <= d0).length;
  const dow = new Date(d0 + "T12:00:00").getDay();
  const test = ph.id === "cover" ? (dow === 0 ? 120 : 0)
             : ph.id === "drill" ? ((dow === 0 || dow === 3) ? (dow === 0 && gOverall() >= .35 ? 180 : 120) : 0)
             : ph.id === "mock"  ? (left % 2 === 0 ? 180 : 0) : 0;
  return { ...ph, idx: i, E, left, phaseEnd, daysInPhase, fresh, total: real.length, pace, perDay: Math.ceil(pace), done7, test };
}   // the yellow CS+DA tag already shows the overlap
function gBuildMission(keep){
  const d0 = todayStr();
  let target = gTargetMin(), note = "";
  const items = [], used = new Set();
  (keep || []).forEach(it => { items.push(it); used.add(it.k); });
  const add = (t, type, min, why, pri) => {
    if (!t || used.has(gKey(t))) return false;
    used.add(gKey(t));
    items.push({ k: gKey(t), p: t.p, s: t.s, t: t.t, type, min, why: gWhy(t, why), pri });
    return true;
  };
  if (!keep){
    const yd = gAddDays(-1), y = gReadMission(yd);
    if (y && y.items && y.items.length){
      const undone = y.items.filter(it => !gItemDone(it, yd));
      const ratio = 1 - undone.length / y.items.length;
      if (ratio < 0.5){ target = Math.round(target * 0.85 / 5) * 5; note = "Yesterday " + gPct(ratio) + " done — today's load cut 15%. Finish the list before adding more."; }
      undone.filter(it => it.k !== "weekly-test").slice(0, 2).forEach(it => {
        const t = gFind(it.k); if (t && t.status !== "Completed") add(t, it.type, Math.min(it.min, 90), "Carried over", 1);
      });
    }
  }
  const R = gRoadmap(d0), tag = R.icon + " " + R.name + ": ";
  if (R.id === "taper") target = Math.min(target, 180);
  if (R.test && !used.has("weekly-test")){
    used.add("weekly-test");
    const full = R.test >= 180;
    items.push({ k: "weekly-test", p: "BOTH", s: R.id === "mock" ? "Mock" : "Test",
                 t: full ? "Full-length mock (3 h, exam conditions) + analysis" : "Subject test on this week's topics + analysis",
                 type: "Test", min: R.test, why: tag + (R.id === "mock" ? "mock day" : "test day — measure, don't guess"), pri: 1 });
  }
  gDue().slice(0, R.id === "cover" ? 4 : 6).forEach(t => add(t, "Revise", 25, t.next < d0 ? "Overdue " + gDaysBetween(t.next, d0) + "d" : "Revision due", 1));
  const weakest = () => G.syl.filter(t => t.qs >= 5 && !used.has(gKey(t)) && t.cor / t.qs < 0.7).sort((a, b) => a.cor / a.qs - b.cor / b.qs)[0];
  if (R.id === "cover"){
    // block length follows the pace the roadmap needs: more topics left → shorter, more blocks
    const n = Math.max(3, Math.min(6, R.perDay)), L = Math.max(45, Math.min(150, Math.round(target * 0.75 / n / 5) * 5));
    const order = ["math", "cs", "da", "cs", "math", "da"];
    for (let i = 0; i < n; i++) add(gPick(order[i], used), null, L, tag + (order[i] === "math" ? "maths" : order[i].toUpperCase()) + " — " + n + " topics/day to finish by " + R.phaseEnd.slice(5), i < 3 ? 1 : 2);
    const w = weakest(); if (w) add(w, "Practice", 60, "Weak spot " + gPct(w.cor / w.qs), 1);
  } else if (R.id === "drill" || R.id === "mock"){
    const prac = G.syl.filter(t => t.pool !== "apt" && !used.has(gKey(t)) && ["Learning","Practising","Needs Improvement"].includes(t.status))
      .sort((a, b) => (a.qs ? a.cor / a.qs : 0) - (b.qs ? b.cor / b.qs : 0));
    const nP = R.id === "drill" ? 3 : 2;
    prac.slice(0, nP).forEach(t => add(t, "Practice", 60, tag + "PYQs " + (t.qs ? gPct(t.cor / t.qs) : "first set"), 1));
    for (const pool of ["math", "cs", "da"]){ const t = G.syl.find(x => x.pool === pool && x.status === "Not Started" && !used.has(gKey(x))); if (t) add(t, "Learn", 45, tag + "fast pass — not covered yet", 2); }
  } else {
    // taper: short recall passes on what you studied most and score worst on — no new topics
    G.syl.filter(t => t.min > 0 && t.pool !== "apt" && !used.has(gKey(t)))
      .sort((a, b) => (a.qs ? a.cor / a.qs : 1) - (b.qs ? b.cor / b.qs : 1)).slice(0, 4)
      .forEach(t => add(t, "Revise", 35, tag + "formula sheet + 10 PYQs", 2));
  }
  if (R.id !== "taper") add(gPick("apt", used), null, 30, "Aptitude — 15 marks in each paper", 3);
  if (G.cal.day === d0){
    const free = gFreeMin(false), cap = Math.max(60, Math.round(free * 0.85 / 5) * 5) + (keep || []).reduce((s, it) => s + it.min, 0);
    if (cap < target){ target = cap; note = (note ? note + " " : "") + "Calendar: " + gH(free) + " free in your study window → mission sized to " + gH(target) + "."; }
  }
  items.forEach(it => { if (!it.type){ const t = gFind(it.k); it.type = t ? gTypeFor(t) : "Learn"; } });
  // fill toward target: PYQs on running topics, then a second maths block, then next topics
  let sum = items.reduce((s, it) => s + it.min, 0);
  const running = G.syl.filter(t => !used.has(gKey(t)) && ["Learning","Practising","Revision"].includes(t.status));
  if (R.id === "taper") running.length = 0;        // taper: no new work, revision only
  while (sum < target - 40 && running.length){ const mm = Math.min(60, target - sum); if (add(running.shift(), "Practice", mm, "PYQ consolidation", 3)) sum += mm; }
  for (const pool of (R.id === "taper" ? [] : ["math","cs","da"])){
    if (sum >= target - 40) break;
    const t = gPick(pool, used); if (!t) continue;
    const mm = Math.min(90, target - sum);
    if (add(t, gTypeFor(t), mm, pool === "math" ? "Second maths block" : "Next topic", 3)) sum += mm;
  }
  if (sum > target){   // trim to target; a test / mock keeps its full exam length
    const fixedMin = items.filter(it => it.type === "Test" || (keep || []).includes(it)).reduce((s, it) => s + it.min, 0);
    const flex = sum - fixedMin, f = Math.max(0, target - fixedMin) / (flex || 1);
    items.forEach(it => { if (it.type !== "Test" && !(keep || []).includes(it)) it.min = Math.max(20, Math.round(it.min * f / 5) * 5); });
  }
  return { date: d0, items, note, target: gTargetMin() };
}
function gMission(){
  const d0 = todayStr();
  let m = gReadMission(d0);
  // Daily target changed since this mission was built (e.g. 10 h → 6 h): rebuild it once, keeping finished items.
  if (m && G.loaded && G.syl.length && m.target !== gTargetMin()){
    const keep = m.items.filter(it => gItemDone(it, d0));
    const nm = gBuildMission(keep); if (m.note) nm.note = m.note;
    m = nm; try{ localStorage.setItem(gMKey(d0), JSON.stringify(m)); }catch(e){}
  }
  const calReady = G.cal.day === d0 || !!G.cal.err || !tokenValid();
  if (!m && G.loaded && G.syl.length && calReady){ m = gBuildMission(null); try{ localStorage.setItem(gMKey(d0), JSON.stringify(m)); }catch(e){} }
  return m;
}
function gRebuild(){
  if (!G.loaded){ toast("Load your data first"); return; }
  const d0 = todayStr(), old = gReadMission(d0);
  const keep = old ? old.items.filter(it => gItemDone(it, d0)) : [];
  const m = gBuildMission(keep);
  if (old && old.note) m.note = old.note;
  try{ localStorage.setItem(gMKey(d0), JSON.stringify(m)); }catch(e){}
  gateRender(); gRenderStrip(); toast("Mission rebuilt from current data");
  if (gAuto()) gCalSync(true);
}
function gObjective(type){
  return { Learn: "Concepts from one standard source → short notes → 10 basic problems.",
           Practice: "25+ PYQs, timed. Log attempted / correct. One line per mistake.",
           Revise: "Recall on a blank page first, then 10 mixed PYQs.",
           Test: "Exam conditions, no pausing. Then analyse every wrong and skipped question." }[type] || "";
}
function gNextItem(){
  const m = gMission(); if (!m) return null;
  const d0 = todayStr();
  const i = m.items.findIndex(it => !gItemDone(it, d0));
  return i >= 0 ? { i, it: m.items[i] } : null;
}

/* ---------- XP, streak, badges ---------- */
function gXP(){
  let x = 0;
  G.log.forEach(l => { x += l.min + 2 * l.cor + (l.type === "Revise" ? 15 : 0); });
  return Math.round(x + 100 * G.mocks.length);
}
function gPerDay(){ const per = {}; G.log.forEach(l => per[l.date] = (per[l.date] || 0) + l.min); return per; }
function gStreakMin(){ return Math.round(gTargetMin() * 0.5); }        // a streak day = at least half the daily target
function gStreak(){
  const per = gPerDay(), need = gStreakMin();
  let d = todayStr(), s = 0;
  if (!(per[d] >= need)) d = gAddDays(-1);
  while (per[d] >= need){ s++; d = gAddDays(-1, d); }
  return s;
}
function gStreakState(){       // the ONE streak (same as the header pill): zerO1 day logged + half the GATE target
  const d0 = todayStr(), per = gPerDay(), need = gStreakMin(), today = per[d0] || 0;
  const c = gComboStreak(), left = Math.max(0, need - today);
  return { n: c.n, safe: c.ok(d0), left, need, todo: left ? gH(left) : "log today" };
}
function gBestStreak(){
  const per = gPerDay();
  let best = 0, cur = 0, prev = null;
  Object.keys(per).filter(d => per[d] >= gStreakMin()).sort().forEach(d => { cur = prev && gDaysBetween(prev, d) === 1 ? cur + 1 : 1; best = Math.max(best, cur); prev = d; });
  return best;
}
function gBadges(){
  const hrs = G.log.reduce((s, l) => s + l.min, 0) / 60, qs = G.log.reduce((s, l) => s + l.qs, 0);
  const st = gBestStreak(), mk = G.mocks.length, done = G.syl.filter(t => t.status === "Completed").length;
  return [["10 h",hrs,10],["50 h",hrs,50],["100 h",hrs,100],["250 h",hrs,250],["500 h",hrs,500],["1000 h",hrs,1000],
          ["7-day streak",st,7],["30-day streak",st,30],["100-day streak",st,100],
          ["100 Qs",qs,100],["1,000 Qs",qs,1000],["5,000 Qs",qs,5000],
          ["First mock",mk,1],["10 mocks",mk,10],["First topic done",done,1],["25 topics done",done,25]]
    .map(b => ({ n: b[0], v: b[1], g: b[2], ok: b[1] >= b[2] }));
}

/* ---------- weekly numbers ---------- */
function gWeek(off){
  const end = gAddDays(-off), start = gAddDays(-off - 6);
  const L = G.log.filter(l => l.date >= start && l.date <= end);
  const sum = f => L.reduce((s, l) => s + f(l), 0);
  const sp = gSplit(L), per = {};
  L.forEach(l => per[l.date] = (per[l.date] || 0) + l.min);
  return { start, end, min: sum(l => l.min), qs: sum(l => l.qs), cor: sum(l => l.cor), cs: sp.cs, da: sp.da,
           math: sum(l => gPoolOf(l.p, l.s) === "math" ? l.min : 0), shared: sum(l => l.p === "BOTH" ? l.min : 0),
           days: Object.values(per).filter(v => v >= gStreakMin()).length, rev: L.filter(l => l.type === "Revise").length,
           mocks: G.mocks.filter(m => m.date >= start && m.date <= end) };
}
function gOrders(W){
  const tgt = gTargetMin(), o = [], d0 = todayStr();
  const overdue = gDue().filter(t => t.next < d0).length;
  if (overdue > 3) o.push(overdue + " revisions overdue — clear them before any new topic.");
  if (W.min < 0.8 * 7 * tgt) o.push("Hours deficit " + gH(7 * tgt - W.min) + " this week. Put tomorrow's mission on Calendar tonight and protect those blocks.");
  if (W.min > 120 && W.math / W.min < 0.25) o.push("Maths got " + gPct(W.math / W.min) + " of study time — hold it at 25–30% until it stops being the weak flank.");
  if (W.min > 120 && W.shared / W.min < 0.25 && gOverall() < .5) o.push("Only " + gPct(W.shared / W.min) + " on shared CS+DA topics — they pay twice; front-load them.");
  if (W.qs >= 20 && W.cor / W.qs < 0.6) o.push("Accuracy " + gPct(W.cor / W.qs) + " — fewer new topics, more PYQs with a written mistake line.");
  if (W.min >= 600 && W.qs < 150) o.push("Too much theory: " + W.qs + " questions in " + gH(W.min) + ". Target 30+ PYQs per study day.");
  if (W.min > 120){ const csS = W.cs / W.min; if (csS < .3) o.push("CS is under-served (" + gPct(csS) + ")."); else if (csS > .7) o.push("DA is under-served (" + gPct(1 - csS) + ")."); }
  if (!o.length) o.push(W.min ? "On track. Hold the line — same hours, 10% more questions next week." : "No sessions logged this week. Start with today's first mission item.");
  return o;
}

/* ---------- render ---------- */
function gVisible(){ const el = $("#tab-gate"); return el && el.style.display !== "none"; }
function gateRender(){
  if (!gVisible()) return;
  gRenderHead(); gRenderChecklist(); gRenderMission(); gRenderCal(); gRenderRoad(); gRenderGoal(); gRenderOfficial(); gRenderSyl(); gRenderMocks(); gRenderWeek(); gFillSettings();
}
function gRenderHead(){
  const box = $("#g-head");
  if (!G.loaded){
    box.innerHTML = '<h2><span>Operation AIR 1 · GATE 2027</span></h2><div class="note">' +
      (tokenValid() ? "Setting up your GATE tabs in the Growth Log sheet…" : "Sign in (tap anywhere) to load your GATE syllabus.") + '</div>';
    return;
  }
  const d0 = todayStr(), tgt = gTargetMin();
  const csD = gDaysBetween(d0, G.set["CS exam date"]), daD = gDaysBetween(d0, G.set["DA exam date"]);
  const est = String(G.set["Dates confirmed"]).toLowerCase() !== "yes";
  const TL = G.log.filter(l => l.date === d0), tmin = TL.reduce((s, l) => s + l.min, 0), sp = gSplit(TL);
  const xp = gXP(), L = Math.floor(Math.sqrt(xp / 600)) + 1, rank = G_RANKS[Math.min(L - 1, G_RANKS.length - 1)];
  const cs = gProgress("CS"), da = gProgress("DA"), ss = gStreakState();
  const nx = gNextItem();
  const badges = gBadges(), got = badges.filter(b => b.ok), nextB = badges.filter(b => !b.ok).sort((a, b) => b.v / b.g - a.v / a.g)[0];
  const line = (lbl, v, txt, cls) => '<div class="gline"><span>' + lbl + '</span><div class="bar"><i class="' + (cls || "") + '" style="width:' + Math.min(100, 100 * v) + '%"></i></div><b>' + txt + '</b></div>';
  box.innerHTML =
    '<h2><span>Operation AIR 1 · GATE 2027</span><span class="chip up">Lv ' + L + ' · ' + rank + '</span></h2>' +
    '<div class="ghead"><div><div class="gbig">' + (csD >= 0 ? csD + '<span style="font-size:15px;font-weight:700;color:var(--mut)"> days</span>' : "Done") + '</div><div class="gsub">to GATE CS (' + gDM(G.set["CS exam date"]) + ') · DA ' + (daD >= 0 ? "in " + daD + " days (" + gDM(G.set["DA exam date"]) + ")" : "done") + (est ? ' · <span title="Set the official dates in ⚙︎ Settings → AIR 1">estimated dates</span>' : "") + '</div></div>' +
    '<div class="gright"><div class="gbig2">🔥 ' + ss.n + '</div><div class="gsub">' + (ss.safe ? "streak · today ✓" : "streak · " + ss.todo + " to keep it") + '</div></div></div>' +
    line("Today", tmin / tgt, gH(tmin) + " / " + gH(tgt), "y") +
    line("CS", cs, gPct(cs)) + line("DA", da, gPct(da), "p") +
    '<div class="gsub" style="margin-top:6px">Today CS ' + gH(sp.cs) + ' · DA ' + gH(sp.da) + ' · ' + xp.toLocaleString("en-IN") + ' XP</div>' +
    (nx ? '<div class="gnext" onclick="gOpenItem(' + nx.i + ')">▶ Now: ' + gEsc(nx.it.t) + ' <span>' + nx.it.type + ' · ' + nx.it.min + 'm</span></div>'
        : (gMission() ? '<div class="gnext ok">✓ Mission complete. Rest, or rebuild for more.</div>' : "")) +
    '<div class="gbadges">' + got.slice(-4).map(b => '<span class="chip up">🏅 ' + b.n + '</span>').join("") +
      (nextB ? '<span class="gsub">next badge: ' + nextB.n + ' (' + Math.floor(nextB.v) + '/' + nextB.g + ')</span>' : "") + '</div>';
}
function gRenderMission(){
  const box = $("#g-mission"), m = gMission();
  if (!m){ box.innerHTML = '<div class="note">' + (G.loaded ? "Reading today's calendar to size your mission…" : "Your mission is built from the syllabus once it loads.") + '</div>'; $("#g-mpill").textContent = "—"; return; }
  const d0 = todayStr(); let done = 0, mins = 0, dmins = 0;
  let html = m.note ? '<div class="gnote">' + gEsc(m.note) + '</div>' : "";
  m.items.forEach((it, i) => {
    const ok = gItemDone(it, d0); if (ok){ done++; dmins += it.min; } mins += it.min;
    html += '<div class="row' + (ok ? " done" : "") + '" onclick="gOpenItem(' + i + ')"><div class="cb">' + (ok ? "✓" : "") + '</div>' +
      '<div class="gmain"><label>' + gEsc(it.t) + '</label><div class="gsub">' + gTag(it.p) + ' ' + gItemCal(it, ok) + it.type + ' · ' + it.min + 'm · ' + gEsc(it.why) + '</div></div></div>';
  });
  const due = gDue().length;
  html += '<div class="gsub" style="margin-top:8px">' + gH(mins) + ' planned · ' + gH(dmins) + ' done' + (due ? ' · ' + due + ' revision' + (due > 1 ? "s" : "") + ' due' : "") + '</div>';
  $("#g-mpill").textContent = done + "/" + m.items.length;
  box.innerHTML = html;
}
function gRenderSyl(){
  const P = G.paper, box = $("#g-syl");
  $("#g-paper").querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.v === P));
  const ts = G.syl.filter(t => gInPaper(t, P));
  if (!ts.length){ box.innerHTML = '<div class="note">No topics loaded yet.</div>'; $("#g-spill").textContent = ""; return; }
  const groups = [], gi = {};
  ts.forEach(t => { if (!(t.s in gi)){ gi[t.s] = groups.length; groups.push({ s: t.s, ts: [] }); } groups[gi[t.s]].ts.push(t); });
  const comp = ts.filter(t => t.status === "Completed").length;
  $("#g-spill").textContent = P + " " + gPct(gProgress(P));
  G.subjKeys = [];
  let html = '<div class="gsub" style="margin-bottom:6px">' + comp + '/' + ts.length + ' topics completed · <span class="tag both">CS+DA</span> = shared, counts for both</div>';
  groups.forEach((g, i) => {
    const key = P + "|" + g.s; G.subjKeys.push(key);
    const pr = g.ts.reduce((a, t) => a + (G_W[t.status] || 0), 0) / g.ts.length;
    const shared = g.ts.filter(t => t.p === "BOTH").length;
    html += '<div class="subj" onclick="gToggleSubj(' + i + ')"><div class="subj-top"><span>' + (G.open[key] ? "▾ " : "▸ ") + gEsc(g.s) +
      (shared ? ' <span class="tag both">' + shared + ' shared</span>' : "") + '</span><b>' + gPct(pr) + '</b></div><div class="bar"><i style="width:' + 100 * pr + '%"></i></div></div>';
    if (G.open[key]) g.ts.forEach(t => {
      html += '<div class="row trow" onclick="gOpenTopic(' + G.syl.indexOf(t) + ')"><span class="sdot ' + G_SCLS[t.status] + '"></span><div class="gmain"><label>' + gEsc(t.t) +
        (t.p === "BOTH" ? ' <span class="tag both">CS+DA</span>' : "") + '</label><div class="gsub">' + t.status + (t.min ? ' · ' + gH(t.min) : "") +
        (t.qs ? ' · ' + gAccTxt(t) + ' (' + t.qs + ')' : "") + (t.rev ? ' · rev ' + t.rev : "") + (t.next ? ' · next ' + t.next.slice(5) : "") +
        (t.conf ? ' · conf ' + t.conf + '/5' : "") + '</div></div></div>';
    });
  });
  box.innerHTML = html;
}
function gRenderMocks(){
  const box = $("#g-mocks");
  const sum = P => {
    const ms = G.mocks.filter(m => m.p === P); if (!ms.length) return '<div class="goal-stat"><div class="v">—</div><div class="k">' + P + ' · no mocks</div></div>';
    const last = ms[ms.length - 1], best = Math.max(...ms.map(m => m.marks / m.max));
    const att = ms.reduce((s, m) => s + m.att, 0), cor = ms.reduce((s, m) => s + m.cor, 0);
    return '<div class="goal-stat"><div class="v">' + last.marks + '/' + last.max + '</div><div class="k">' + P + ' last · best ' + gPct(best) + ' · acc ' + (att ? gPct(cor / att) : "—") + '</div></div>';
  };
  let html = '<div class="goal-stats" style="margin-top:0">' + sum("CS") + sum("DA") + '</div><canvas id="g-cv-mock" style="margin-top:12px; height:130px"></canvas>';
  if (!G.mocks.length) html += '<div class="note" style="margin-top:6px">Record every mock here. Full-length mocks matter once ~35% of the syllabus is in revision (now ' + gPct(gOverall()) + ').</div>';
  G.mocks.slice(-6).reverse().forEach(m => {
    html += '<div class="row" style="cursor:default"><div class="gmain"><label>' + gTag(m.p) + ' ' + gEsc(m.name || "Mock") + ' — ' + m.marks + '/' + m.max + '</label><div class="gsub">' +
      m.date + ' · ' + m.att + ' attempted · ' + m.cor + ' ✓ · ' + m.wr + ' ✗' + (m.att ? ' · acc ' + gPct(m.cor / m.att) : "") + (m.min ? ' · ' + m.min + 'm' : "") +
      (m.weak ? '<br>Weak: ' + gEsc(m.weak) : "") + '</div></div></div>';
  });
  box.innerHTML = html;
  if ($("#g-mocks-d").open) gDrawMocks($("#g-cv-mock"));
}
function gDrawMocks(c){
  if (!c) return;
  const [x, w, h] = ctx2d(c);
  const S = { CS: G.mocks.filter(m => m.p === "CS"), DA: G.mocks.filter(m => m.p === "DA") };
  const n = Math.max(S.CS.length, S.DA.length);
  x.font = "10px -apple-system, sans-serif";
  if (!n){ x.fillStyle = "#5f5f6d"; x.textAlign = "center"; x.fillText("Score trend appears after your first mock", w / 2, h / 2); return; }
  const pad = { l: 26, r: 8, t: 8, b: 8 };
  const X = i => pad.l + (w - pad.l - pad.r) * (n === 1 ? .5 : i / (n - 1));
  const Y = v => h - pad.b - (h - pad.t - pad.b) * v / 100;
  x.strokeStyle = "#20283a"; x.lineWidth = 1; x.fillStyle = "#5f5f6d"; x.textAlign = "right";
  [0, 50, 100].forEach(v => { x.beginPath(); x.moveTo(pad.l, Y(v)); x.lineTo(w - pad.r, Y(v)); x.stroke(); x.fillText(String(v), pad.l - 5, Y(v) + 3); });
  [["CS", "#7cc4ff"], ["DA", "#ff9ec4"]].forEach(([p, col]) => {
    const s = S[p]; if (!s.length) return;
    const v = m => 100 * m.marks / (m.max || 100);
    x.strokeStyle = col; x.lineWidth = 2; x.beginPath();
    s.forEach((m, i) => { i ? x.lineTo(X(i), Y(v(m))) : x.moveTo(X(i), Y(v(m))); }); x.stroke();
    x.fillStyle = col; s.forEach((m, i) => { x.beginPath(); x.arc(X(i), Y(v(m)), 3, 0, 7); x.fill(); });
  });
}
function gRenderWeek(){
  const W = gWeek(0), P = gWeek(7), tgt = gTargetMin(), box = $("#g-week");
  $("#g-wpill").textContent = gH(W.min) + " / " + gH(7 * tgt);
  const dl = (a, b, f) => { if (!b && !a) return ""; const d = a - b; return '<span class="chip ' + (d >= 0 ? "up" : "down") + '">' + (d >= 0 ? "▲ " : "▼ ") + f(Math.abs(d)) + '</span>'; };
  const acc = W.qs ? W.cor / W.qs : 0, pacc = P.qs ? P.cor / P.qs : 0;
  const st = (v, k, d) => '<div class="goal-stat"><div class="v">' + v + ' ' + (d || "") + '</div><div class="k">' + k + '</div></div>';
  let html = '<div class="goal-stats" style="margin-top:0">' +
    st(gH(W.min), "Study hours vs last wk", dl(W.min, P.min, gH)) +
    st(gH(W.cs) + " · " + gH(W.da), "CS · DA split") +
    st(W.qs, "Questions", dl(W.qs, P.qs, v => v)) +
    st(W.qs ? gPct(acc) : "—", "Accuracy", W.qs && P.qs ? dl(Math.round(100 * acc), Math.round(100 * pacc), v => v + "pt") : "") +
    st(W.min ? gPct(W.math / W.min) : "—", "Maths share") +
    st(W.min ? gPct(W.shared / W.min) : "—", "Shared CS+DA share") +
    st(W.rev, "Revisions done") + st(W.days + "/7", "Days ≥ 1h") + '</div>' +
    '<div class="clbl" style="margin-top:14px">Last 14 days vs ' + gH(tgt) + ' target</div><canvas id="g-cv-days" style="height:100px"></canvas>';
  const weak = gWeakList().slice(0, 5);
  html += '<div class="clbl" style="margin-top:14px">Weak topics</div>' + (weak.length ? weak.map(t => '<div class="gsub">• ' + gEsc(t.t) + ' — ' + gAccTxt(t) + (t.conf ? ', conf ' + t.conf + '/5' : "") + '</div>').join("") : '<div class="gsub">None flagged yet (needs ≥ 5 logged questions on a topic).</div>');
  html += '<div class="clbl" style="margin-top:14px">Orders for next week</div>' + gOrders(W).map(o => '<div class="gsub">▸ ' + gEsc(o) + '</div>').join("");
  box.innerHTML = html;
  if ($("#g-week-d").open){
    const per = gPerDay(), vals = [];
    for (let i = 13; i >= 0; i--) vals.push(Math.min(1, (per[gAddDays(-i)] || 0) / tgt));
    drawBars($("#g-cv-days"), vals);
  }
}
function gFillSettings(){
  const setv = (id, v) => { const e = $(id); if (e && document.activeElement !== e) e.value = v; };
  setv("#g-set-cs", G.set["CS exam date"]); setv("#g-set-da", G.set["DA exam date"]);
  setv("#g-set-hrs", G.set["Daily target hours"]); setv("#g-set-win", G.set["Study window"]);
  gSegSet("g-set-auto", gAuto() ? "yes" : "no");
  gSegSet("g-set-conf", String(G.set["Dates confirmed"]).toLowerCase() === "yes" ? "yes" : "no");
}
/* one-line AIR 1 strip on the Today tab: study + work at one glance */
function gRenderStrip(){
  gRenderChecklist(); gRenderBadge();
  const el = $("#g-strip"); if (!el) return;
  if (!G.loaded){ el.style.display = "none"; return; }
  const d0 = todayStr(), tmin = G.log.filter(l => l.date === d0).reduce((s, l) => s + l.min, 0), nx = gNextItem();
  el.style.display = "";
  const nb = G.cal.events.filter(e => e.study && !e.done && e.e > new Date())[0];
  gNotifyCheck();
  el.innerHTML = '<b>🎖️ AIR 1</b> ' + gH(tmin) + ' / ' + gH(gTargetMin()) + (nb ? ' · next block ' + gHM(nb.s) : "") + (nx ? ' · ' + gEsc(nx.it.t) : ' · mission ✓');
}

/* ---------- AIR 1 daily non-negotiables (auto-ticked from what you log) ---------- */
function gChecklist(){
  const d0 = todayStr(), tgt = gTargetMin(), L = G.log.filter(l => l.date === d0);
  const sum = f => L.reduce((s, l) => s + f(l), 0);
  const mins = sum(l => l.min), qs = sum(l => l.qs), cor = sum(l => l.cor);
  const math = sum(l => gPoolOf(l.p, l.s) === "math" ? l.min : 0);
  const apt = sum(l => gPoolOf(l.p, l.s) === "apt" ? l.min : 0);
  const cs = L.some(l => l.p === "CS" || l.p === "BOTH"), da = L.some(l => l.p === "DA" || l.p === "BOTH");
  const due = gDue().length, m = gMission();
  const mDone = m ? m.items.filter(it => gItemDone(it, d0)).length : 0, mN = m ? m.items.length : 0;
  const mathGoal = Math.min(90, Math.round(tgt * 0.2));
  return [
    { n: "Study " + gH(Math.round(tgt * 0.9)) + "+", v: gH(mins), ok: mins >= tgt * 0.9 },
    { n: "Maths block " + mathGoal + "m+", v: math + "m", ok: math >= mathGoal },
    { n: "Both papers moved (CS + DA)", v: (cs ? "CS ✓" : "CS –") + " " + (da ? "DA ✓" : "DA –"), ok: cs && da },
    { n: "30+ PYQs solved", v: String(qs), ok: qs >= 30 },
    { n: "Accuracy 70%+ (on 10+ Qs)", v: qs ? gPct(cor / qs) : "—", ok: qs >= 10 && cor / qs >= 0.7 },
    { n: "Due revisions cleared", v: due ? due + " left" : "0 left", ok: due === 0 },
    { n: "Aptitude 20m+", v: apt + "m", ok: apt >= 20 },
    { n: "Mistakes written down", v: L.filter(l => l.note).length + " notes", ok: L.some(l => l.note) },
    { n: "Mission 100% complete", v: mDone + "/" + mN, ok: mN > 0 && mDone === mN }
  ];
}
function gRenderChecklist(){
  const boxes = [["#g-check", "#g-kpill"]];          // one place only: the AIR 1 tab
  if (!G.loaded) return;
  const ck = gChecklist(), ok = ck.filter(c => c.ok).length;
  const html = ck.map(c => '<div class="row' + (c.ok ? " done" : "") + '" style="cursor:default"><div class="cb">' + (c.ok ? "✓" : "") + '</div><label>' + gEsc(c.n) + '</label><span class="duechip' + (c.ok ? "" : " over") + '">' + gEsc(c.v) + '</span></div>').join("") +
    '<div class="gsub" style="margin-top:8px">Ticks itself from your AIR 1 logs. 9/9 every day is the AIR 1 standard.</div>';
  boxes.forEach(([b, p]) => { const e = $(b); if (e){ e.innerHTML = html; } const q = $(p); if (q) q.textContent = ok + "/" + ck.length; });
}

/* ---------- interactions ---------- */
function gateOpen(){
  if (!G.loaded) gHydrate();
  gateRender(); gRenderStrip();
  if (tokenValid() && Date.now() - G.stamp > 30000) gateLoad(false);
}
function gSetPaper(p){ G.paper = p; try{ localStorage.setItem("z1gpaper", p); }catch(e){} gRenderSyl(); }
function gToggleSubj(i){ const k = G.subjKeys[i]; G.open[k] = !G.open[k]; gRenderSyl(); }
function gSegSet(id, v){ const s = $("#" + id); if (!s) return; s.dataset.v = v || ""; s.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.v === v)); }
function gSegPick(b){ gSegSet(b.parentNode.id, b.dataset.v); if (b.parentNode.id === "gd-type") gTypeChanged(); }
function gTypeChanged(){ $("#gd-rate-box").style.display = ($("#gd-type").dataset.v === "Revise" && G.cur) ? "" : "none"; }
function gOpenItem(i){
  const m = gMission(); if (!m || !m.items[i]) return;
  const it = m.items[i];
  if (it.k === "weekly-test"){ gOpenLog(null, { type: "Test", min: it.min, title: it.t }); return; }
  const t = gFind(it.k);
  if (!t){ toast("Topic no longer in the syllabus — tap ↻ Rebuild"); return; }
  gOpenLog(t, { type: it.type, min: it.min });
}
function gOpenTopic(i){ const t = G.syl[i]; if (t) gOpenLog(t, {}); }
function gOpenLog(t, o){
  G.cur = t; G.curTitle = t ? t.t : (o.title || "Test");
  $("#gd-title").textContent = G.curTitle;
  $("#gd-sub").innerHTML = t ? gTag(t.p) + ' ' + gEsc(t.s) + ' · ' + t.status + (t.qs ? ' · ' + gAccTxt(t) : "") + (t.next ? ' · revise ' + t.next : "")
                             : "Log the test here; record full mocks under Mock Tests too.";
  gSegSet("gd-type", o.type || (t ? gTypeFor(t) : "Test"));
  $("#gd-min").value = o.min || ""; $("#gd-qs").value = ""; $("#gd-cor").value = ""; $("#gd-note").value = "";
  gSegSet("gd-conf", t && t.conf ? String(t.conf) : "");
  gSegSet("gd-rate", "");
  $("#gd-obj").textContent = gObjective(o.type || (t ? gTypeFor(t) : "Test"));
  gTypeChanged();
  $("#dlgGate").showModal();
}
async function gSaveLog(){
  const type = $("#gd-type").dataset.v || "Learn";
  const min = Math.round(gNum($("#gd-min").value)), qs = Math.round(gNum($("#gd-qs").value)), cor = Math.round(gNum($("#gd-cor").value));
  const conf = gNum($("#gd-conf").dataset.v), rating = $("#gd-rate").dataset.v || "", note = $("#gd-note").value.trim();
  if (min <= 0){ toast("Enter the minutes you actually studied"); return; }
  if (qs < 0 || cor < 0 || cor > qs){ toast("Correct can't be more than questions attempted"); return; }
  if (type === "Revise" && G.cur && !rating){ toast("Rate your recall — it sets the next revision date"); return; }
  if (!tokenValid()){ toast("Signing you in — your entry stays here, tap Save again"); signIn(); return; }
  const t = G.cur, d0 = todayStr(), btn = $("#gd-save");
  btn.disabled = true;
  try{
    const p = t ? t.p : "BOTH", s = t ? t.s : "Weekly test", name = t ? t.t : G.curTitle;
    await gAppend("log", [d0, p, s, name, type, min, qs, cor, rating, note]);
    G.log.push({ date: d0, p, s, t: name, type, min, qs, cor, rating, note });
    if (t){
      t.min += min; t.qs += qs; t.cor += cor; if (conf) t.conf = conf; t.last = d0;
      const step = () => G_INTERVALS[Math.min(t.rev, G_INTERVALS.length - 1)];
      if (type === "Revise"){
        if (rating === "Forgot"){ t.rev = 0; t.next = gAddDays(1); }
        else if (rating === "Hard"){ t.next = gAddDays(Math.max(1, Math.round(step() / 2))); }
        else { t.rev += rating === "Easy" ? 2 : 1; t.next = gAddDays(step()); }
      } else if (!t.next || t.next <= d0){
        t.next = gAddDays(1);                                  // first recall tomorrow, then 3-7-15-30-60-90
      }
      await gPutTopic(t);
    }
    gCacheSave(); bump("gateLog");
    $("#dlgGate").close(); gateRender(); gRenderStrip();
    if (gAuto()) gCalSync(true); else gCalMarkDone(t ? gKey(t) : "weekly-test");
    toast("Logged ✓ +" + (min + 2 * cor + (type === "Revise" ? 15 : 0)) + " XP");
  }catch(e){ toast(e.message); }
  btn.disabled = false;
}
function gOpenMock(){
  $("#gm-date").value = todayStr(); gSegSet("gm-paper", G.paper);
  ["#gm-name","#gm-marks","#gm-att","#gm-cor","#gm-wr","#gm-weak"].forEach(s => $(s).value = "");
  $("#gm-max").value = "100"; $("#gm-min").value = "180";
  $("#dlgMock").showModal();
}
async function gSaveMock(){
  const date = gNormDate($("#gm-date").value) || todayStr(), p = $("#gm-paper").dataset.v || "CS", name = $("#gm-name").value.trim() || "Mock";
  const marks = gNum($("#gm-marks").value), max = gNum($("#gm-max").value) || 100, cor = Math.round(gNum($("#gm-cor").value)), wr = Math.round(gNum($("#gm-wr").value));
  let att = Math.round(gNum($("#gm-att").value)); if (!att) att = cor + wr;
  const min = Math.round(gNum($("#gm-min").value)), weak = $("#gm-weak").value.trim();
  if ($("#gm-marks").value === ""){ toast("Enter the marks scored (after negative marking)"); return; }
  if (marks > max){ toast("Marks can't exceed the maximum"); return; }
  if (cor + wr > att){ toast("Correct + wrong can't exceed attempted"); return; }
  if (!tokenValid()){ toast("Signing you in — tap Save again after"); signIn(); return; }
  try{
    await gAppend("mock", [date, p, name, marks, max, att, cor, wr, min, weak]);
    G.mocks.push({ date, p, name, marks, max, att, cor, wr, min, weak });
    G.mocks.sort((a, b) => a.date < b.date ? -1 : 1);
    gCacheSave(); bump("gateMock");
    $("#dlgMock").close(); gateRender(); toast("Mock recorded ✓ +100 XP");
  }catch(e){ toast(e.message); }
}
async function gPutSettings(vals){
  const keys = G.setRows.map(r => r[0]);
  Object.keys(vals).forEach(k => { if (!keys.includes(k)) keys.push(k); });
  const merged = {}; G.setRows.forEach(r => merged[r[0]] = r[1]); Object.assign(merged, vals);
  const rows = keys.map(k => [k, merged[k] || ""]);
  await api(gURL("set", "A2:B" + (rows.length + 1)) + "?valueInputOption=RAW", { method: "PUT", body: JSON.stringify({ values: rows }) });
  G.setRows = rows; gApplySet(); gCacheSave();
}
async function gSaveSettings(){
  if (!tokenValid()){ toast("Signing you in — tap Save again after"); signIn(); return; }
  const win = $("#g-set-win").value.trim();
  if (win && !/^\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2}$/.test(win)){ toast("Study window format: 06:00-23:00"); return; }
  const vals = { "CS exam date": gNormDate($("#g-set-cs").value), "DA exam date": gNormDate($("#g-set-da").value),
                 "Dates confirmed": $("#g-set-conf").dataset.v === "yes" ? "yes" : "no",
                 "Daily target hours": String(Math.min(16, Math.max(1, gNum($("#g-set-hrs").value) || 6))),
                 "Study window": win || "06:00-23:00",
                 "Auto-plan Calendar": $("#g-set-auto").dataset.v === "no" ? "no" : "yes" };
  try{
    await gPutSettings(vals);
    gateRender(); gRenderStrip(); toast("AIR 1 settings saved ✓");
    if (gAuto()) gCalSync(true);
  }catch(e){ toast(e.message); }
}

/* ---------- two-way Google Calendar sync ----------
   Calendar → app: today's events are read on every load; the mission is sized to the free time,
                   each mission item shows its block time (or "missed"), the schedule card shows gaps.
   App → Calendar: logging a session marks its block ✅ (green); "Sync with Calendar" adds blocks for
                   unscheduled/missed items in free gaps and removes future blocks for items no longer in
                   today's mission. Blocks made by the app carry a private tag, so manual events are never touched. */
const G_CAL = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
const gHM = d => d.toTimeString().slice(0, 5);
function gWin(fromNow){
  const [ws, we] = String(G.set["Study window"] || "06:00-23:00").split("-").map(x => x.trim());
  const at = hm => { const [h, mi] = hm.split(":").map(Number); const d = new Date(); d.setHours(h, mi || 0, 0, 0); return d; };
  let s = at(ws);
  if (fromNow){ const n = new Date(); n.setSeconds(0, 0); n.setMinutes(Math.ceil((n.getMinutes() + 1) / 5) * 5); if (n > s) s = n; }
  return [s, at(we), ws, we];
}
function gGaps(busy, from, to){
  const gaps = []; let cur = from;
  busy.slice().sort((a, b) => a.s - b.s).forEach(b => {
    if (b.e <= cur || b.s >= to) { if (b.e > cur && b.s < to) cur = b.e; return; }
    if (b.s > cur) gaps.push([new Date(cur), new Date(Math.min(b.s, to))]);
    if (b.e > cur) cur = b.e;
  });
  if (cur < to) gaps.push([new Date(cur), new Date(to)]);
  return gaps;
}
const gGapMin = gaps => gaps.reduce((s, g) => s + Math.max(0, (g[1] - g[0]) / 6e4), 0);
function gFreeMin(includeStudy){
  const [s, e] = gWin(true); if (s >= e) return 0;
  return gGapMin(gGaps(G.cal.events.filter(x => !x.free && (includeStudy || !x.study)), s, e));
}
async function gCalLoad(){
  if (!tokenValid()) return;
  const s = new Date(); s.setHours(0, 0, 0, 0); const e = new Date(s); e.setDate(e.getDate() + 1);
  try{
    const js = await api(G_CAL + "?singleEvents=true&orderBy=startTime&maxResults=250&timeMin=" + encodeURIComponent(s.toISOString()) + "&timeMax=" + encodeURIComponent(e.toISOString()));
    const events = [], allDay = []; let missionEv = null;
    (js.items || []).forEach(x => {
      if (x.status === "cancelled") return;
      const title = x.summary || "(busy)";
      const pr = (x.extendedProperties && x.extendedProperties.private) || {};
      if (!x.start || !x.start.dateTime){
        if (pr.z1 === "mission" && pr.z1d === todayStr()) missionEv = { id: x.id, title, desc: x.description || "" };
        else allDay.push(title);
        return;
      }
      const k = pr.z1 === "gate" ? (pr.z1k || "") : "";
      events.push({ id: x.id, s: new Date(x.start.dateTime), e: new Date(x.end.dateTime), title, k,
        free: x.transparency === "transparent", study: !!k || /^(✅\s*)?(🎖️\s*)?GATE\b/i.test(title), done: /^✅/.test(title) });
    });
    G.cal = { day: todayStr(), events, allDay, missionEv, err: "", stamp: Date.now() };
  }catch(err){ G.cal = { day: "", events: [], allDay: [], err: err.message, stamp: Date.now() }; }
}
async function gCalRefresh(){ await gCalLoad(); gateRender(); gRenderStrip(); toast(G.cal.err ? G.cal.err : "Calendar read ↻"); }
function gItemCal(it, done){
  if (G.cal.day !== todayStr()) return "";
  const evs = G.cal.events.filter(e => e.k === it.k).sort((a, b) => a.s - b.s);
  if (!evs.length) return "";
  const now = new Date(), up = evs.find(e => e.e > now);
  if (done) return '<span class="cchip ok">📅 ' + gHM(evs[0].s) + '</span> ';
  if (up) return '<span class="cchip">📅 ' + gHM(up.s) + '</span> ';
  return '<span class="cchip miss">missed ' + gHM(evs[evs.length - 1].s) + '</span> ';
}
async function gCalMarkDone(k){
  if (!tokenValid() || G.cal.day !== todayStr()) return;
  for (const e of G.cal.events.filter(x => x.k === k && !x.done)){
    try{
      await api(G_CAL + "/" + encodeURIComponent(e.id), { method: "PATCH", body: JSON.stringify({ summary: "✅ " + e.title, colorId: "10" }) });
      e.title = "✅ " + e.title; e.done = true;
    }catch(err){}
  }
  gateRender();
}
function gShortTitle(e){
  if (!e.study) return e.title;
  const m = e.title.match(/^(✅\s*)?(?:🎖️\s*)?GATE\s*(?:CS\+DA|CS|DA)?\s*·?\s*(?:Learn|Practice|Revise|Test)?\s*—\s*(.+)$/);
  return m ? (m[1] ? "✅ " : "📘 ") + m[2] : e.title;
}
function gRenderCal(){
  const box = $("#g-cal"); if (!box) return;
  const pill = $("#g-cpill");
  if (G.cal.err){ box.innerHTML = '<div class="note">Calendar not readable: ' + gEsc(G.cal.err) + '</div>'; pill.textContent = "—"; return; }
  if (G.cal.day !== todayStr()){ box.innerHTML = '<div class="note">' + (tokenValid() ? "Reading today's Google Calendar…" : "Sign in to see today's Google Calendar here.") + '</div>'; pill.textContent = "—"; return; }
  const now = new Date(), [ws0, we0] = gWin(false);
  const evs = G.cal.events.slice().sort((a, b) => a.s - b.s);
  let html = G.cal.allDay.length ? '<div class="gsub" style="margin-bottom:6px">All day: ' + G.cal.allDay.map(gEsc).join(" · ") + '</div>' : "";
  // timeline: events plus free gaps (≥ 20 min, still ahead) inside the study window
  const rows = evs.map(e => ({ t: e.s, html: '<div class="crow' + (e.study ? " study" : "") + (e.done ? " done" : "") + (e.e <= now ? " past" : "") + (e.s <= now && e.e > now ? " now" : "") + '"><span class="ct">' + gHM(e.s) + '–' + gHM(e.e) + '</span><span class="cn">' + gEsc(gShortTitle(e)) + '</span></div>' }));
  const [fs, fe] = gWin(true);
  if (fs < fe) gGaps(G.cal.events.filter(x => !x.free), fs, fe).forEach(g => {
    const m = (g[1] - g[0]) / 6e4;
    if (m >= 20) rows.push({ t: g[0], html: '<div class="crow free"><span class="ct">' + gHM(g[0]) + '–' + gHM(g[1]) + '</span><span class="cn">Free · ' + gH(m) + '</span></div>' });
  });
  rows.sort((a, b) => a.t - b.t);
  html += rows.length ? rows.map(r => r.html).join("") : '<div class="note">Nothing on your calendar today.</div>';
  const studyPlanned = evs.filter(e => e.study).reduce((s, e) => s + (e.e - e.s) / 6e4, 0);
  pill.textContent = gH(gFreeMin(true)) + " free · " + gH(studyPlanned) + " study";
  box.innerHTML = html + '<div class="gsub" style="margin-top:8px">Study window ' + gHM(ws0) + '–' + gHM(we0) + ' · tap Sync after changing the mission or your day.</div>';
}
function gAuto(){ return String(G.set["Auto-plan Calendar"] || "yes").toLowerCase() !== "no"; }
/* One sync = make Calendar match today's mission, never double-booking:
   ✅ finished blocks · move blocks that clash with your events or were missed · remove blocks for dropped items ·
   place unscheduled items in free gaps only · keep the all-day "AIR 1 Mission" event current.
   silent = auto mode (on open, after logging, after rebuild): applies without asking, then says what changed. */
async function gCalSync(silent){
  const m = gMission(); if (!m){ if (!silent) toast("Load your data first"); return; }
  if (!tokenValid()){ if (!silent){ toast("Signing you in — tap again after"); signIn(); } return; }
  if (G.syncing) return;
  G.syncing = true;
  try{
    await gCalLoad();
    if (G.cal.err){ if (!silent) toast(G.cal.err); return; }
    const d0 = todayStr(), now = new Date(), inMission = new Set(m.items.map(i => i.k));
    const itemOf = k => m.items.find(i => i.k === k);
    const ov = (a, b) => a.s < b.e && b.s < a.e;
    const fixed = G.cal.events.filter(e => !e.free && !e.k);           // your own events never move
    const app = G.cal.events.filter(e => e.k).sort((a, b) => a.s - b.s);
    const doneEv = app.filter(e => !e.done && gItemDone({ k: e.k }, d0));
    const delEv = [], kept = []; let moved = 0, clashWith = "";
    app.forEach(e => {
      if (e.done || doneEv.includes(e)){ kept.push(e); return; }
      if (!inMission.has(e.k)){ if (e.s > now) delEv.push(e); else kept.push(e); return; }
      if (e.e <= now){ delEv.push(e); moved++; return; }                   // missed → re-place later today
      if (e.s > now){
        const clash = fixed.find(f => ov(f, e)) || kept.find(k => ov(k, e));
        if (clash){ delEv.push(e); moved++; clashWith = clashWith || clash.title; return; }
        // mission resized this block's minutes (e.g. target lowered): re-place it at the new length
        const it = itemOf(e.k), mine = app.filter(x => x.k === e.k && !x.done);
        const tot = mine.reduce((s, x) => s + (x.e - x.s) / 6e4, 0);
        if (it && mine.every(x => x.s > now) && Math.abs(tot - it.min) > 15){ delEv.push(e); moved++; return; }
      }
      kept.push(e);
    });
    const removed = delEv.length - moved;
    const todo = m.items.filter(it => !gItemDone(it, d0) && !kept.some(e => e.k === it.k && e.e > now));
    const [ws, we, wsT, weT] = gWin(true);
    const blocks = [], unplaced = [];
    if (ws < we){
      const gaps = gGaps(G.cal.events.filter(e => !e.free && !delEv.includes(e)), ws, we);
      let g = 0;
      todo.forEach(it => {
        let need = it.min, part = 1;
        while (need > 0 && g < gaps.length){
          const room = (gaps[g][1] - gaps[g][0]) / 6e4;
          if (room < 25){ g++; continue; }
          const len = Math.min(need, room), st = new Date(gaps[g][0]), en = new Date(st.getTime() + len * 6e4);
          blocks.push({ it, s: st, e: en, part: (need > len || part > 1) ? part : 0 });
          need -= len; part++;
          if (need < 20) need = 0;                                  // no tiny leftover blocks
          gaps[g][0] = new Date(en.getTime() + 10 * 6e4);          // 10-min break
        }
        if (need > 0) unplaced.push(it.t + " (" + Math.round(need) + "m)");
        const mine = blocks.filter(x => x.it === it);
        if (mine.length === 1) mine[0].part = 0;                  // single block → no "(part 1)" label
      });
    } else todo.forEach(it => unplaced.push(it.t));
    const changes = blocks.length + delEv.length + doneEv.length;
    if (!silent && changes){
      const lines = [];
      if (blocks.length) lines.push("• Add " + blocks.length + " study block(s) in free gaps, " + gHM(blocks[0].s) + " → " + gHM(blocks[blocks.length - 1].e));
      if (moved) lines.push("• Move " + moved + " block(s) that clash with your events or were missed");
      if (removed) lines.push("• Remove " + removed + " upcoming block(s) no longer in today's mission");
      if (doneEv.length) lines.push("• Mark " + doneEv.length + " finished block(s) ✅");
      if (unplaced.length) lines.push("\nWon't fit today: " + unplaced.join(", "));
      if (!confirm("Sync with Google Calendar? Nothing will overlap your events.\n\n" + lines.join("\n"))) return;
    }
    const title = it => "🎖️ GATE " + (it.p === "BOTH" ? "CS+DA" : it.p) + " · " + it.type + " — " + it.t;
    for (const e of delEv) await api(G_CAL + "/" + encodeURIComponent(e.id), { method: "DELETE" });
    for (const e of doneEv) await api(G_CAL + "/" + encodeURIComponent(e.id), { method: "PATCH", body: JSON.stringify({ summary: "✅ " + e.title, colorId: "10" }) });
    for (const b of blocks){
      await api(G_CAL, { method: "POST", body: JSON.stringify({
        summary: title(b.it) + (b.part ? " (part " + b.part + ")" : ""),
        description: b.it.s + " — " + gObjective(b.it.type) + "\nLog it in zerO1 → AIR 1 when done (the block turns ✅).",
        start: { dateTime: b.s.toISOString() }, end: { dateTime: b.e.toISOString() }, colorId: "9",
        extendedProperties: { private: { z1: "gate", z1k: b.it.k, z1d: d0 } },
        reminders: { useDefault: false, overrides: [{ method: "popup", minutes: 5 }] } }) });
    }
    await gCalLoad();
    await gUpsertMissionEvent();
    if (changes){
      bump("calBtn");
      const parts = [];
      if (blocks.length) parts.push("+" + blocks.length + " block" + (blocks.length > 1 ? "s" : ""));
      if (moved) parts.push(moved + " moved" + (clashWith ? " (clash: " + clashWith + ")" : ""));
      if (removed) parts.push(removed + " removed");
      if (doneEv.length) parts.push(doneEv.length + " ✅");
      toast("📅 Calendar " + (silent ? "auto-" : "") + "synced: " + parts.join(" · ") + (unplaced.length ? " · " + unplaced.length + " won't fit today" : ""), 4500);
    } else if (!silent) toast(unplaced.length ? "No free gap ≥ 25 min left in " + wsT + "–" + weT + " for: " + unplaced.join(", ") : "Calendar already matches your mission ✓", 4000);
  }catch(e){ if (!silent) toast(e.message); }
  finally{ G.syncing = false; gateRender(); gRenderStrip(); }
}
/* all-day "🎖️ AIR 1 Mission" event (shown as free, so it never blocks time) */
function gMissionText(){
  const m = gMission(), d0 = todayStr();
  const its = m ? m.items : [];
  const done = its.filter(it => gItemDone(it, d0)).length, mins = its.reduce((s, it) => s + it.min, 0);
  const when = it => { const ev = G.cal.events.filter(e => e.k === it.k).sort((a, b) => a.s - b.s)[0]; return ev ? gHM(ev.s) + " " : "      "; };
  const fits = it => { if (gItemDone(it, d0)) return ""; const evs = G.cal.events.filter(e => e.k === it.k); if (!evs.length) return "";
    const got = Math.round(evs.reduce((s, e) => s + (e.e - e.s) / 6e4, 0)); return got < it.min - 10 ? " (only " + got + "m fits today)" : ""; };
  const ck = gChecklist();
  const summary = "🎖️ AIR 1 Mission · " + done + "/" + its.length + " · " + gH(mins);
  const description = "Today's mission (zerO1 → AIR 1):\n" +
    its.map(it => (gItemDone(it, d0) ? "☑ " : "☐ ") + when(it) + (it.p === "BOTH" ? "CS+DA" : it.p) + " · " + it.type + " " + it.min + "m — " + it.t + fits(it)).join("\n") +
    "\n\nNon-negotiables " + ck.filter(c => c.ok).length + "/" + ck.length + ":\n" + ck.map(c => (c.ok ? "☑ " : "☐ ") + c.n + " (" + c.v + ")").join("\n") +
    "\n\nLog each session in zerO1 — its block turns ✅ and this list updates.";
  return { summary, description };
}
async function gUpsertMissionEvent(){
  if (!gMission() || G.cal.day !== todayStr()) return;
  const t = gMissionText(), me = G.cal.missionEv;
  if (me && me.title === t.summary && me.desc === t.description) return;
  const body = { summary: t.summary, description: t.description, transparency: "transparent", colorId: "9" };
  if (me){
    await api(G_CAL + "/" + encodeURIComponent(me.id), { method: "PATCH", body: JSON.stringify(body) });
    me.title = t.summary; me.desc = t.description;
  } else {
    const r = await api(G_CAL, { method: "POST", body: JSON.stringify(Object.assign(body, {
      start: { date: todayStr() }, end: { date: gAddDays(1) },
      extendedProperties: { private: { z1: "mission", z1d: todayStr() } } })) });
    G.cal.missionEv = { id: r.id, title: t.summary, desc: t.description };
  }
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden || curTab !== "gate" || !tokenValid() || Date.now() - G.cal.stamp < 60000) return;
  if (gAuto()) gCalSync(true); else gCalLoad().then(() => { gateRender(); gRenderStrip(); });
});

/* ---------- coach: brief Claude with real numbers ---------- */
function gBrief(q){
  const d0 = todayStr(), W = gWeek(0), P = gWeek(7), tgt = gTargetMin() / 60;
  const est = String(G.set["Dates confirmed"]).toLowerCase() !== "yes";
  const done = p => G.syl.filter(t => gInPaper(t, p) && t.status === "Completed").length + "/" + G.syl.filter(t => gInPaper(t, p)).length;
  const due = gDue(), overdue = due.filter(t => t.next < d0).length;
  const weak = gWeakList().slice(0, 6).map(t => t.t + " (" + (t.p === "BOTH" ? "CS+DA" : t.p) + ", " + gAccTxt(t) + (t.conf ? ", conf " + t.conf + "/5" : "") + ")").join("; ") || "none flagged yet";
  const mk = G.mocks.slice(-5).map(m => m.date + " " + m.p + " " + m.marks + "/" + m.max + ", " + m.att + " attempted, " + m.cor + " correct, " + m.wr + " wrong").join("; ") || "none yet";
  const m = gMission(), left = m ? m.items.filter(it => !gItemDone(it, d0)).map(it => it.type + " " + it.min + "m: " + it.t).join("; ") : "-";
  const acc = x => x.qs ? gPct(x.cor / x.qs) : "n/a";
  return [
    "MY zerO1 BRIEF — mentor, use these numbers. Be direct, work from my data, never invent official GATE facts; send me to gate2027.iitm.ac.in when unsure.",
    "About me: preparing GATE CS and GATE DA 2027, target AIR 1 in both. Started 18 Nov 2026, ~" + tgt + " h/day alongside my work. Maths is my weakest area; Python and ML intermediate. I want to exploit overlap between the two papers. When teaching: start simple, build to GATE level, give hints before full solutions.",
    "",
    "MY DATA (zerO1 app, " + d0 + "):",
    "- Days to exam: CS " + gDaysBetween(d0, G.set["CS exam date"]) + ", DA " + gDaysBetween(d0, G.set["DA exam date"]) + (est ? " (estimated dates)" : ""),
    "- Syllabus (weighted): CS " + gPct(gProgress("CS")) + ", DA " + gPct(gProgress("DA")) + ". Topics completed: CS " + done("CS") + ", DA " + done("DA") + ".",
    "- Last 7 days: " + gH(W.min) + " (target " + 7 * tgt + "h), CS " + gH(W.cs) + " / DA " + gH(W.da) + ", maths " + (W.min ? gPct(W.math / W.min) : "0%") + ", shared topics " + (W.min ? gPct(W.shared / W.min) : "0%") + ", " + W.qs + " questions at " + acc(W) + " accuracy, " + W.rev + " revisions.",
    "- Previous 7 days: " + gH(P.min) + ", " + P.qs + " questions at " + acc(P) + ".",
    "- Revision: " + due.length + " due, " + overdue + " overdue.",
    "- Weak topics: " + weak,
    "- Recent mocks: " + mk,
    "- Remaining mission today: " + left,
    "",
    "MY REQUEST: " + (q || "Review my status and give me clear orders for the next 24 hours.")
  ].join("\n");
}
const G_MENTOR_URL = "https://claude.ai/artifact/EMfMw2rhxLTq2uLFbgcPpv";   // AIR-1 Mentor page on claude.ai (set on deploy)
function gCoach(){
  if (!G.loaded){ toast("Load your data first"); return; }
  const text = gBrief($("#g-q").value.trim());
  const go = () => { toast("Brief copied — paste it into the Mentor", 3500); window.open(G_MENTOR_URL || "https://claude.ai/new", "_blank", "noopener"); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(go).catch(() => window.prompt("Copy this brief:", text));
  else window.prompt("Copy this brief:", text);
}


/* ---------- official GATE 2027 info ----------
   gate-info.json sits next to the app and is refreshed weekly by a Claude scheduled task that reads
   gate2027.iitm.ac.in. The app shows its dates and notices, and applies its syllabus changes and the
   paper-wise exam dates to your Sheet once (your progress on a renamed topic is kept). */
G.info = null;
async function gInfoLoad(){
  try{
    const r = await fetch("./gate-info.json", { cache: "no-cache" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    G.info = await r.json();
    try{ localStorage.setItem("z1ginfo", JSON.stringify(G.info)); }catch(e){}
  }catch(e){
    try{ G.info = JSON.parse(localStorage.getItem("z1ginfo") || "null"); }catch(_){ G.info = null; }
  }
}
async function gApplyInfo(){
  const I = G.info;
  if (!I || !G.loaded || !tokenValid()) return;
  const msgs = [], vals = {}, S = I.syllabus || {}, E = I.exam || {};
  try{
    if (S.version && String(G.set["Syllabus version"] || "") !== S.version){
      const ren = {};
      for (const [p, s, o, n] of (S.rename || [])){
        const t = G.syl.find(x => x.p === p && x.s === s && x.t === o);
        if (!t || G.syl.some(x => x.p === p && x.s === s && x.t === n)) continue;
        ren[gKey(t)] = p + "|" + s + "|" + n; t.t = n; await gPutTopic(t);
      }
      const adds = (S.add || []).filter(([p, s, t]) => !G.syl.some(x => x.p === p && x.s === s && x.t === t));
      if (adds.length){
        const res = await api(gURL("syl", "A1") + ":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS",
          { method: "POST", body: JSON.stringify({ values: adds.map(([p, s, t]) => [p, s, t, "Not Started", "", 0, 0, 0, 0, "", ""]) }) });
        const m = /![A-Z]+(\d+)/.exec((res.updates || {}).updatedRange || ""); let row = m ? +m[1] : 0;
        adds.forEach(([p, s, t]) => { const o = { row: row ? row++ : 0, p, s, t, conf: 0, min: 0, qs: 0, cor: 0, rev: 0, last: "", next: "" };
          o.pool = gPoolOf(p, s); o.status = gStatus(o); G.syl.push(o); });
      }
      let dropped = 0;
      for (const [p, s, t] of (S.drop || [])){
        const x = G.syl.find(y => y.p === p && y.s === s && y.t === t); if (!x) continue;
        await api(gURL("syl", "D" + x.row) + "?valueInputOption=RAW", { method: "PUT", body: JSON.stringify({ values: [["Dropped"]] }) });
        G.syl = G.syl.filter(y => y !== x); dropped++;
      }
      // keep today's (and yesterday's) mission pointing at the renamed topics
      [todayStr(), gAddDays(-1)].forEach(d => { const mm = gReadMission(d); if (!mm) return; let ch = false;
        mm.items.forEach(it => { if (ren[it.k]){ it.k = ren[it.k]; it.t = it.k.split("|")[2]; ch = true; } });
        mm.items = mm.items.filter(it => it.k === "weekly-test" || gFind(it.k));
        if (ch || dropped) try{ localStorage.setItem(gMKey(d), JSON.stringify(mm)); }catch(e){} });
      const nR = Object.keys(ren).length;
      if (nR || adds.length || dropped) msgs.push("Syllabus updated to GATE 2027 (" + [nR && nR + " renamed", adds.length && adds.length + " added", dropped && dropped + " removed"].filter(Boolean).join(", ") + ")");
      if (!G.set["Syllabus version"] && String(G.set["Daily target hours"]) === "10") vals["Daily target hours"] = "6";   // one-time: your 6 h decision
      vals["Syllabus version"] = S.version;
    }
    const conf = String(G.set["Dates confirmed"]).toLowerCase() === "yes";
    if (!conf && E.paperScheduleOut && (E.csDate || E.daDate)){
      if (E.csDate) vals["CS exam date"] = E.csDate;
      if (E.daDate) vals["DA exam date"] = E.daDate;
      if (E.csDate && E.daDate) vals["Dates confirmed"] = "yes";
      msgs.push("Official exam dates: CS " + (E.csDate || "TBA") + " · DA " + (E.daDate || "TBA"));
    }
    if (Object.keys(vals).length) await gPutSettings(vals);
    msgs.forEach((t, i) => gNotify("info-" + (S.version || "") + "-" + i + "-" + t.length, "📢", t, "Applied automatically from the official GATE 2027 site."));
    gCacheSave();
  }catch(e){ setStatus("⚠ GATE update: " + e.message, true); }
}
function gDM(d){ if (!d) return "—"; const x = new Date(d + "T12:00:00"); return x.getDate() + " " + ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][x.getMonth()]; }

/* ---------- Dashboard: the goal at a glance (the streak pill opens this) ---------- */
function gRenderGoal(){
  const card = $("#g-goal-card"), box = $("#g-goal"); if (!card || !box) return;
  card.style.display = G.loaded ? "" : "none";
  if (!G.loaded) return;
  const d0 = todayStr(), tgt = gTargetMin(), R = gRoadmap(d0), ss = gStreakState(), best = Math.max(gBestStreak(), ss.n);
  const days = []; for (let i = 6; i >= 0; i--) days.push(gAddDays(-i, d0));
  const per = gPerDay(), wk = days.reduce((s, d) => s + (per[d] || 0), 0);
  const L7 = G.log.filter(l => days.includes(l.date)), qs = L7.reduce((s, l) => s + l.qs, 0), cor = L7.reduce((s, l) => s + l.cor, 0);
  let planned = 0, done = 0;
  days.forEach(d => { const m = gReadMission(d); if (m && m.items){ planned += m.items.length; done += m.items.filter(it => gItemDone(it, d)).length; } });
  const real = G.syl.filter(t => t.pool !== "apt"), started = real.filter(t => t.status !== "Not Started").length;
  const cs = gProgress("CS"), da = gProgress("DA");
  const line = (lbl, v, txt, cls) => '<div class="gline"><span>' + lbl + '</span><div class="bar"><i class="' + (cls || "") + '" style="width:' + Math.max(0, Math.min(100, 100 * v)) + '%"></i></div><b>' + txt + '</b></div>';
  const verdict = R.id === "cover"
    ? (R.done7 / 7 >= R.pace - 0.05 ? '<b style="color:var(--green)">On pace</b>' : '<b style="color:var(--pink)">Behind pace</b>') + ' — need ' + R.pace.toFixed(1) + ' new topics/day, doing ' + (R.done7 / 7).toFixed(1) + '/day'
    : R.icon + " " + R.name + " phase · " + R.daysInPhase + " days left in it";
  $("#g-gpill").textContent = R.left >= 0 ? R.left + " days to go" : "exam done";
  box.innerHTML =
    '<div class="ghead"><div><div class="gbig">🔥 ' + ss.n + '<span style="font-size:15px;font-weight:700;color:var(--mut)"> day streak</span></div>' +
      '<div class="gsub">' + (ss.safe ? "today secured ✓" : "today: " + ss.todo + " to keep it") + ' · best ' + best + '</div></div>' +
    '<div class="gright"><div class="gbig2">' + R.icon + ' ' + R.name + '</div><div class="gsub">roadmap phase</div></div></div>' +
    '<div class="gsub" style="margin:0 0 10px;font-size:12.5px">' + verdict + '</div>' +
    line("Syllabus", real.length ? started / real.length : 0, started + "/" + real.length, "y") +
    line("CS ready", cs, gPct(cs)) + line("DA ready", da, gPct(da), "p") +
    line("This week", wk / (tgt * 7), gH(wk) + " / " + gH(tgt * 7), "y") +
    line("Plan done", planned ? done / planned : 0, planned ? done + "/" + planned : "—") +
    line("Accuracy", qs ? cor / qs : 0, qs ? gPct(cor / qs) : "—", "p") +
    '<div class="gsub" style="margin-top:8px">Last 7 days. "Plan done" = mission items you finished — the efficiency number. Accuracy target: 70%+.</div>';
}
function gRenderRoad(){
  const box = $("#g-road"); if (!box) return;
  if (!G.loaded){ box.innerHTML = '<div class="note">Your roadmap appears once AIR 1 data loads.</div>'; return; }
  const R = gRoadmap(), d0 = todayStr(), pill = $("#g-rpill");
  if (pill){ pill.textContent = R.icon + " " + R.name + " · " + R.daysInPhase + "d left"; }
  let start = null;
  const rows = G_PHASES.map((ph, i) => {
    const end = gAddDays(ph.until, R.E), from = i ? gAddDays(G_PHASES[i - 1].until, R.E) : d0;
    const cls = i < R.idx ? "past" : i === R.idx ? "on" : "";
    return '<div class="ph ' + cls + '"><span class="nic">' + ph.icon + '</span><div><label>' + ph.name + ' · ' + (i ? from.slice(5) : "now") + ' → ' + end.slice(5) + '</label>' +
      '<div class="gsub">' + gEsc(ph.goal) + '</div></div></div>';
  }).join("");
  let pace = "";
  if (R.id === "cover"){
    const need = R.pace, got = R.done7 / 7, ok = got >= need - 0.05;
    pace = '<div class="gsub" style="margin-top:8px;font-size:12.5px"><b style="color:' + (ok ? "var(--green)" : "var(--pink)") + '">' + (ok ? "On pace" : "Behind pace") + '</b> — ' +
      R.fresh + ' of ' + R.total + ' topics not started; ' + need.toFixed(1) + '/day needed to finish Cover by ' + R.phaseEnd.slice(5) +
      '. Last 7 days: ' + got.toFixed(1) + '/day. Today\'s mission is sized to ' + Math.max(3, Math.min(6, R.perDay)) + ' new topics.</div>';
  } else {
    pace = '<div class="gsub" style="margin-top:8px;font-size:12.5px">' + R.left + ' days to your first paper (' + R.E.slice(5) + '). ' + (R.test ? "Today is a " + (R.test >= 180 ? "full mock" : "test") + " day." : "") + '</div>';
  }
  box.innerHTML = rows + pace + '<div class="note" style="margin-top:6px">Rebuilt every morning from your logs, so the plan tightens when you fall behind.</div>';
}
function gRenderOfficial(){
  const box = $("#g-off"); if (!box) return;
  const I = G.info;
  if (!I){ box.innerHTML = '<div class="note">Official GATE 2027 info loads with your data.</div>'; return; }
  const d0 = todayStr(), E = I.exam || {};
  const dates = (I.dates || []).map(x => {
    const n = x.date ? gDaysBetween(d0, x.date) : null, past = n !== null && n < 0;
    return '<div class="row' + (past ? " done" : "") + '" style="cursor:default"><div class="gmain"><label>' + gEsc(x.label) + '</label><div class="gsub">' +
      (x.date ? gEsc(x.date) + (past ? " · passed" : n === 0 ? " · today" : " · in " + n + "d") : "date not announced") + '</div></div></div>';
  }).join("");
  const notes = (I.notices || []).slice(0, 5).map(x => '<div class="gsub" style="margin:6px 0">📢 <b>' + gEsc(x.date) + '</b> ' + gEsc(x.title) + '</div>').join("");
  box.innerHTML =
    '<div class="gnote">' + gEsc(E.note || "") + '</div>' + dates +
    '<div class="gsub" style="margin:10px 0 4px"><b>Pattern</b> · ' + gEsc(I.pattern || "") + '</div>' +
    '<div class="gsub" style="margin:4px 0 8px"><b>Syllabus</b> · ' + gEsc((I.syllabus || {}).summary || "") + '</div>' + notes +
    '<div class="gsub" style="margin-top:8px">Checked ' + gEsc(I.updated) + ' from <a href="https://gate2027.iitm.ac.in/" target="_blank" rel="noopener">gate2027.iitm.ac.in</a> · refreshed every week. Always confirm on the official site.</div>';
  const p = $("#g-opill"); if (p){ const nx = (I.dates || []).filter(x => x.date && x.date >= d0)[0]; p.textContent = nx ? "next: " + nx.date.slice(5) : ""; }
}

/* ---------- the one streak pill (header, every tab) ----------
   Merged streak: a day counts when you logged your zerO1 day AND did at least half your GATE target
   (3 h at 6 h/day). Until AIR 1 is set up it falls back to the plain zerO1 day streak. */
function gComboStreak(){
  const map = typeof dayMap === "function" ? dayMap() : {}, per = gPerDay(), need = gStreakMin();
  const ok = d => !!(map[d] && map[d].real) && per[d] >= need;
  let d = todayStr(), s = 0;
  if (!ok(d)) d = gAddDays(-1);
  while (ok(d)){ s++; d = gAddDays(-1, d); }
  return { n: s, ok };
}
function gRenderBadge(){
  const b = $("#sbadge"); if (!b) return;
  if (!G.loaded){ b.classList.remove("risk"); $("#slbl").textContent = "Day streak"; return; }
  const s = gStreakState();
  $("#streak").textContent = s.n;
  b.classList.toggle("risk", !s.safe);
  $("#slbl").textContent = s.safe ? "Day streak ✓" : s.left ? gH(s.left) + (s.n ? " to keep" : " to start") : "log today";
  b.title = "Day streak: days you logged zerO1 AND studied at least " + gH(s.need) + " for GATE (half your daily target). Tap for your goal progress.";
}

/* ---------- day-progress notifications ----------
   Generated from your own numbers while zerO1 is open (or reopened). They are listed on the Dashboard;
   with phone alerts on, each one also pops up as a system notification. Calendar study blocks carry a
   5-minute popup reminder, so Google Calendar alerts you even when zerO1 is closed. */
const gNKey = d => "z1n-" + d;
function gNotes(d){ try{ return JSON.parse(localStorage.getItem(gNKey(d || todayStr())) || "[]"); }catch(e){ return []; } }
function gNotify(id, icon, title, body){
  const d = todayStr(), a = gNotes(d);
  if (a.some(n => n.id === id)) return false;
  a.push({ id, icon, title, body: body || "", at: gHM(new Date()), read: false });
  try{ localStorage.setItem(gNKey(d), JSON.stringify(a.slice(-40))); }catch(e){}
  if ("Notification" in window && Notification.permission === "granted"){
    const opt = { body: body || "", tag: "z1-" + id, icon: "./icon-192.png", badge: "./icon-192.png" };
    const fb = () => { try{ new Notification(icon + " " + title, opt); }catch(e){} };
    if (navigator.serviceWorker && navigator.serviceWorker.ready)
      navigator.serviceWorker.ready.then(r => r.showNotification(icon + " " + title, opt)).catch(fb);
    else fb();
  }
  return true;
}
function gNotifyCheck(){
  if (!G.loaded) return;
  const now = new Date(), d0 = todayStr(), h = now.getHours() + now.getMinutes() / 60;
  const [ws, we] = gWin(false), wsH = ws.getHours() + ws.getMinutes() / 60, weH = we.getHours() + we.getMinutes() / 60;
  const tgt = gTargetMin(), tmin = G.log.filter(l => l.date === d0).reduce((s, l) => s + l.min, 0);
  const m = gMission(), ss = gStreakState(), ck = gChecklist(), okN = ck.filter(c => c.ok).length, nx = gNextItem();
  const due = gDue().length;
  const nb = G.cal.events.filter(e => e.study && !e.done && e.e > now).sort((a, b) => a.s - b.s)[0];
  if (m && h >= Math.max(5, wsH - 0.5)){
    const mins = m.items.reduce((s, it) => s + it.min, 0);
    gNotify("plan", "🌅", "Today's orders: " + m.items.length + " items · " + gH(mins),
      (nb ? "First block " + gHM(nb.s) + ". " : "") + (due ? due + " revision" + (due > 1 ? "s" : "") + " due. " : "") + (ss.n ? "Streak " + ss.n + " — keep it alive." : "Start a streak today."));
  }
  const reached = [25, 50, 75, 100].filter(p => tmin >= tgt * p / 100);   // only the highest new milestone
  reached.slice(-1).forEach(p => {
    gNotify("p" + p, p === 100 ? "🏆" : "📈", (p === 100 ? "Daily target hit: " : p + "% of today's target: ") + gH(tmin) + " / " + gH(tgt),
      p === 100 ? "Now protect accuracy: finish the checklist (" + okN + "/9)." : (nx ? "Next: " + nx.it.t : "Mission list is clear.")); });
  if (ss.safe) gNotify("streak", "🔥", "Streak secured: " + ss.n + " day" + (ss.n > 1 ? "s" : ""), "Today counts. Anything more is rank.");
  if (m && m.items.length && m.items.every(it => gItemDone(it, d0))) gNotify("mdone", "✅", "Mission complete", m.items.length + " items done · " + gH(tmin) + " studied.");
  if (okN === ck.length) gNotify("ck9", "🎖️", "All 9 non-negotiables done", "That's an AIR 1 day.");
  // one check-in at a time: the latest checkpoint already passed
  const cps = [[13, "Midday check"], [17, "Evening check"], [21, "Last call"]].filter(c => h >= c[0] && c[0] < weH + 1);
  const cp = cps[cps.length - 1];
  if (cp){
    const span = Math.max(1, weH - wsH), pace = tgt * Math.min(1, Math.max(0, (cp[0] - wsH) / span)), gap = Math.round(pace - tmin);
    const body = cp[0] === 21
      ? (ss.safe ? "Streak safe. Checklist " + okN + "/9 — close the open ones before sleep." : "Streak at risk: " + gH(ss.left) + " more before midnight keeps it.")
      : (gap > 10 ? "Behind pace by " + gH(gap) + ". " : "On pace. ") + (nb ? "Next block " + gHM(nb.s) + (nx ? " — " + nx.it.t : "") : nx ? "Next: " + nx.it.t : "");
    gNotify("cp" + cp[0], cp[0] === 21 ? "🌙" : "⏱️", cp[1] + ": " + gH(tmin) + " / " + gH(tgt), body);
  }
  const I = G.info;
  if (I){
    let seen = []; try{ seen = JSON.parse(localStorage.getItem("z1n-seen") || "[]"); }catch(e){}
    (I.notices || []).forEach(n => {
      if (seen.includes(n.id)) return;
      seen.push(n.id);
      if (n.date && gDaysBetween(n.date, d0) <= 30) gNotify("n-" + n.id, "📢", "GATE 2027: " + n.title, "Official notice · " + n.date);
    });
    try{ localStorage.setItem("z1n-seen", JSON.stringify(seen.slice(-200))); }catch(e){}
    (I.dates || []).forEach(x => { if (!x.date) return; const n = gDaysBetween(d0, x.date);
      if (n >= 0 && n <= 7) gNotify("kd-" + x.date, "📅", x.label, n === 0 ? "Today." : "In " + n + " day" + (n > 1 ? "s" : "") + " (" + x.date + ")."); });
  }
  gRenderNoteBadge();
}
function gRenderNoteBadge(){
  const b = $("#g-nbadge"); if (!b) return;
  const n = gNotes().filter(x => !x.read).length;
  b.textContent = n > 9 ? "9+" : n; b.style.display = n && curTab !== "dash" ? "" : "none";
}
function gRenderNotes(){
  const card = $("#g-notes-card"); if (!card) return;
  if (!G.loaded){ card.style.display = "none"; return; }
  card.style.display = "";
  gNotifyCheck();
  const d0 = todayStr(), tgt = gTargetMin(), tmin = G.log.filter(l => l.date === d0).reduce((s, l) => s + l.min, 0);
  const m = gMission(), ss = gStreakState(), ck = gChecklist(), okN = ck.filter(c => c.ok).length;
  const mD = m ? m.items.filter(it => gItemDone(it, d0)).length : 0, mN = m ? m.items.length : 0;
  const a = gNotes(d0);
  const stat = (v, k) => '<div class="goal-stat"><div class="v">' + v + '</div><div class="k">' + k + '</div></div>';
  $("#g-nsum").innerHTML =
    '<div class="gline"><span>Today</span><div class="bar"><i class="y" style="width:' + Math.min(100, 100 * tmin / tgt) + '%"></i></div><b>' + gH(tmin) + ' / ' + gH(tgt) + '</b></div>' +
    '<div class="goal-stats">' + stat("🔥 " + ss.n, ss.safe ? "streak ✓" : ss.todo + " to keep") + stat(mD + "/" + mN, "mission") + stat(okN + "/9", "checklist") + stat(gDue().length, "revisions due") + '</div>';
  $("#g-notes").innerHTML = a.length ? a.slice().reverse().map(n =>
    '<div class="nrow' + (n.read ? "" : " new") + '"><span class="nic">' + gEsc(n.icon) + '</span><div class="gmain"><label>' + gEsc(n.title) + '</label>' +
    (n.body ? '<div class="gsub">' + gEsc(n.body) + '</div>' : "") + '</div><span class="gsub">' + gEsc(n.at) + '</span></div>').join("")
    : '<div class="note">Progress updates appear here through the day: morning orders, 25/50/75/100% of target, streak secured, check-ins at 13:00 / 17:00 / 21:00, and official GATE notices.</div>';
  $("#g-npill").textContent = a.length ? a.length + " today" : "";
  const pb = $("#g-nperm");
  if (pb){
    const has = "Notification" in window, st = has ? Notification.permission : "unsupported";
    pb.style.display = st === "granted" ? "none" : "";
    pb.textContent = st === "denied" ? "Phone alerts blocked in browser settings" : !has ? "Alerts: add zerO1 to Home Screen first" : "🔔 Also pop these up as phone alerts";
    pb.disabled = st === "denied" || !has;
  }
  if (a.some(n => !n.read)){ a.forEach(n => n.read = true); try{ localStorage.setItem(gNKey(d0), JSON.stringify(a)); }catch(e){} }
  gRenderNoteBadge();
}
async function gNotifyPerm(){
  if (!("Notification" in window)){ toast("This browser can't show alerts — on iPhone, add zerO1 to the Home Screen first"); return; }
  const p = await Notification.requestPermission();
  if (p === "granted"){ toast("Phone alerts on ✓"); gNotify("perm", "🔔", "Alerts on", "You'll get day-progress updates while zerO1 is open or in the background."); }
  else toast("Alerts not allowed");
  gRenderNotes();
}
setInterval(() => { if (G.loaded && !document.hidden){ gNotifyCheck(); if (curTab === "dash") gRenderNotes(); } }, 5 * 60 * 1000);
