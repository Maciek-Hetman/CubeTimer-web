# CubeTimer Web

## Frontend

- Stack: React 19 + TypeScript 6, Vite 8 (+ vite-plugin-pwa), react-router-dom 7, Dexie (IndexedDB), Recharts. npm (`package-lock.json`), Node 24 in CI.
- Dev: `npm run dev` → http://127.0.0.1:43210 (fixed host/port; CubeSync CORS expects it)
- Lint: `npm run lint` (oxlint, `.oxlintrc.json`)
- Typecheck: `npm run typecheck` (`tsc -b`)
- Test: `npm run test` (Vitest, `*.test.ts(x)` next to source) · E2E: `npm run e2e` (Playwright, `e2e/`, mobile + desktop projects)
- Layout: routes in `src/App.tsx`, pages in `src/features/`, shared UI in `src/ui/`, providers in `src/app/`.
- Reuse `src/ui/` components (Button, Field, Dialog, Alert, EmptyState, Panel…) before adding new ones.
- Subagents live in `.claude/agents/`. Full loop: `claude --agent pipeline`.

## Accounts of the former server

CubeSync moved to a new server without its database, so every old account is gone. The new server numbers changes from 1,000,000,001, so a stored `cursor:<ownerId>` between 0 and that marks a lost account (`src/sync/formerServer.ts`). When its session is rejected, its data moves to the guest, and the next sign-in uploads it. Accounts that were already signed out are only offered on the Account page, because they may have been someone else's.
