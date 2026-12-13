import React from "react";
import { ShieldAlert, Lock } from "lucide-react";
import { resolveAdminSession } from "@/lib/admin-session";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Footer } from "@/components/layout/footer";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const resolved = await resolveAdminSession();

  if (!resolved.authenticated || !resolved.session) {
    return (
      <div className="flex min-h-screen flex-col justify-between bg-[#F8FAFC] text-[#0F172A]">
        <main className="flex flex-1 items-center justify-center p-6">
          <div className="w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-8 shadow-card">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-[#DC2626]">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-[#0F172A]">
                  Administrator Verification Required
                </h1>
                <p className="text-xs text-[#64748B]">
                  FIXORA Super Admin Portal · Fail-Closed Access Gate
                </p>
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm text-[#0F172A]">
              <p className="font-medium flex items-center gap-2">
                <Lock className="h-4 w-4 text-[#2563EB]" />
                Direct Access Blocked
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[#64748B]">
                {resolved.blockerReason ||
                  "An authenticated administrator identity from the trusted provider could not be verified."}
              </p>
            </div>

            <div className="mt-5 space-y-2 text-xs text-[#64748B]">
              <p className="font-semibold text-[#0F172A]">
                Configuration Checklist:
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  <strong>Local Development:</strong> Set{" "}
                  <code>ADMIN_DEV_AUTH=true</code> and a matching 32+ character{" "}
                  <code>ADMIN_SESSION_EXCHANGE_SECRET</code> in both{" "}
                  <code>Fixora</code> and <code>Fixoraadmin</code>{" "}
                  <code>.env.local</code>, plus <code>ADMIN_SESSION_SECRET</code>.
                </li>
                <li>
                  <strong>Production (Vercel):</strong> Enable Vercel
                  Authentication / Deployment Protection on the production domain
                  so Vercel injects{" "}
                  <code>x-vercel-oidc-passport-token</code> /{" "}
                  <code>_vercel_passport</code> (note: Vercel Hobby does not
                  cover production domains with Vercel Authentication) and set
                  matching <code>VERCEL_PASSPORT_OWNER_ID</code> and{" "}
                  <code>VERCEL_PASSPORT_PROJECT_ID</code> on both{" "}
                  <code>Fixora</code> and <code>Fixora-Admin</code>.
                </li>
              </ul>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <DashboardShell
      user={resolved.session.user}
      authMode={resolved.authMode}
      expiresAt={new Date(resolved.session.expiresAt).toISOString()}
      shouldPersistSession={resolved.shouldSetCookie}
    >
      {children}
    </DashboardShell>
  );
}
