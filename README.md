# Kindred

Privacy-first relationship-intelligence dating app for Sri Lanka. Frontend built first
against a typed mock API; the real Spring Boot backend slots in later.

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # typecheck + production build
npm run typecheck
```

## Architecture

- All data access goes through `src/api/`.
- `src/api/types.ts` — domain types (User, AttachmentProfile, Profile, MatchCandidate, ...).
- `src/api/Api.ts` — the `Api` interface every screen depends on.
- `src/api/mockApi.ts` — in-memory mock implementation with ~300ms delays.
- `src/api/index.ts` — exports a single `api` constant. Components import from here.
  To swap to a real backend later, change ONLY this file.

Components must never call `fetch` directly or hardcode data.

## Folders

```
src/
  api/         data layer (mock today, real later)
  components/  shared UI
  pages/       route screens
  hooks/       custom hooks
  styles/      global CSS
```
