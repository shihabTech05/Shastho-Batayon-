# Shastho Batayon (স্বাস্থ্য বাতায়ন) — Frontend UI/UX Prototype

Mobile-first, bilingual (Bangla & English), offline-capable React + Tailwind CSS prototype for Bangladesh's citizen digital healthcare gateway, with a single authorized server-side Gemini text-chat endpoint (`POST /api/jiggasha`).

## Running, Building, and Testing

```bash
# Development server (Express + Vite middleware on port 3000)
npm run dev

# TypeScript type-check
npm run lint

# Unit tests in both UTC and Asia/Dhaka timezones
TZ=UTC npm test
TZ=Asia/Dhaka npm test

# Production build (Vite client bundle + esbuild server bundle; excludes reference docs)
npm run build

# Serve production build locally on port 3000
npm run preview
```

## Environment Configuration

Configure secrets privately in AI Studio Secrets or a local `.env.local` / `.env` file (never commit real secrets; see `.env.example`):

- `GEMINI_API_KEY`: Server-only secret used exclusively by `POST /api/jiggasha`. Never exposed to client bundles or `VITE_*` variables.
- `GEMINI_CHAT_MODEL` (optional): Server-only Gemini model override (default: `gemini-3.5-flash-lite`).
- `APP_URL` (optional): Application host URL.

## Deterministic Demo Fixtures & Accounts

All non-chat features run locally using synthetic fixtures and owner-scoped browser persistence (`localStorage` + IndexedDB for exact original report blobs):

- **Demo OTP**: `123456` (no real SMS is sent; expiry, resend invalidation, wrong-code rejection, and offline checks are simulated locally).
- **Returning female account**: `01700000001` (রহিমা খাতুন — includes sample medical reports, managed dependent আয়শা, and invited family member নাসরিন বেগম).
- **Returning male account**: `01700000004` (করিম উদ্দিন — excludes personal Period Tracker on dashboard and direct route).
- **Prior-caller registration fixtures**:
  - `01700000005`: Matched prior caller (pre-fills synthetic fields for review with unchecked explicit consent).
  - `01700000002`: Ambiguous match (routes safely to manual entry without exposing records).
  - `01700000003`: No match (routes safely to manual entry).
  - Any other valid BD mobile (`01XXXXXXXXX`) -> **No**: Genuinely blank registration form.

## Scope Boundaries & Simulated Flows

- **Authorized live endpoints**:
  - `POST /api/jiggasha`: Server-side Gemini text chat for general public-health information and service navigation (with pre-network urgent danger-sign protection, strict JSON schema validation, cancellation rollback, and sanitized error handling).
  - `tel:16263`: Direct one-tap native dialer handoff via the floating call button (separate `(i)` sheet shows the exact supplied IVR key reference and copy fallback).
- **Simulated / local-only flows**: OTP login/registration, prior-caller matching, directory & bundled offline schematic map, human-representative escalation queue, medical report extraction (known sample byte-hash fixtures only; unknown uploads retain exact originals and mark `needs_review` with zero fabricated findings), QR sharing sessions & read-only doctor viewer, and offline sync/conflict queue.
- **Deferred proposals (`[P]`, intentionally excluded)**: `FEED-05` bookmarks/downloads, `SRCH-05` extra emergency shortcut, `CHAT-06` voice/read-aloud, `DASH-06` global caregiver dashboard selector, `NOT-01` unified notification inbox, and `REC-05` aggregate clinical timeline/summary.

## Replacing Mock Adapters for Future Production Integration

Domain logic and service boundaries are isolated under `src/lib/` and `server/`:

- `src/lib/mockServices.ts` & `src/data/fixtures.ts`: Replace with authorized government directory, feed, OTP/identity, family consent, medical record storage, and server-side QR session APIs.
- `src/lib/storage.ts`: Replace local `localStorage`/IndexedDB persistence with authenticated encrypted sync endpoints while preserving owner/person scoping and conflict reconciliation.
- `server/jiggasha.ts`: Extend or connect to stakeholder-approved clinical knowledge retrieval and human-agent escalation routing when authorized.
