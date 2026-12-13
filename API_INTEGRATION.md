# FIXORA Admin — Backend API Integration Reference

All browser requests communicate exclusively with local Next.js App Router proxy routes under `/api/admin/*`. The server proxy attaches the verified administrator JWT (`Authorization: Bearer <token>`) when calling `FIXORA_API_BASE_URL` (`https://fixora-wine.vercel.app`).

---

## 1. Administrator Session & Health

| Admin Proxy Route | Backend Route | Method | Auth / Notes |
| --- | --- | --- | --- |
| `/api/admin/session` | `/api/auth/admin-session` | `POST` (exchange) | Production: resolves `@vercel/passport` (`x-vercel-oidc-passport-token` header or `_vercel_passport` cookie) and forwards `x-vercel-oidc-passport-token` to backend. Local Dev (`ADMIN_DEV_AUTH=true`): HMAC-SHA256 signed `x-fixora-admin-timestamp`, `x-fixora-admin-nonce`, `x-fixora-admin-signature`. |
| `/api/admin/health` | `/api/plans` | `GET` | Measures backend availability and latency. |

## 2. Dashboard Overview & Analytics

| Admin Proxy Route | Backend Routes Called | Notes |
| --- | --- | --- |
| `/api/admin/overview` | `/api/complaints`, `/api/bookings`, `/api/workshops`, `/api/admin/subscriptions`, `/api/payments/history`, `/api/admin/plans`, `/api/admin/stats` | Computes real counts, revenue (strictly from `APPROVED` payments), and chart series. Ignores hardcoded `category_chart`, `monthly_trend`, and `\|\| 12000` fallback from `/api/admin/stats`. |

## 3. Users & Garages

| Admin Proxy Route | Backend Route | Method | Notes |
| --- | --- | --- | --- |
| `/api/admin/users` | `/api/admin/users` (if present), else aggregated from `/api/complaints`, `/api/bookings`, `/api/workshops`, `/api/admin/subscriptions` | `GET` | Never fabricates user data; displays banner when `/api/admin/users` is missing. |
| `/api/admin/users/[id]/status` | `/api/admin/users/[id]/status` | `PATCH` | Proxies account activation/suspension; returns `501` if missing on backend. |
| `/api/admin/workshops` | `/api/workshops` | `GET` | Returns workshops with `owner_id` populated and subscription badges. |
| `/api/admin/workshops/[id]/verify` | `/api/admin/workshops/[id]/verify` | `PUT` / `PATCH` | `PUT` approves verification (`is_verified = true`); `PATCH` attempts rejection with reason (`501` if unimplemented). |
| `/api/admin/workshops/[id]/status` | `/api/admin/workshops/[id]/status` | `PATCH` | Attempts garage suspension/activation (`501` if unimplemented). |

## 4. Vehicles, Complaints & Repair Bookings

| Admin Proxy Route | Backend Route | Method | Notes |
| --- | --- | --- | --- |
| `/api/admin/vehicles` | `/api/admin/vehicles` (if present), else `/api/complaints` & `/api/bookings` | `GET` | Backend `/api/vehicles` is owner-scoped; aggregates real vehicles from complaints/bookings until `/api/admin/vehicles` is added. |
| `/api/admin/complaints` | `/api/complaints` | `GET` | Returns all complaints for `admin` role. |
| `/api/admin/complaints/[id]` | `/api/complaints/[id]` | `GET`, `PATCH` | Supports status updates (`Pending`, `Accepted`, `Inspection`, `Repair Started`, `Waiting Parts`, `Completed`, `Delivered`, `Cancelled`), `technician_notes`, `estimated_cost`. |
| `/api/admin/complaints/[id]/invoice` | `/api/complaints/[id]/invoice` | `GET` | Retrieves complaint repair invoice. |
| `/api/admin/bookings` | `/api/bookings` | `GET` | Supports `status`, `search`, `page`, `limit`. |
| `/api/admin/bookings/[id]/status` | `/api/bookings/[id]/status` | `PATCH` | Transitions booking status (`Pending`, `Accepted`, `In Progress`, `Rejected`, `Completed`, `Cancelled`) + costs. |

## 5. Subscriptions, Razorpay Payments & Invoices

| Admin Proxy Route | Backend Route | Method | Notes |
| --- | --- | --- | --- |
| `/api/admin/plans` | `/api/admin/plans` | `GET`, `POST` | Lists/creates plans. |
| `/api/admin/plans/[id]` | `/api/admin/plans/[id]` | `PATCH`, `DELETE` | Protects `owner_free` (₹0, 1 vehicle, 3 complaints, 5 AI/mo) from modification. |
| `/api/admin/subscriptions` | `/api/admin/subscriptions` | `GET` | Supports `status` and `role` filters. |
| `/api/admin/payments` | `/api/payments/history` | `GET` | Supports `page`, `limit`, `purpose`, `status`, `fromDate`, `toDate`, `search`, `scope=review_queue`. |
| `/api/admin/payments/[paymentId]` | `/api/payments/[paymentId]` | `GET` | Supports `?sync=true` to sync with Razorpay Orders API. |
| `/api/admin/payments/[paymentId]/review` | `/api/payments/[paymentId]/review` | `PATCH` | Idempotent `APPROVE` / `REJECT` on `GATEWAY_VERIFIED` payments. |
| `/api/admin/payments/[paymentId]/refund` | `/api/payments/[paymentId]/refund` | `POST` | Initiates authorized Razorpay refund with audit reason. |
| `/api/admin/payments/[paymentId]/receipt` | `/api/payments/[paymentId]/receipt?format=json` | `GET` | Official receipt metadata. |
| `/api/admin/invoices` | `/api/admin/invoices` (if present), else `/api/complaints/[id]/invoice` | `GET` | Aggregates real complaint invoices. |

## 6. Notifications & Activity Logs

| Admin Proxy Route | Backend Route | Method | Notes |
| --- | --- | --- | --- |
| `/api/admin/notifications` | `/api/notifications`, `/api/admin/notifications` | `GET`, `PATCH`, `POST` | Reads/marks admin notifications; `POST` returns `501` if backend lacks broadcast endpoint (never simulates delivery). |
| `/api/admin/activity-logs` | `/api/admin/activity-logs` (if present), else `/api/payments/history` | `GET` | Reads real `Payment.auditLogs` when centralized audit endpoint is absent. |
