import React from "react";
import { Badge, type BadgeProps } from "@/components/ui/badge";

const STATUS_VARIANTS: Record<string, BadgeProps["variant"]> = {
  // Complaints
  Pending: "warning",
  Accepted: "default",
  Inspection: "default",
  "Repair Started": "default",
  "Waiting Parts": "warning",
  Completed: "success",
  Delivered: "success",
  Cancelled: "danger",

  // Bookings
  "In Progress": "default",
  Rejected: "danger",

  // Priorities / Severities
  Low: "secondary",
  Normal: "default",
  Medium: "warning",
  High: "warning",
  Urgent: "danger",
  Critical: "danger",

  // Subscriptions & Payments
  ACTIVE: "success",
  PAID: "success",
  APPROVED: "success",
  GATEWAY_VERIFIED: "default",
  CAPTURED: "success",
  FREE: "secondary",
  PENDING: "warning",
  PENDING_REVIEW: "warning",
  PAYMENT_PENDING: "warning",
  ORDER_CREATED: "secondary",
  CREATED: "secondary",
  REFUND_PENDING: "warning",
  REFUNDED: "secondary",
  EXPIRED: "secondary",
  REPLACED: "secondary",
  REJECTED: "danger",
  FAILED: "danger",
  CANCELLED: "danger",
  UNPAID: "warning",
  Unpaid: "warning",
  Paid: "success",

  // Verification / Account
  Verified: "success",
  Unverified: "warning",
  Open: "success",
  Suspended: "danger",
  Closed: "secondary",
};

export function StatusBadge({ status }: { status?: string | null }) {
  const label = status?.trim() || "Unknown";
  const variant = STATUS_VARIANTS[label] || "secondary";
  return <Badge variant={variant}>{label}</Badge>;
}
