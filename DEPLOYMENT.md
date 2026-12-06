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
| `VERCEL_PASSPORT_OWNER_ID` | Private (Server) | Same Vercel team/owner ID configured on `Fixora` backend |
| `VERCEL_PASSPORT_PROJECT_ID` | Private (Server) | Vercel project ID of `Fixora-Admin` (must match `Fixora` backend env) |
| `NEXT_PUBLIC_APP_URL` | Public | Production URL of `Fixora-Admin` |
| `NEXT_PUBLIC_CUSTOMER_WEB_URL` | Public | `https://fixora-wine.vercel.app` |
| `NEXT_PUBLIC_ADMIN_WEB_URL` | Public | `https://admin-nine-kappa-52.vercel.app` |
| `NEXT_PUBLIC_APP_VERSION` | Public | `1.0.0` |

---

## 3. Critical Production Authorization & Vercel Plan Verification

The FIXORA backend (`POST /api/auth/admin-session`) authenticates production admin requests using `@vercel/passport` (`x-vercel-passport` header) and restricts access to `admin@fixora.com` with `role: "admin"`.

> **IMPORTANT VERIFICATION REQUIRED BEFORE PRODUCTION GO-LIVE**:
> - `@vercel/passport` requires **Vercel Authentication (Deployment Protection)** to be active on the **production domain** so Vercel injects the signed `x-vercel-passport` header on incoming requests.
> - **Vercel Hobby Plan Limitation**: Standard Protection on Vercel Hobby protects Preview deployments by default and does **not** automatically enforce Vercel Authentication on custom/production domains.
> - Do **not** deploy an unprotected production domain. If Vercel Authentication cannot be enabled on the production domain under your current plan:
>   1. Either configure a Vercel plan/deployment protection tier that covers the production domain with Vercel Authentication (`x-vercel-passport`), **or**
>   2. Integrate a dedicated OIDC/SSO administrator identity provider (e.g., Auth0 / Google Workspace OIDC restricted to verified admin email) on both `Fixora-Admin` and `Fixora/src/app/api/auth/admin-session/route.ts`.
> - When `x-vercel-passport` is absent in production, `Fixora-Admin` **fails closed** (`401` on API routes and blocks `/dashboard` rendering).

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
