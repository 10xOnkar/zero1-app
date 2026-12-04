# zerO 1 — Daily Growth App (v2: check-in + dashboard in one)

The full system in one installable app — no Notion, no separate dashboard:

- **Today tab:** habit check-in (auto-adapts to your habit columns), ₹ Earned Today, Tomorrow #1 → one-tap **Google Tasks** + **6–9 AM Deep Work Calendar block**, Reflection (Wins / Learnings / Problems / Energy), live streak 🔥
- **Dashboard tab:** month earned vs target with ahead/behind pace chip, cumulative-₹-vs-pace line chart, discipline bars + 30-day heatmap, earnings-by-month chart
- Data lives in one Google Sheet (`Log` tab = daily rows, `Targets` tab = monthly ₹ targets). Older v1 sheets are upgraded automatically (missing columns/tab added on first load).

- **AIR 1 tab (Operation AIR 1 — GATE 2027, CS + DA):** see section below.

**Architecture:** GitHub Pages (static hosting) → your Google Sheet (data) → Google Calendar/Tasks (native notifications on Pixel + Mac). Claude reads the same Sheet to mentor you. No server, ₹0 cost.

**Files:** `index.html`, `gate.js`, `manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png`

## Security (personal-use model)

- **Only you can sign in:** the OAuth consent screen stays in *Testing* mode, so sign-in works exclusively for the test-user emails you list — everyone else is rejected by Google.
- **No server, no third parties:** the app is static files; your data moves only between your browser and Google's APIs over HTTPS. Nothing is stored on GitHub.
- **The Client ID is not a secret** (it's public by design); the locks are the JavaScript-origin allowlist + the test-user allowlist. The public repo therefore exposes nothing sensitive — never commit anything else (no API keys, no tokens).
- **Sheet stays private** in your Drive; share it only with your own second account.
- Tokens live in the browser session only and expire after ~1 hour.

---

## Part A — Google Cloud setup (~15 min, do on your PROJECT Gmail)

1. Go to https://console.cloud.google.com → sign in with the **project Gmail** → top bar → **New Project** → name: `zero1` → Create.
2. **Enable 3 APIs:** Menu → *APIs & Services → Library* → search and Enable each:
   - Google Sheets API
   - Google Tasks API
   - Google Calendar API
3. **OAuth consent screen:** *APIs & Services → OAuth consent screen*
   - User type: **External** → Create
   - App name: `zerO 1`, support email: project Gmail → Save through the steps
   - **Audience / Test users → Add users:** add BOTH emails — the project Gmail **and** `onkarpatil.iitm@gmail.com`. Keep publishing status = **Testing**.
4. **Create the Client ID:** *APIs & Services → Credentials → + Create Credentials → OAuth client ID*
   - Application type: **Web application**, name: `zero1-web`
   - **Authorized JavaScript origins** → Add: `https://YOUR-GITHUB-USERNAME.github.io` (no path, no trailing slash)
   - Create → **copy the Client ID** (`xxxx.apps.googleusercontent.com`)

## Part B — Deploy on GitHub Pages (~10 min, project account)

1. https://github.com → sign in (project account) → **New repository** → name: `zero1-app` → Public → Create.
2. **Add file → Upload files** → drag all 5 app files → Commit.
3. Repo → **Settings → Pages** → Source: *Deploy from a branch* → Branch: `main`, folder `/ (root)` → Save.
4. After ~1 minute your app is live at: `https://YOUR-GITHUB-USERNAME.github.io/zero1-app/`

## Part C — First run (~3 min)

1. Open the app URL → paste the **Client ID** → Save & Continue.
2. **Sign in with your MAIN Gmail** (`onkarpatil.iitm@gmail.com`) — recommended, because:
   - Tasks & Calendar entries land where your Pixel and Mac already notify you.
   - The Sheet is created in your main Drive, so Claude can read it and mentor you.
   - (The project account is only the *developer/host* — the app user can be any test user.)
3. It will warn "Google hasn't verified this app" (normal in Testing mode) → **Continue**.
4. Tap **Create my Growth Log sheet** → done. Check some habits — watch "Saved ✓".

> If you sign in with the project Gmail instead: open the Sheet → Share → add your main Gmail as Editor, so Claude and your main account can see it.

## Install as an app

- **Pixel:** open the URL in Chrome → ⋮ menu → **Add to Home screen → Install**.
- **Mac:** open in Chrome → install icon (⊕) at the right of the address bar → **Install**.

## Second device

Open the app → ⚙︎ Settings → paste the same **Client ID** and **Spreadsheet ID** (from the sheet URL) → Save & reload → Sign in.

## Daily use

- Tap habits as you finish them; enter ₹ earned; log Wins / Learnings / Problems / Energy at night; streak updates live.
- Type **Tomorrow #1** → `＋ Google Tasks` (task due tomorrow) and/or `🎯 Block 6–9 AM` (Calendar event with notification).
- **Dashboard tab:** set the month's ₹ target once — then watch earned vs pace, discipline heatmap, and monthly bars. Targets are stored in the `Targets` tab (`2026-07 | 10000` format).
- Rename/add/remove habits: edit the **header row** of the Log sheet — the app adapts automatically. Never delete the `Date`, `Day`, `Earned Today`, `Tomorrow #1`, `Wins`, `Learnings`, `Problems`, `Energy` columns.

## Troubleshooting

- **"origin_mismatch" / redirect error:** the JavaScript origin in Google Cloud must be exactly `https://YOUR-USERNAME.github.io`.
- **Error 403 "API not enabled":** enable the missing API from Part A step 2.
- **Asked to sign in again after ~1 hr / after a week:** normal (Testing mode tokens). One tap re-signs you in.
- **Popup blocked:** allow popups for your app URL in Chrome.
- **Nothing saves:** check you are signed in (⚙︎ → Sign out → Sign in again).

---

## Operation AIR 1 — GATE 2027 (CS + DA) · the 🎖️ AIR 1 tab

Built for **overlap and time efficiency**: one plan for both papers that fits around work.

- **Overlap first:** topics shared by both papers (linear algebra, probability, calculus basics, data structures, searching/sorting/graphs, DBMS core, aptitude) are tagged **CS+DA**. They are studied once and count for both papers, and the planner picks them first.
- **Today's Mission (~10 h, adjustable):** due revisions → maths block (weak area) → CS core → DA core → weakest topic practice → aptitude, then filled with PYQ practice. Unfinished items carry over. If yesterday was under 50 % done, today's load drops 15 %. Sundays add a test.
- **📅 Two-way Google Calendar sync — never overlaps:**
  - *Auto-plan (default on):* every time you open AIR 1, log a session or rebuild, the app makes Calendar match today's mission. It places unscheduled tasks in free gaps only, moves study blocks that now clash with your events or were missed, removes blocks for dropped tasks and turns finished ones ✅ green. It shows a short note of what changed. Your own events are never moved; only app-made blocks (private tag) are. Switch to manual in AIR 1 settings if you want a confirmation before each change.
  - *Mission in Calendar:* an all-day **🎖️ AIR 1 Mission · 2/6 · 10h** event (marked free, so it blocks nothing) lists every task with its time and today's non-negotiables. It updates as you log, so you can plan other events around it from Calendar on any device.
  - *Calendar → app:* **Today's Schedule** shows your day with free gaps. The mission is sized to your real free time, and mission items show their slot or **missed**. Events titled "GATE …" count as study time.
  - *Today tab "Block 6–9 AM":* if tomorrow 06:00–09:00 already has your Deep Work event, it renames that event instead of booking a second one on top. Any other event in that slot means no booking.
- **🎖️ AIR 1 Non-Negotiables (Today + AIR 1 tabs):** nine daily checks that tick themselves from your logs: study ≥ 90 % of target hours, maths block, both papers moved, 30+ PYQs, 70 %+ accuracy, due revisions cleared, aptitude 20 m+, mistakes written down, mission 100 %. Your habit checklist is unchanged.
- **Logging:** tap a mission item or topic, then enter minutes, questions and correct answers, plus confidence 1–5 and a mistake note. Status updates automatically:
  Not Started → Learning → Practising → Revision → **Completed**. Completed needs 3+ revisions, 20+ questions, 70 %+ accuracy and confidence 4+, so watching a lecture never completes a topic. Under 50 % accuracy marks it **Needs Improvement**.
- **Spaced revision:** first recall the next day, then 1 → 3 → 7 → 15 → 30 → 60 → 90 days. Recall rating: Forgot resets the ladder, Hard halves the step, Good moves up 1, Easy moves up 2.
- **Mock tests:** marks after negatives, attempted/correct/wrong, time and weak areas. Shows CS and DA score trend, best score and accuracy.
- **Weekly report:** hours vs target, CS/DA split, maths share, shared-topic share, questions, accuracy, revisions, days ≥ 1 h, a 14-day chart, weak topics and rule-based orders for next week.
- **Discipline:** streak (days with ≥ 1 h logged), XP (1 per minute + 2 per correct answer + revisions + mocks), ranks Recruit → Field Marshal, milestone badges.
- **Coach:** copies a brief with your real numbers plus your question and opens Claude. It's free, and no API key lives in the public app.
- **Today tab strip:** one line showing GATE hours vs target, your next study block and the next item, so work and study are visible together.
- **Layout:** one column on phones. On wide screens (Mac, iPad landscape) Today, AIR 1 and Dashboard show two columns side by side (on AIR 1: mission on the left, schedule on the right).

**Data:** four tabs added automatically to the same Growth Log sheet on first open:
`GATE Syllabus` (one row per topic — edit/add topics here; the app adapts), `GATE Log` (one row per session), `GATE Mocks`, `GATE Settings` (exam dates, daily hours, study window).
Syllabus rows are seeded from the official GATE CS and DA syllabi (2025–26 editions). Check them against the GATE 2027 brochure when it is released. Exam dates default to estimates (6–7 Feb 2027) and show "est." until you set the official dates in **AIR 1 settings**.

**Not included (deliberately):** voice coach, push notifications beyond Google Calendar reminders, and in-app AI chat (that would need a paid API key on a server). Calendar reminders are the notification system.

### AIR 1 — v21 additions
- **AIR 1 streak** (header badge on every tab): a day counts when you log at least half your daily target (3 h at 6 h/day). Turns outlined "at risk" until today is secured.
- **Day progress feed** (Dashboard, top card + red badge on the tab): morning orders, 25/50/75/100 % of target, streak secured, mission/checklist complete, check-ins at 13:00 / 17:00 / 21:00, official GATE notices and key dates. Optional phone pop-ups (browser notification permission). Calendar study blocks also carry a 5-minute Google Calendar reminder, which works even when zerO1 is closed.
- **Official GATE 2027 info** — `gate-info.json`: dates, pattern, notices and syllabus changes from gate2027.iitm.ac.in, refreshed weekly by the Claude scheduled task `gate-2027-watch`. The app applies syllabus renames/additions (progress kept) and official paper-wise exam dates to the Sheet once.
- **AIR-1 Mentor** — a private claude.ai page (Claude-powered) for doubts, teaching from zero, quizzes, strategy, GATE procedure and non-academic help; AIR 1 → Coach copies your live numbers and opens it.
