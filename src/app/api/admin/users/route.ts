import { NextResponse } from "next/server";
import { backendFetch } from "@/lib/backend-client";
import { requireAdminApiGuard } from "@/lib/proxy-guard";
import { sanitizeId } from "@/lib/utils";
import type {
  BookingRecord,
  ComplaintRecord,
  DerivedUserSummary,
  PopulatedUserRef,
  SubscriptionRecord,
  WorkshopRecord,
} from "@/types/fixora";

export async function GET(req: Request) {
  const guard = await requireAdminApiGuard(req, { rateLimitNamespace: "admin:users" });
  if (!guard.ok) return guard.response;

  const token = guard.session.token;

  // Check whether dedicated /api/admin/users exists on backend first
  try {
    const direct = await backendFetch<{ users: DerivedUserSummary[] } | DerivedUserSummary[]>(
      "/api/admin/users",
      { token, retries: 0 }
    );
    const list = Array.isArray(direct) ? direct : direct?.users;
    if (Array.isArray(list)) {
      return guard.applyCookie(
        NextResponse.json({
          users: list,
          usersEndpointAvailable: true,
        })
      );
    }
  } catch {
    // Expected when backend has not yet implemented /api/admin/users; aggregate from real records below
  }

  const [complaintsRes, bookingsRes, workshopsRes, subsRes] = await Promise.allSettled([
    backendFetch<ComplaintRecord[]>("/api/complaints", { token }),
    backendFetch<BookingRecord[] | { bookings: BookingRecord[] }>("/api/bookings", { token }),
    backendFetch<WorkshopRecord[]>("/api/workshops", { token }),
    backendFetch<{ subscriptions: SubscriptionRecord[] }>("/api/admin/subscriptions", {
      token,
    }),
  ]);

  const complaints =
    complaintsRes.status === "fulfilled" && Array.isArray(complaintsRes.value)
      ? complaintsRes.value
      : [];
  const bookings =
    bookingsRes.status === "fulfilled"
      ? Array.isArray(bookingsRes.value)
        ? bookingsRes.value
        : Array.isArray(bookingsRes.value?.bookings)
          ? bookingsRes.value.bookings
          : []
      : [];
  const workshops =
    workshopsRes.status === "fulfilled" && Array.isArray(workshopsRes.value)
      ? workshopsRes.value
      : [];
  const subscriptions =
    subsRes.status === "fulfilled" && Array.isArray(subsRes.value?.subscriptions)
      ? subsRes.value.subscriptions
      : [];

  const userMap = new Map<
    string,
    DerivedUserSummary & { vehicleIds: Set<string> }
  >();

  const ensureUser = (
    id: string,
    role: "owner" | "workshop",
    info?: Partial<PopulatedUserRef> & { created_at?: string }
  ) => {
    if (!id) return null;
    let entry = userMap.get(id);
    if (!entry) {
      entry = {
        _id: id,
        name: info?.name || "Unnamed User",
        email: info?.email || "",
        phone: info?.phone || "",
        role,
        vehiclesCount: 0,
        complaintsCount: 0,
        bookingsCount: 0,
        subscriptionPlan: role === "owner" ? "Free" : "Starter / Unverified",
        subscriptionStatus: "UNKNOWN",
        accountStatus: "Active (Inferred)",
        registeredAt: info?.created_at || null,
        source: "aggregated_backend_records",
        vehicleIds: new Set<string>(),
      };
      userMap.set(id, entry);
    } else {
      if (info?.name && entry.name === "Unnamed User") entry.name = info.name;
      if (info?.email && !entry.email) entry.email = info.email;
      if (info?.phone && !entry.phone) entry.phone = info.phone;
    }
    return entry;
  };

  for (const w of workshops) {
    const ownerRef = typeof w.owner_id === "object" ? w.owner_id : undefined;
    const ownerId = sanitizeId(w.owner_id);
    const entry = ensureUser(ownerId, "workshop", {
      name: ownerRef?.name || w.name,
      email: ownerRef?.email,
      phone: ownerRef?.phone || w.phone,
      created_at: w.created_at,
    });
    if (entry && w.subscriptionPlan) {
      entry.subscriptionPlan = w.subscriptionPlan;
    }
  }

  for (const c of complaints) {
    const ownerRef = typeof c.owner_id === "object" ? c.owner_id : undefined;
    const ownerId = sanitizeId(c.owner_id);
    const entry = ensureUser(ownerId, "owner", {
      name: ownerRef?.name,
      email: ownerRef?.email,
      phone: ownerRef?.phone,
      created_at: c.created_at,
    });
    if (entry) {
      entry.complaintsCount += 1;
      const vId = sanitizeId(c.vehicle_id);
      if (vId) entry.vehicleIds.add(vId);
      if (
        c.created_at &&
        (!entry.registeredAt || new Date(c.created_at) < new Date(entry.registeredAt))
      ) {
        entry.registeredAt = c.created_at;
      }
    }
  }

  for (const b of bookings) {
    const entry = ensureUser(b.ownerId, "owner", {
      name: b.ownerName,
      email: b.ownerEmail,
      phone: b.ownerPhone,
      created_at: b.createdAt,
    });
    if (entry) {
      entry.bookingsCount += 1;
      if (b.vehicleId) entry.vehicleIds.add(b.vehicleId);
    }
  }

  for (const s of subscriptions) {
    const entry = ensureUser(s.userId, s.userRole, {
      name: s.user?.name,
      email: s.user?.email,
      phone: s.user?.phone,
      created_at: s.createdAt,
    });
    if (entry) {
      if (
        entry.subscriptionStatus === "UNKNOWN" ||
        s.subscriptionStatus === "ACTIVE"
      ) {
        entry.subscriptionPlan = s.planName;
        entry.subscriptionStatus = s.subscriptionStatus;
      }
    }
  }

  const users: DerivedUserSummary[] = Array.from(userMap.values()).map(
    ({ vehicleIds, ...rest }) => ({
      ...rest,
      vehiclesCount: vehicleIds.size,
    })
  );

  return guard.applyCookie(
    NextResponse.json({
      users,
      usersEndpointAvailable: false,
      note: "FIXORA backend does not yet expose GET /api/admin/users. Records shown are aggregated strictly from real complaints, bookings, workshops, and subscriptions.",
    })
  );
}
