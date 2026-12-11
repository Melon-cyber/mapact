# MaPact

See what a study week costs you before it starts. MaPact is a deterministic student burnout simulator and a
sleep-safe study planner. It gives a Burnout Risk score from 0 to 100, tracks sleep debt and a heat map of daily
load, and shows exam readiness. It can rebuild the week while keeping 8 h of sleep, and when the hours do not fit,
it proves the shortfall and suggests the smallest cuts. Gemini is used only to turn a free-text brain dump into
tasks and to write a short triage from numbers the engine has already computed.

Built for Ryze Hacks 2026, Student Wellbeing and Productivity track.

## Run locally

```powershell
npm install
npm run dev        # http://localhost:3000
npm run check      # format, lint, types, module boundaries, file size, tests, audit
npm run build      # production build, same as Vercel
```

Without `GEMINI_API_KEY` everything still works. `/api/decompose` and `/api/triage` fall back to a deterministic
offline parser and return `aiMode: "fallback"`. To use Gemini locally, put the key in `.env.local`. That file is
git-ignored. See `.env.example` for the variable names.

## Deploy (Vercel Hobby)

1. Import the GitHub repository in Vercel. The framework preset is Next.js, with no build overrides.
2. Project name: `mapact-study`, so the site is `https://mapact-study.vercel.app`. The name `mapact.vercel.app` is
   taken by another site.
3. Environment variables (Production): add `GEMINI_API_KEY`. The optional variables are `GEMINI_MODEL`,
   `GEMINI_FALLBACK_MODEL` and `AI_TIMEOUT_MS`.
4. Deploy, then run the smoke checks from `docs/adr/0008-public-deploy.md`.

The plan lives in the browser (`localStorage`). There is no database and no login.

## Docs

- Spec: `docs/specs/0001-mapact-mvp.md`
- Architecture decisions: `docs/adr/`
- QA reports: `docs/qa/`
- Screenshots: `docs/ui/0001/`

MaPact is an educational workload simulator, not a medical tool.
