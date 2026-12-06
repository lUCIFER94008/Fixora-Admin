"use client";

import React, { createContext, useContext, useState } from "react";
import type { AdminUserProfile } from "@/types/fixora";

interface AdminSessionContextValue {
  user: AdminUserProfile;
  authMode: "dev_exchange" | "vercel_passport" | "cookie" | "unauthenticated";
  expiresAt?: string;
  globalSearch: string;
  setGlobalSearch: (value: string) => void;
}

const AdminSessionContext = createContext<AdminSessionContextValue | null>(null);

export function AdminSessionProvider({
  user,
  authMode,
  expiresAt,
  children,
}: {
  user: AdminUserProfile;
  authMode: "dev_exchange" | "vercel_passport" | "cookie" | "unauthenticated";
  expiresAt?: string;
  children: React.ReactNode;
}) {
  const [globalSearch, setGlobalSearch] = useState("");

  return (
    <AdminSessionContext.Provider
      value={{ user, authMode, expiresAt, globalSearch, setGlobalSearch }}
    >
      {children}
    </AdminSessionContext.Provider>
  );
}

export function useAdminSession() {
  const ctx = useContext(AdminSessionContext);
  if (!ctx) {
    throw new Error("useAdminSession must be used inside AdminSessionProvider");
  }
  return ctx;
}
