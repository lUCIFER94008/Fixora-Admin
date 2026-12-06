# FIXORA Admin

Centralized Super Admin portal for the **FIXORA** ecosystem — managing vehicle owners, garage owners, registered vehicles, complaints, AI diagnostics, repair bookings, subscription plans, Razorpay payments, notifications, reports, and emergency helpline visibility through the single FIXORA backend and MongoDB database.

- **Customer Website & Backend**: https://fixora-wine.vercel.app/
- **Main Repository**: https://github.com/lUCIFER94008/Fixora
- **Admin Repository**: https://github.com/lUCIFER94008/Fixora-Admin
- **Developer**: [R7](https://r7-online.vercel.app/)

---

## Technology Stack

- **Framework**: Next.js 15 (App Router)
- **Language**: TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`)
- **UI & Styling**: Tailwind CSS v3 + Shadcn-style UI primitives + Lucide React
- **Charts**: Recharts
- **Data Fetching & Cache Sync**: TanStack Query v5
- **Validation & Forms**: React Hook Form + Zod
- **Authentication**: Passwordless server-side administrator session exchange (`@vercel/passport` in production, HMAC-SHA256 signed local dev exchange when `ADMIN_DEV_AUTH=true`), backed by AES-256-GCM sealed HttpOnly cookies.

---

## Direct Dashboard Access & Security Architecture

- `/` and `/login` redirect directly to `/dashboard`.
- No email/password login form, registration page, or hardcoded credentials exist.
- All backend calls go through authenticated Next.js server-side proxy routes (`/api/admin/*`) that:
  1. Verify the encrypted HttpOnly `fixora_admin_session` cookie (or exchange `@vercel/passport` / local HMAC exchange).
  2. Enforce same-origin CSRF checks on all mutations.
  3. Apply sliding-window rate limiting.
  4. Validate inputs with Zod before calling `FIXORA_API_BASE_URL`.
- If a trusted administrator identity is missing, `/dashboard` and all `/api/admin/*` routes **fail closed**.

---

## Local Development Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create `.env.local` from `.env.example`:
   ```bash
   cp .env.example .env.local
   ```

3. Generate a 64-character hex `ADMIN_SESSION_SECRET`:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

4. For local development against a local FIXORA backend (`http://localhost:3000`):
   - Set `FIXORA_API_BASE_URL=http://localhost:3000`
   - Set `ADMIN_DEV_AUTH=true` in **both** `Fixora/.env.local` and `Fixoraadmin/.env.local`
   - Set the **same** 32+ char `ADMIN_SESSION_EXCHANGE_SECRET` in both `.env.local` files.

5. Validate and run:
   ```bash
   npm run typecheck
   npm run lint
   npm run build
   npm run dev
   ```
   Open http://localhost:3001 (automatically redirects to `/dashboard`).
