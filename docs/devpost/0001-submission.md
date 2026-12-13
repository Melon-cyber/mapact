# MaPact — Ryze Hacks 2026 Devpost Submission

- **Hackathon:** Ryze Hacks 2026 (`https://ryzehacks.devpost.com/`)
- **Ryze Submission ID:** `RYZE-YR93NU`
- **Track:** Student Wellbeing and Productivity *(+ opt-in: Best Design, Best High School 16–18)*
- **Live Demo:** https://mapact-study.vercel.app
- **Public Repository:** https://github.com/Melon-cyber/mapact
- **Verified Revision:** `main` (`f2b8d7f`, 114/114 tests passing, 0 prod vulnerabilities)

---

## 1. Tagline (149 / 200 characters)

Deterministic student burnout simulator and sleep-safe study planner that proves impossible weeks with math, protects 8h sleep, and exports to `.ics`.

---

## 2. Try It in 60 Seconds (Judge Quick Test)

> **Ryze Submission ID:** `RYZE-YR93NU` · **Live App (no login required):** https://mapact-study.vercel.app

1. **Open `https://mapact-study.vercel.app`** — **Finals Week Collapse** loads immediately at **Burnout Risk 97/100 (Critical)**, 4.8 h peak sleep debt, 6 h of study after 22:00, and 47% exam readiness.
2. **Drag the Sleep slider (5.5 h → 8 h)** to watch every metric recalculate on-device in under 0.5 ms, then click **Protect sleep & rebalance**: burnout drops **97 → 9**, late-night study drops **6 h → 0 h**, exam readiness climbs **47% → 73%**, and **Download calendar (.ics)** exports a valid calendar file.
3. **Switch to `Hackathon + School Crunch` → click `Protect sleep & rebalance`** — when 30 h of tasks physically cannot fit into 22.5 h of sleep-safe capacity before 22:00, MaPact refuses to hallucinate a schedule: it prints an exact **7.5 h deadline-prefix proof**, lists the four lowest-priority cuts (`2 + 2 + 3 + 0.5 h`), and lets you click **Apply cuts and rebalance** to restore a feasible plan (Burnout Risk **1/100**, Readiness **82%**).

---

## 3. Inspiration

Students do not burn out because they lack to-do lists. They burn out because standard planners happily let you schedule 12 hours of cramming on 5 hours of sleep and stay silent until the night before exams. Meanwhile, generic "AI study planners" ask an LLM to invent a timetable from scratch — producing hallucinated hours, impossible days, and false confidence.

As a 16-year-old high school student juggling IELTS prep, SAT study, school exams, and hackathons at the same time, I wanted a tool that acts like an honest cognitive stress-test: show me what a study week costs my sleep and memory *before* Monday starts, rebuild it around 8 hours of sleep, and tell me the truth with math when I have overcommitted.

---

## 4. What It Does

**MaPact** is a browser-based, deterministic student burnout simulator and sleep-safe study planner — zero login, zero database, all plans stored locally in `localStorage`.

- **3 One-Click Presets:**
  - **Finals Week Collapse (5 days):** 3 exams + 2,000-word essay starting at 5.5 h sleep (`Burnout 97 → 9`, `Readiness 47% → 73%` after rebalance).
  - **IELTS Sprint (7 Days):** Writing Task 2, Listening, Reading, Speaking mocks + school homework (`Burnout 73 → 0`, `Readiness 59% → 91%` via spaced repetition across all 7 days).
  - **Hackathon + School Crunch (5 days):** School tests stacked with a hackathon build — triggers MaPact's **Mathematical Infeasibility Proof** (`30 h needed vs 22.5 h available = 7.5 h short`) and one-click scope triage (`Apply cuts and rebalance` → `Burnout 1/100`, `Readiness 82%`).
- **Real-Time "What If" Controls (< 1 ms client-side):** Adjust sleep per night (`5–9.5 h`), daily deep-work limit (`2–7 h`), and focus chronotype (`Morning`, `Balanced`, `Night owl`). The Burnout Gauge, peak sleep debt, hour-by-hour week timeline, and per-task **Retention and readiness** bars recalculate deterministically with zero network calls.
- **Deterministic Cognitive Engine (`burnout_engine`):**
  - Models **cumulative sleep debt** (`debt_d = debt_{d-1} * 0.5 + max(0, 8 - sleep)`) and next-day cognitive efficiency decay.
  - Models **context-switching tax** between multiple subjects in one day, **diminishing returns** beyond sustainable focus caps, and **cramming / post-22:00 penalties**.
  - Models **spaced-repetition forgetting curves** (`R = coverage * sleepFactor * exp(-dt / S)`), quantitatively proving why studying across multiple days beats last-minute cramming.
  - Runs an **EDF + Spaced-Day Diversity solver** on a quantized 30-minute grid that avoids cramming more than 50% of any multi-day task into the final day, respects school/fixed busy windows, and ends every study day by 22:00.
- **Guarded AI Assist (Gemini + Offline Fallback):**
  - **Brain dump (`/api/decompose`):** Turns messy student text (*"IELTS Writing Task 2 + 2 mock tests + physics quiz by Friday"*) into structured tasks — never touching schedule math.
  - **Calm Triage (`/api/triage`):** For infeasible weeks, deterministic solver code generates Steps 1 and 2 (exact shortfall and exact cuts), while Gemini writes only Step 3 — a calm, number-free coaching cue validated by a contextual number and Roman-numeral guard, with automatic offline fallback (`HTTP 200`) if Gemini is unavailable or fails validation.
- **Take It With You:** Exports a standard **RFC 5545 `.ics`** calendar file (floating local times, CRLF line endings — opens in Google Calendar, Apple Calendar, and Outlook) and a copyable/downloadable **Markdown Study Pact**.

*(MaPact is an educational workload simulator, not a medical tool.)*

---

## 5. How We Built It

- **Stack:** Next.js 16 (App Router), React 19, TypeScript 6 (`strict`), Tailwind CSS v4, Zod v4, Vitest, deployed on Vercel Hobby (\$0).
- **Modular Monolith Architecture (`79` modules, `240` dependencies, `0` boundary violations via `dependency-cruiser`):**
  - `src/shared/` — Readonly Zod contracts and presets (zero business logic).
  - `src/modules/burnout_engine/` — Pure functional deterministic core (`load_model`, `retention_model`, `rebalance_solver`, `ics_export`) with zero I/O, zero `Math.random()`, and zero implicit `Date.now()`.
  - `src/modules/ai_triage/` — Thin server-side Gemini adapter (`GEMINI_API_KEY` stays strictly on the server via `server-only`), contextual `number-guard.ts`, deterministic `deficit-steps.ts`, and offline fallback.
  - `src/app/` — Editorial focus UI verified across `375 px`, `768 px`, and `1440 px` with full keyboard navigation (`Tab`, `Enter`, arrows, `Space`) and strict HTTP security headers (`HSTS`, `X-Frame-Options: DENY`, `Permissions-Policy`, `X-Content-Type-Options: nosniff`).

### Multi-Agent Development Pipeline & Honest AI Disclosure

Per Ryze Hacks rules, we explicitly disclose all AI tools used: **Gemini (Antigravity)**, **Claude (Claude Code)**, and **ChatGPT (Codex)** assisted with engineering under strict human ownership, separate git worktrees, and non-overlapping file boundaries, while **Gemini API** powers the optional runtime `/api/decompose` and `/api/triage` endpoints.

```text
                       +------------------------------+
                       |   Marat (Human Owner / PM)   |
                       | Goals, Rules, Approvals, UX  |
                       +--------------+---------------+
                                      |
          +---------------------------+---------------------------+
          v                           v                           v
+-------------------+       +-------------------+       +-------------------+
| Gemini (Antigrav) |       | Claude (Code)     |       | ChatGPT (Codex)   |
| Spec v1.2, Audit  | ----> | Next.js, Shared,  | ----> | burnout_engine/   |
| Devpost, Demo Vid |       | ai_triage, UI     |       | QA & 114 Tests    |
| docs/specs|audits |       | src/app, shared   |       | tests/, docs/qa/  |
+-------------------+       +-------------------+       +-------------------+
          ^                                                       |
          +------------ Independent Audit & Prod Smoke <----------+
```

All architectural decisions were logged in 11 ADRs (`docs/adr/0001..0011`), and every merge to `main` passed a 7-stage `npm run check` gate (Prettier, ESLint strict/security/functional, `tsc --noEmit`, `dependency-cruiser`, file-size cap, **114/114 Vitest tests**, and `npm audit --omit=dev` with **0 vulnerabilities**).

---

## 6. Challenges We Ran Into

1. **Keeping the solver consistent with its own cramming penalty & 30-min grid (`ADR 0005`):** Early contract review caught two subtle edge cases before coding: tiny `< 30 min` gaps between classes inflated reported day capacity, and an unconstrained EDF pass could stack > 50% of a task on `deadlineDay - 1` and trigger the cramming penalty. We fixed both by quantizing usable free intervals to `0.5 h` blocks, adding a first-pass anti-cramming cap (`<= 50%` on `deadlineDay - 1`), and making same-day memory stability invariant to block size.
2. **Preventing LLM hallucinations inside Triage (`MPQA-007` & `ADR 0010`):** During live production smoke testing, Gemini once misidentified the bottleneck and dropped `0.5 h` from the required `7.5 h` cuts — slipping past a naive numeric check because every individual number appeared in the prompt. Instead of fragile text matching, we moved Steps 1 and 2 (exact shortfall and exact cuts) completely into deterministic code (`deficit-steps.ts`), restricting Gemini strictly to Step 3 (a calm coaching cue).
3. **Contextual Number & Roman Numeral Guard (`MPQA-008` & `ADR 0011`):** Enforcing a zero-number coaching step exposed real edge cases during QA: spelled-out numbers (`"sixty minute break"`), Unicode numerals (`\p{N}`), and lowercase Roman chapters (`"chapter iv"`) without falsely flagging English words like `"mix"`, `"did"`, or `"civil"`. Even subtler: task titles like `"Algebra II test"` caused Gemini to echo `"II"` and trip our own filter (causing 8/9 fallbacks in an initial prod series). Filtering numeric task names out of the coach prompt and adding phrasing guidance dropped production fallbacks from **8/9 down to 2/9** — with both remaining fallbacks caused by upstream Gemini server errors and **7/7** live Gemini tips passing strict validation.
4. **Hardening API & Mobile Edge Cases (`MPQA-003..006`):** QA caught stale `lastRebalance` cuts persisting after raising the daily deep-work cap (`4.5 h → 7 h`, deleting 3 tasks that fit under the new cap, `MPQA-003`), horizontal overflow on IELTS Sprint after Protect in the **Retention/Triage** panels at `375 px` (`366` vs `360 px`) and the **Tasks** editor at `768 px` (`780` vs `753 px`, `MPQA-005`), a 24-task storage cap edge case (`MPQA-004`), and streaming API requests without `Content-Length` measuring UTF-16 code units (`raw.length`) instead of actual UTF-8 bytes so a 75,923-byte multibyte payload bypassed the `64 KiB` cap (`MPQA-006`) — fixed via a streaming `readJson` helper that aborts at `64 KiB` of actual received bytes before decoding or JSON parsing.

---

## 7. Accomplishments That We're Proud Of

- **Sub-millisecond deterministic cognitive simulation** running 100% client-side with zero network latency and real mathematical proofs for impossible schedules.
- **Zero-hallucination triage architecture:** every single hour, deficit, and cut shown to the student comes from audited deterministic math, never from LLM guesses.
- **Production-grade engineering discipline in one hackathon week:** **114/114 passing Vitest tests**, **0 dependency violations across 79 modules**, **0 production vulnerabilities**, **0 secret leaks across public JS bundles**, **11 ADRs**, and **8 documented & closed QA bugs**.
- **Calm, accessible design** verified across `375 px`, `768 px`, and `1440 px` with full keyboard support and genuine RFC 5545 `.ics` calendar export.

---

## 8. What We Learned

- **Use LLMs for language, never for arithmetic or invariants.** Putting deterministic math underneath Gemini turned a flaky "AI planner" into a reliable engineering instrument.
- **Real QA finds bugs that unit tests miss.** Separating authoring from independent QA (`MPQA-001..008`) exposed live prompt failures like `"Algebra II"` triggering a Roman-numeral filter that never showed up in synthetic tests.
- **Designing for constraints improves UX.** Showing *why* a week is mathematically 7.5 hours short — instead of silently cramming past midnight — makes students feel relief rather than guilt.

---

## 9. What's Next

- Pilot **MaPact** with high school students preparing for IELTS, SAT, and school finals to gather anonymous feedback on default cognitive caps and chronotype curves.
- Add optional per-day custom sleep targets (e.g., weekend recovery vs weekday classes) and import from existing `.ics` class timetables.
- Add exam-topic spaced review checklists tied directly to each generated `.ics` calendar event.

---

## 10. Built With

`nextjs` · `react` · `typescript` · `tailwindcss` · `zod` · `vitest` · `gemini-api` · `vercel` · `ics-rfc5545` · `deterministic-algorithms`

---

## 11. Demo Video Script (2:29, 1080p, within 3-minute Ryze Hacks limit)

| Time | Visual on Screen | Voice / Narration |
|---|---|---|
| `0:00–0:18` | Title card + `Finals Week Collapse` (`97 Critical` gauge, red cramming blocks) | **Narrator (ElevenLabs):** "Students don't burn out because they lack to-do lists. They burn out because planners happily let you schedule twelve hours of cramming on five hours of sleep — and say nothing. Meet Mah-pact: a deterministic student burnout simulator that shows what a study week costs you before it starts." |
| `0:18–0:33` | Founder intro card + live PCM waveform + `IELTS Sprint` backdrop | **Marat (live human voice):** "Hi judges, I'm Marat, a sixteen-year-old high school student from Astana. I'm preparing for my IELTS, SAT, and school finals at the same time — and I built MaPact because I actually needed a planner that protects my sleep instead of letting me cram." |
| `0:33–1:07` | `Finals Week Collapse`: `97 Critical` → sleep slider `8 h` (`< 0.5 ms`) → `Protect sleep & rebalance` → `9 Safe`, `47% → 73%`, `0 h` after `22:00` | **Narrator (ElevenLabs):** "Open Mah-pact with zero login. Finals Week Collapse loads at a Critical burnout risk of ninety-seven out of one hundred — four point eight hours of peak sleep debt, six hours of late-night cramming, and forty-seven percent exam readiness. Move the sleep slider to eight hours, and every number recalculates on your device in under half a millisecond. Hit Protect sleep and rebalance: burnout drops from ninety-seven to nine, late-night study drops to zero, and exam readiness jumps to seventy-three percent." |
| `1:07–1:42` | `IELTS Sprint (7 Days)` (`73 → 0`, `59% → 91%`) → `Hackathon + School Crunch` (`7.5 h short` prefix proof card + 4 lowest-priority cuts) | **Narrator (ElevenLabs):** "Switch to IELTS Sprint across seven days: our forgetting-curve engine spaces all four bands across distinct days, lifting readiness from fifty-nine to ninety-one percent and dropping burnout to zero. Now try Hackathon plus School Crunch. When thirty hours of tasks cannot physically fit before ten P M with full sleep, Mah-pact doesn't hallucinate. It proves the exact seven-and-a-half-hour shortfall across deadline prefixes — and lists the four lowest-priority cuts to make the week fit." |
| `1:42–2:19` | Guarded Triage + `.ics` calendar export + `375 px` mobile frames + 3-agent architecture badge (`114/114 tests`, `0 vulns`) | **Narrator (ElevenLabs):** "Where does AI fit? Gemini parses free-text brain dumps into structured tasks and writes one calm coaching nudge — while deterministic code writes every fact, number, and cut, backed by a contextual number guard and offline fallback. Export straight to Google or Apple Calendar as a standard I C S file. Verified on mobile and desktop with one hundred fourteen automated tests and zero security vulnerabilities — built with a three-agent workflow: Gemini for specs and audit, Claude for architecture and design, and ChatGPT for the math engine and Q A." |
| `2:19–2:29` | Clean Outro Banner: **MaPact** · `mapact-study.vercel.app` · `github.com/Melon-cyber/mapact` · `RYZE-YR93NU` | **Narrator (ElevenLabs):** "Protect your sleep before finals start. Try Mah-pact live right now at mah-pact dash study dot vercel dot app — no login required." |
