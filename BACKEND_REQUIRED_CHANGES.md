# BACKEND_REQUIRED_CHANGES.md

While inspecting the existing **FIXORA** backend (`https://github.com/lUCIFER94008/Fixora`), several administrative endpoints required for full Super Admin management were either missing, owner-scoped, or returning hardcoded placeholder values. Per FIXORA Admin requirements, missing endpoints are **not** replaced with mock data; instead, they are documented below for implementation in the FIXORA backend.

---

## 1. Remove Mock Fallbacks in `/api/admin/stats` & `/api/admin/reports/*`

- **Current State**:
  - `src/app/api/admin/stats/route.ts` uses `|| 12000` fallback on `total_revenue` and returns hardcoded `category_chart` and `monthly_trend` objects.
  - `src/app/api/admin/reports/csv/route.ts` and `src/app/api/admin/reports/pdf/route.ts` return hardcoded static strings (`Total Users: 28`) and lack admin JWT authorization!
- **Required Change**:
  - Require `verifyUser(req)` with `role === "admin"` on both report routes.
  - Compute real MongoDB aggregations (`Complaint.aggregate`, `Payment.aggregate`, `User.aggregate`) with zero hardcoded fallback numbers.

## 2. User Directory & Account Suspension (`GET /api/admin/users`, `PATCH /api/admin/users/[id]/status`)

- **Route**: `GET /api/admin/users`
  - **Auth**: `Bearer <admin_jwt>` (`role === "admin"`)
  - **Query Params**: `?role=owner|workshop&status=ACTIVE|SUSPENDED&search=...&page=1&limit=20`
  - **Response**: `{ users: Array<{ _id, name, email, phone, role, plan, planId, accountStatus, vehiclesCount, complaintsCount, bookingsCount, created_at }>, pagination }` (strictly excluding `password_hash`, `password`, `resetToken`, `otp`).
- **Route**: `PATCH /api/admin/users/[id]/status`
  - **Auth**: `Bearer <admin_jwt>` (`role === "admin"`)
  - **Request Body**: `{ "status": "ACTIVE" | "SUSPENDED", "reason": "string" }`
  - **Model Change**: Add `accountStatus: { type: String, enum: ["ACTIVE", "SUSPENDED"], default: "ACTIVE" }` to `UserSchema` and enforce it in `auth.ts` / `verifyUser`.
  - **Response**: `{ success: true, user }` + write `AdminActivityLog` entry.

## 3. Fleet-Wide Vehicle Listing (`GET /api/admin/vehicles`)

- **Current State**: `GET /api/vehicles` filters `{ owner_id: tokenUser._id }`, returning only vehicles owned by the caller.
- **Route**: `GET /api/admin/vehicles`
  - **Auth**: `Bearer <admin_jwt>` (`role === "admin"`)
  - **Query Params**: `?search=&fuel_type=&page=1&limit=20`
  - **Response**: `{ vehicles: Array<Vehicle & { owner_id: PopulatedUser }>, pagination }`

## 4. Garage Verification Rejection & Garage Suspension

- **Route**: `PATCH /api/admin/workshops/[id]/verify`
  - **Auth**: `Bearer <admin_jwt>` (`role === "admin"`)
  - **Request Body**: `{ "decision": "APPROVE" | "REJECT", "reason": "string" }`
  - **Model Change**: Add `verificationStatus: "PENDING" | "APPROVED" | "REJECTED"`, `verificationReason: string`, `verificationDocuments: string[]`, `verifiedAt: Date`, `verifiedBy: string` to `WorkshopSchema`.
- **Route**: `PATCH /api/admin/workshops/[id]/status`
  - **Auth**: `Bearer <admin_jwt>` (`role === "admin"`)
  - **Request Body**: `{ "status": "Open" | "Suspended" | "Closed", "reason": "string" }`

## 5. Admin Assignment of Garages on Complaints (`PATCH /api/complaints/[id]`)

- **Current State**: `src/app/api/complaints/[id]/route.ts` only sets `comp.workshop_id = tokenUser._id` when `tokenUser.role === "workshop"`.
- **Required Change**: Allow `role === "admin"` to pass `workshop_id` in `PATCH /api/complaints/[id]` (validating that the target workshop/user exists) and dispatch a notification to the assigned garage.

## 6. Dedicated Invoices & AI Diagnostics Admin Endpoints

- **Route**: `GET /api/admin/invoices`
  - **Auth**: `Bearer <admin_jwt>` (`role === "admin"`)
  - **Response**: `{ invoices: IInvoice[], pagination }`
- **Route**: `GET /api/admin/diagnostics`
  - **Auth**: `Bearer <admin_jwt>` (`role === "admin"`)
  - **Response**: `{ diagnostics: Array<...>, usageByPlan: Array<...> }`

## 7. Admin Broadcast / Targeted Notifications (`POST /api/admin/notifications`)

- **Current State**: `/api/notifications` only queries and marks notifications for `tokenUser._id`.
- **Route**: `POST /api/admin/notifications`
  - **Auth**: `Bearer <admin_jwt>` (`role === "admin"`)
  - **Request Body**: `{ "audience": "all" | "owners" | "workshops" | "selected", "userIds"?: string[], "title": string, "message": string, "type": "info" | "success" | "warning" | "error" }`
  - **Response**: `{ success: true, recipientCount: number }`

## 8. Persistent Administrative Activity Audit Logs (`GET /api/admin/activity-logs`)

- **Current State**: Only `Payment.auditLogs` persists review/refund actions.
- **Model**: Create `AdminActivityLog` (`actorId`, `actorEmail`, `action`, `targetType`, `targetId`, `previousState`, `nextState`, `reason`, `result`, `createdAt`).
- **Route**: `GET /api/admin/activity-logs` (`role === "admin"`), returning paginated audit logs across all admin mutations.

## 9. `@vercel/passport` Production Identity & Environment Alignment (`POST /api/auth/admin-session`)

- **Current State**:
  - `src/app/api/auth/admin-session/route.ts` expects `VERCEL_PASSPORT_OWNER_ID` and `VERCEL_PASSPORT_PROJECT_ID` in the `Fixora` production deployment (`https://fixora-wine.vercel.app`) and requires `identity.email?.trim().toLowerCase() === "admin@fixora.com"`.
  - If the Vercel Authentication user logging into `https://admin-nine-kappa-52.vercel.app` uses their Vercel account email (e.g., `mohammedrizwan9c@gmail.com`) rather than `admin@fixora.com`, `admin-session` currently returns `403 Forbidden`.
- **Required Change**:
  - Configure `VERCEL_PASSPORT_OWNER_ID=team_QBoS2YUJWbrLPNDFRA0BEk5n` and `VERCEL_PASSPORT_PROJECT_ID=prj_nN70RMZYTSNNjZj5hl8lEaxUNceR` on the **Fixora** production backend deployment on Vercel.
  - Support an explicit allowlist `ADMIN_PASSPORT_EMAILS` (e.g., `admin@fixora.com,mohammedrizwan9c@gmail.com`) in `POST /api/auth/admin-session` so verified Vercel Passport tokens belonging to authorized team administrators can exchange into the `admin@fixora.com` session.
  - Ensure **Vercel Authentication** is enabled on the **production** deployment of `Fixora-Admin` (note: Vercel Hobby Deployment Protection covers Preview deployments only and does not enforce Vercel Authentication on production domains).
