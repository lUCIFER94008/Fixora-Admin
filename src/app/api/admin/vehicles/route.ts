import { NextResponse } from "next/server";
import { backendFetch } from "@/lib/backend-client";
import { requireAdminApiGuard } from "@/lib/proxy-guard";
import { sanitizeId } from "@/lib/utils";
import type { BookingRecord, ComplaintRecord, VehicleRecord } from "@/types/fixora";

export async function GET(req: Request) {
  const guard = await requireAdminApiGuard(req, { rateLimitNamespace: "admin:vehicles" });
  if (!guard.ok) return guard.response;

  const token = guard.session.token;

  // Check if dedicated admin vehicles endpoint exists
  try {
    const direct = await backendFetch<VehicleRecord[] | { vehicles: VehicleRecord[] }>(
      "/api/admin/vehicles",
      { token, retries: 0 }
    );
    const list = Array.isArray(direct) ? direct : direct?.vehicles;
    if (Array.isArray(list)) {
      return guard.applyCookie(
        NextResponse.json({
          vehicles: list,
          vehiclesEndpointAvailable: true,
        })
      );
    }
  } catch {
    // Expected when backend has not yet implemented /api/admin/vehicles
  }

  const [complaintsRes, bookingsRes] = await Promise.allSettled([
    backendFetch<ComplaintRecord[]>("/api/complaints", { token }),
    backendFetch<BookingRecord[] | { bookings: BookingRecord[] }>("/api/bookings", { token }),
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

  const vehicleMap = new Map<string, VehicleRecord>();

  for (const c of complaints) {
    if (c.vehicle_id && typeof c.vehicle_id === "object") {
      const v = c.vehicle_id as VehicleRecord;
      if (v._id) {
        vehicleMap.set(v._id, {
          ...v,
          owner_id: c.owner_id,
          source: "complaints_derived",
        });
      }
    }
  }

  for (const b of bookings) {
    if (b.vehicleId && !vehicleMap.has(b.vehicleId)) {
      const parts = (b.vehicleName || "Unknown Vehicle").split(" ");
      vehicleMap.set(b.vehicleId, {
        _id: b.vehicleId,
        owner_id: {
          _id: b.ownerId,
          name: b.ownerName,
          email: b.ownerEmail,
          phone: b.ownerPhone,
        },
        make: parts[0] || "Vehicle",
        model: parts.slice(1).join(" ") || "—",
        year: 0,
        license_plate: b.vehicleRegNumber || "—",
        mileage: 0,
        fuel_type: "Petrol",
        created_at: b.createdAt,
        source: "complaints_derived",
      });
    } else if (b.vehicleId && vehicleMap.has(b.vehicleId)) {
      const existing = vehicleMap.get(b.vehicleId)!;
      if (!existing.license_plate && b.vehicleRegNumber) {
        existing.license_plate = b.vehicleRegNumber;
      }
      if (!sanitizeId(existing.owner_id) && b.ownerId) {
        existing.owner_id = {
          _id: b.ownerId,
          name: b.ownerName,
          email: b.ownerEmail,
          phone: b.ownerPhone,
        };
      }
    }
  }

  return guard.applyCookie(
    NextResponse.json({
      vehicles: Array.from(vehicleMap.values()),
      vehiclesEndpointAvailable: false,
      note: "FIXORA backend GET /api/vehicles is owner-scoped. Vehicles displayed are real vehicles referenced in complaints and repair bookings; vehicles without complaints/bookings require GET /api/admin/vehicles on the backend.",
    })
  );
}
