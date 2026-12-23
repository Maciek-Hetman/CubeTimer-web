# CubeTimer Web

## Frontend

- Stack: React 19 + TypeScript 6, Vite 8 (+ vite-plugin-pwa), react-router-dom 7, Dexie (IndexedDB), Recharts. Deployed as static assets on Cloudflare (`wrangler.jsonc`). GPL-3.0-or-later. npm (`package-lock.json`), Node 24 in CI.
- Dev: `npm run dev` → http://127.0.0.1:43210 (fixed host/port; CubeSync CORS expects it)
- Lint: `npm run lint` (oxlint, `.oxlintrc.json`)
- Typecheck: `npm run typecheck` (`tsc -b`)
- Test: `npm run test` (Vitest, `*.test.ts(x)` next to source, broader flows in `src/test/e2e/`) · E2E: `npm run e2e` (Playwright, `e2e/`, mobile + desktop projects)
- Layout: routes in `src/App.tsx`, pages in `src/features/`, shared UI in `src/ui/`, providers in `src/contexts/` (composed in `src/app/AppProviders.tsx`), app shell in `src/app/`, Dexie in `src/data/`, CubeSync client in `src/api/` + `src/sync/`.
- Docs: `docs/` (development, deployment, user guide), API contract in `openapi/cubesync.yaml`.
- Reuse `src/ui/` components (Button, Field, Dialog, Alert, EmptyState, Panel…) before adding new ones.

## Gotchas

- Sizes are in rem; the root font size grows on large screens. Scale px-only APIs (Recharts etc.) with `useUiScale`/`scalePx` (`src/ui/useUiScale.ts`).
- A new deploy reloads open pages (`src/app/appUpdate.ts`). Anything a reload would break must hold it with `appUpdater.hold()`.
- Production CSP is injected in `vite.config.ts`, so dev won't catch violations. New external origins go there.

## Accounts of the former server

CubeSync moved to a new server without its database, so every old account is gone. The new server numbers changes from 1,000,000,001, so a stored `cursor:<ownerId>` between 0 and that marks a lost account (`src/sync/formerServer.ts`). When its session is rejected, its data moves to the guest, and the next sign-in uploads it. Accounts that were already signed out are only offered on the Account page, because they may have been someone else's.

## CI and releases

- PRs get an automatic review, and Critical/Should-fix findings are auto-fixed and pushed to the branch (`.github/workflows/pr-review.yml`). Pull before adding commits.
- A pushed `v*` tag deploys to https://cubetimer.dev. Before tagging, add an entry to `src/features/legal/releaseNotes.ts`.

## Agents

- Subagents live in `.claude/agents/`. Full loop: `claude --agent pipeline`.
