# FIXORA Admin — Deployment & Security Guide

## 1. Vercel Project Settings

- **Framework Preset**: `Next.js`
- **Package Manager**: `npm`
- **Build Command**: `npm run build`
- **Install Command**: `npm install`
- **Node.js Version**: `20.x` (matches `"engines": { "node": ">=20.0.0" }`)
- **Root Directory**: `.` (root of `Fixora-Admin`)

No `vercel.json` is needed; Next.js App Router and `next.config.ts` security headers are detected automatically.

---

## 2. Production Environment Variables (Vercel Dashboard)

Configure the following variables in Vercel Project Settings → Environment Variables (Production):

| Variable | Visibility | Value / Instructions |
| --- | --- | --- |
| `FIXORA_API_BASE_URL` | Private (Server) | `https://fixora-wine.vercel.app` |
| `ADMIN_SESSION_SECRET` | Private (Server) | Unique 64-char random hex string (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) |
| `ADMIN_SESSION_TTL_SECONDS` | Private (Server) | `28800` (8 hours) |
| `ADMIN_DEV_AUTH` | Private (Server) | `false` (**MUST NEVER** be `true` in production) |
| `VERCEL_PASSPORT_OWNER_ID` | Private (Server) | Vercel team/owner ID (`team_QBoS2YUJWbrLPNDFRA0BEk5n`) — must match `Fixora` backend env |
| `VERCEL_PASSPORT_PROJECT_ID` | Private (Server) | Vercel project ID of `Fixora-Admin` (`prj_nN70RMZYTSNNjZj5hl8lEaxUNceR`) — must match `Fixora` backend env |
| `NEXT_PUBLIC_APP_URL` | Public | `https://admin-nine-kappa-52.vercel.app` |
| `NEXT_PUBLIC_CUSTOMER_WEB_URL` | Public | `https://fixora-wine.vercel.app` |
| `NEXT_PUBLIC_ADMIN_WEB_URL` | Public | `https://admin-nine-kappa-52.vercel.app` |
| `NEXT_PUBLIC_APP_VERSION` | Public | `1.0.0` |

---

## 3. Critical Production Authorization & Vercel Plan Verification

The FIXORA backend (`POST /api/auth/admin-session`) authenticates production admin requests using `@vercel/passport` (`x-vercel-oidc-passport-token` header, resolved in `Fixora-Admin` from either `x-vercel-oidc-passport-token` or the `_vercel_passport` cookie) with `ownerId: team_QBoS2YUJWbrLPNDFRA0BEk5n`, `projectId: prj_nN70RMZYTSNNjZj5hl8lEaxUNceR`, and `environment: "production"`, and restricts access to `email === "admin@fixora.com"` with `role: "admin"`.

> **IMPORTANT VERIFICATIONS REQUIRED BEFORE PRODUCTION GO-LIVE**:
> 1. **Vercel Authentication on Production Domain**: `@vercel/passport` requires **Vercel Authentication (Deployment Protection)** to be active on the **production domain** (`admin-nine-kappa-52.vercel.app`) so Vercel injects `x-vercel-oidc-passport-token` / `_vercel_passport`. Standard Protection on Vercel Hobby protects Preview deployments only and does **not** enforce Vercel Authentication on production domains.
> 2. **Vercel Account Email vs `ADMIN_EMAIL` (`admin@fixora.com`)**: `Fixora/src/app/api/auth/admin-session/route.ts` currently hardcodes `ADMIN_EMAIL = "admin@fixora.com"` and rejects any `@vercel/passport` token whose `identity.email` is not `"admin@fixora.com"`. Unless your Vercel login email is `admin@fixora.com`, the backend must also allowlist your verified Vercel Passport email (e.g., via `ADMIN_PASSPORT_EMAILS`) while still mapping to the `admin@fixora.com` MongoDB `admin` user.
> 3. **Fail-Closed Guarantee**: When `x-vercel-oidc-passport-token` / `_vercel_passport` is absent in production, `Fixora-Admin` **fails closed** (`401` on all `/api/admin/*` routes and blocks `/dashboard` rendering).

---

## 4. GitHub Publishing Checklist

1. Verify Git identity belongs to the repository owner (`lUCIFER94008`) with their verified GitHub email:
   ```bash
   git config user.name
   git config user.email
   git remote -v
   ```
2. Keep the repository **private**.
3. Verify `.env.local` is ignored (`git status`) and never committed.
4. Reconcile any existing remote history (`git fetch origin`, `git pull --rebase` if needed) without force-pushing (`--force` is prohibited).
