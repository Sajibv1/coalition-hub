# CoalitionHub — Multi-Organization Partnership & Resource Clearinghouse

> **SEU CS Spark 2026 Hackathon — Round 1 (Online Preliminary)**
> **Domain:** Domain C — **UN SDG 17: Partnerships for the Goals**
> **UN Target:** **Target 17.17** — *"Encourage and promote effective public, public-private and civil society partnerships, building on the experience and resourcing strategies of partnerships."*

## Overview

**CoalitionHub** is scenario-agnostic partnership and resource coordination infrastructure connecting **public coordination offices**, **private corporate CSR logistics partners**, and **civil society NGOs / volunteer groups**.

Instead of relying on fragmented spreadsheets or chat threads that cause high-visibility zones to be double-served while remote zones go unserved, CoalitionHub provides three concrete engineering mechanisms:

1. **Atomic Claim Leases with Auto-Expiry (`claim_gap_lease` PostgreSQL RPC):**
   Every regional gap is guarded by a `SELECT ... FOR UPDATE` transaction lock. When two organizations claim the same gap simultaneously, one wins (`HTTP 200`) and the second receives a clean **`HTTP 409 Conflict`** paired with the highest-priority unfilled gap in the same scenario. Unfulfilled leases automatically re-open on expiry.
2. **3-Leg Split Coalition Fulfillment:**
   A single regional gap moves through a shared state machine (`open` → `partially_committed` → `coalition_ready` → `in_transit` → `verified`) with typed legs co-owned across sectors:
   - `funding_transport` (Private / Corporate CSR)
   - `supplies` (NGO / Civil Society)
   - `last_mile_delivery` (Public Coordinator / Local Volunteers)
   A database unique constraint on `(gap_id, leg_type)` prevents duplicate leg pledges.
3. **Lightweight Chain-of-Custody & One-Click 4W Export:**
   Short-lived verification codes (`CH-XXXXXX`) are stored as SHA-256 hashes, verified via constant-time comparison (`crypto.timingSafeEqual`), and logged to an append-only `handoff_logs` table. Live **4W Matrix Exports** (`Who`, `What`, `Where`, `When`, `Status`) are available in CSV (with formula-injection neutralization for `=`, `+`, `-`, `@`, `\t`, `\r`) and JSON.

### Scenario-Agnostic Design (Three Pre-Seeded Synthetic Presets)

All three presets run on the exact same schema, state machine, and UI components:
1. **Monsoon Response — Synthetic District** *(Primary Demo Scenario)*
2. **Winter Blanket Drive — Northern Belt**
3. **Rural Mobile Medical Camp**

---

## Pre-Created RBAC Demo Credentials

All demo accounts are pre-created in Supabase Auth with email verification bypassed so evaluators can sign in immediately on `/login` (also documented on `/docs`):

| Role | Display Name | Organization (Synthetic) | Sector | Email | Password |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `admin` | System Admin | District Coordination Secretariat | `public` | `admin@coalitionhub.demo` | `Spark2026!Admin` |
| `coordinator` | Field Coordinator | District Coordination Secretariat | `public` | `coordinator@coalitionhub.demo` | `Spark2026!Coord` |
| `partner` | NGO Partner (Supplies) | Delta Civil Relief Network | `civil_society` | `ngo@coalitionhub.demo` | `Spark2026!Partner` |
| `partner` | Corporate CSR Partner (Transport) | Apex Logistics & CSR Corp | `private` | `corporate@coalitionhub.demo` | `Spark2026!Corp` |

> **Handoff Verification Tip:** On the seeded *Bridge Point Relief Hub (`UPZ-03-W06`)* gap (`in_transit`), demo code `CH-7492` is pre-hashed for immediate verification testing, or issue a fresh code on any `coalition_ready` gap.

---

## Tech Stack & Dependency Versions

- **Next.js** `16.5.3` (App Router, `src/proxy.ts`, React `19.2.0`, TypeScript `5.8.3` strict mode)
- **Supabase** (`@supabase/supabase-js` `^2.90.0`, `@supabase/ssr` `^0.9.0`, PostgreSQL + Auth `getClaims()` + RLS + Realtime, Singapore `ap-southeast-1`)
- **UI:** Tailwind CSS v4 (`@tailwindcss/postcss` `^4.1.10`, `tw-animate-css` `^1.3.4`), `lucide-react` `^0.511.0`, `recharts` `^2.15.3`, `next-themes` `^0.4.6`
- **Validation & Tests:** `zod` `^4.6.7`, `vitest` `^3.2.0`
- **Deployment:** Vercel (`vercel.json` pinned to `"regions": ["sin1"]`)

---

## Local Setup, Build & Run Instructions

### Prerequisites
- Node.js `>= 20` (tested on Node `v24.20.0`)
- A Supabase project (recommended region: Singapore `ap-southeast-1`)

### Step-by-Step

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (never commit .env.local)
cp .env.example .env.local
```

Set the following values in `.env.local`:
- `NEXT_PUBLIC_SUPABASE_URL` — your Supabase project URL
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — modern `sb_publishable_...` key
- `SUPABASE_SECRET_KEY` — server-only `sb_secret_...` key (used for seeding)

```bash
# 3. Apply database schema, indexes, RLS policies, and RPCs
# Run the full contents of:
#   supabase/migrations/202612310001_initial_schema.sql
# in your Supabase SQL Editor.

# 4. Seed 100% synthetic scenarios, organizations, and 4 RBAC demo users
node --env-file=.env.local scripts/seed.mjs

# 5. Run development server
npm run dev

# 6. Production build check
npm run typecheck && npm run lint && npm run build
npm start
```

---

## Repeatable Verification Tests

### 1. Pure Domain Logic Unit Tests (`vitest`)
Covers state machine transitions, coalition readiness, lease expiry/renewal logic, cryptographic handoff verification, and CSV formula-injection sanitization:

```bash
npm test
```

### 2. Live Concurrency Race Test (`tests/claim-race.mjs`)
Fires two simultaneous `POST /api/gaps/[id]/claim` requests as **NGO Partner** and **Corporate CSR Partner** on the same open gap and asserts exactly one `200 OK` and one `409 Conflict` (then releases the lease for repeatability):

```bash
# Against local server (npm run dev)
node --env-file=.env.local tests/claim-race.mjs

# Against live Vercel deployment
TEST_BASE_URL=https://your-deployment.vercel.app node --env-file=.env.local tests/claim-race.mjs
```

### 3. Health Endpoint
`GET /api/health` returns `200 OK` JSON without requiring authentication.

---

## Explicit Labeling of Synthetic Data & Simulations

- **100% Synthetic Data:** All 3 scenarios, 4 organizations, 4 demo accounts, zone codes, and 13 seeded regional gaps are 100% synthetic demonstration data. Zero real personal data (no NIDs, phone numbers, addresses, or real individuals) is stored anywhere.
- **Simulated Expired Lease:** Seeded gap `UPZ-02-W04` (*Embankment Sector 04*) is intentionally initialized with a past `lease_expires_at` timestamp so evaluators can observe automatic lease re-opening immediately.
- **Handoff Code Delivery:** Short-lived verification codes are returned once in the web UI (only SHA-256 hashes are stored in PostgreSQL) rather than dispatched over an external SMS gateway. No SMS/email delivery is mocked as real.

---

## Mandatory Third-Party & Generative AI Disclosures

### Third-Party Open-Source Libraries & Services
- **Next.js / React / Tailwind CSS / Lucide / Recharts / next-themes:** Application framework, responsive layout, icons, chart visualization, and dark/light theme support.
- **Supabase (`@supabase/supabase-js`, `@supabase/ssr`):** Managed PostgreSQL database, Row-Level Security, authentication (`getClaims()`), and Realtime subscriptions.
- **Zod & Vitest:** Input schema validation and automated unit testing.
- **Vercel:** HTTPS production hosting (`sin1`).

### Generative AI Assistance vs. Team Contributions
- **Generative AI Tool Contribution:** An AI coding assistant (Antigravity / Gemini) was used during the 24-hour round to accelerate project scaffolding, SQL migration drafting, TypeScript component generation, and unit test drafting.
- **Team Contributions:** Problem formulation and UN SDG 17.17 alignment, selection and specification of the three core differentiators (atomic claim leases, split 3-leg coalitions, handoff chain-of-custody + 4W CSV sanitization), review and refinement of all SQL/RLS/TypeScript code, Supabase/Vercel infrastructure setup, security verification, live concurrency testing, and demo video production.

---

## Known Limitations

- **No SMS/Offline PWA Queue Yet:** Handoff codes are exchanged via web UI rather than SMS or offline sync queues for disconnected field wards.
- **Matrix Instead of Map Tiles:** A responsive tabular Zone Coverage Matrix is used instead of Leaflet/Mapbox for fast load times and accessibility; GeoJSON ward layers are planned for Round 2.
- **No Background Expiry Notifications:** Expired leases re-open automatically via database and UI checks without a push-notification cron worker.
