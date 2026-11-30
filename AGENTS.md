# AGENTS.md - JobFit Score

Client-side Angular 19 app (standalone components, no backend). Project root: `Learning/JobFitScore`.

## Prerequisites
- Node.js and npm (built and verified with Node 24.13.1 / npm 11.8; Angular CLI warns Node 24 is not an officially supported version but build works)

## Commands
- Install: `npm install`
- Dev server: `npm start` (http://localhost:4200)
- Production build: `npx ng build --configuration production` (output `dist/jobfit-score`, index.html at its root)
- Deploy: see README.md (Vercel, config in `vercel.json`)

## Layout
- `src/app/services/ats-checker.service.ts` - parsing (pdfjs-dist, mammoth, lazy-loaded), keyword extraction, scoring, shared state signals
- `src/app/components/` - ResumeUpload, JDInput, ScoreDisplay, Feedback components
- `angular.json` copies `pdf.worker.min.mjs` from pdfjs-dist to the site root; the service loads it as `pdf.worker.min.mjs`
- `src/styles.css` - global design tokens and styles

## Configuration
No environment variables. No database.

## Graphify code retrieval
- Call `code_index_status` first for any source-code question, then use `code_search`, `code_context` or `code_impact` before any file or shell search.
- In a workspace with multiple repositories, pass the exact `repositoryRoot` returned by `code_index_status`.
- File-tool fallback: when Graphify is disabled, not indexed, not registered, unavailable, or blocked by Git ownership safeguards, use Glob/Grep/Read and state that fallback is in use. Never claim Graphify inspection happened when it did not, and never bypass Git ownership safeguards.
- Status when this file was written: not indexed (no registered repository).

## Open questions
- No unit tests exist (project generated with `--skip-tests`); `npm test` is unverified.
- Not yet a git repository; GitHub remote and Vercel project are not configured.
