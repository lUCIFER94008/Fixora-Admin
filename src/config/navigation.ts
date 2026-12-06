export interface NavItem {
  title: string;
  href: string;
  icon: string;
  description: string;
  badgeKey?: "pendingPayments" | "pendingVerifications" | "pendingComplaints";
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const SIDEBAR_NAVIGATION: NavGroup[] = [
  {
    label: "OVERVIEW",
    items: [
      {
        title: "Dashboard",
        href: "/dashboard",
        icon: "LayoutDashboard",
        description: "Centralized FIXORA ecosystem overview & real-time telemetry",
      },
    ],
  },
  {
    label: "USER MANAGEMENT",
    items: [
      {
        title: "Vehicle Owners",
        href: "/dashboard/users",
        icon: "Users",
        description: "Manage vehicle owner accounts, entitlements & activity",
      },
      {
        title: "Garage Owners",
        href: "/dashboard/garages",
        icon: "Building2",
        description: "Manage registered workshops, capabilities & performance",
      },
      {
        title: "Garage Verification",
        href: "/dashboard/garage-verification",
        icon: "ShieldCheck",
        description: "Review and verify workshop credentials & documents",
        badgeKey: "pendingVerifications",
      },
    ],
  },
  {
    label: "VEHICLE SERVICES",
    items: [
      {
        title: "Vehicles",
        href: "/dashboard/vehicles",
        icon: "Car",
        description: "Registered fleet directory, ownership & service history",
      },
      {
        title: "Complaints",
        href: "/dashboard/complaints",
        icon: "AlertCircle",
        description: "Track vehicle complaints, GPS locations, photos & status",
        badgeKey: "pendingComplaints",
      },
      {
        title: "AI Diagnostics",
        href: "/dashboard/diagnostics",
        icon: "Cpu",
        description: "AI fault analysis logs, severity trends & plan usage",
      },
      {
        title: "Repair Bookings",
        href: "/dashboard/bookings",
        icon: "CalendarCheck",
        description: "Monitor workshop service slots & repair lifecycle",
      },
      {
        title: "Garage Services",
        href: "/dashboard/services",
        icon: "Wrench",
        description: "Service capabilities offered across verified workshops",
      },
    ],
  },
  {
    label: "FINANCE",
    items: [
      {
        title: "Subscription Plans",
        href: "/dashboard/subscription-plans",
        icon: "Layers",
        description: "Manage owner & garage subscription tiers",
      },
      {
        title: "Active Subscriptions",
        href: "/dashboard/subscriptions",
        icon: "CreditCard",
        description: "Monitor subscriber entitlements, renewals & expiries",
      },
      {
        title: "Payments",
        href: "/dashboard/payments",
        icon: "IndianRupee",
        description: "Razorpay gateway transactions, settlements & refunds",
      },
      {
        title: "Payment Approvals",
        href: "/dashboard/payment-approvals",
        icon: "CheckSquare",
        description: "Manual review queue for verified Razorpay payments",
        badgeKey: "pendingPayments",
      },
      {
        title: "Invoices",
        href: "/dashboard/invoices",
        icon: "FileText",
        description: "Repair invoices and payment receipts",
      },
    ],
  },
  {
    label: "PLATFORM MANAGEMENT",
    items: [
      {
        title: "Notifications",
        href: "/dashboard/notifications",
        icon: "Bell",
        description: "Administrative alerts & broadcast notifications",
      },
      {
        title: "Reports",
        href: "/dashboard/reports",
        icon: "BarChart3",
        description: "Backend-derived reports, CSV & printable exports",
      },
      {
        title: "Emergency Assistance",
        href: "/dashboard/emergency",
        icon: "Siren",
        description: "Highway emergency helpline (1033 / 112) configuration",
      },
      {
        title: "Activity Logs",
        href: "/dashboard/activity-logs",
        icon: "History",
        description: "Administrative audit trail & payment review logs",
      },
      {
        title: "Settings",
        href: "/dashboard/settings",
        icon: "Settings",
        description: "Platform configuration, connection health & session info",
      },
    ],
  },
];

export const ALL_NAV_ITEMS: NavItem[] = SIDEBAR_NAVIGATION.flatMap((g) => g.items);

export function getRouteMeta(pathname: string): {
  title: string;
  section: string;
  description: string;
} {
  for (const group of SIDEBAR_NAVIGATION) {
    const exact = group.items.find((item) => item.href === pathname);
    if (exact) {
      return {
        title: exact.title,
        section: group.label,
        description: exact.description,
      };
    }
  }
  for (const group of SIDEBAR_NAVIGATION) {
    const prefix = group.items.find(
      (item) => item.href !== "/dashboard" && pathname.startsWith(item.href)
    );
    if (prefix) {
      return {
        title: prefix.title,
        section: group.label,
        description: prefix.description,
      };
    }
  }
  return {
    title: "Dashboard",
    section: "OVERVIEW",
    description: "Centralized FIXORA ecosystem overview & real-time telemetry",
  };
}
