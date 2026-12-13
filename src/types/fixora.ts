export type UserRole = "admin" | "owner" | "workshop";

export interface AdminUserProfile {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  profile_image?: string;
  created_at?: string;
}

export interface SessionInfoResponse {
  authenticated: boolean;
  authMode: "dev_exchange" | "vercel_passport" | "cookie" | "unauthenticated";
  user: AdminUserProfile | null;
  expiresAt?: string;
  backendReachable: boolean;
  blockerReason?: string;
}

export interface PopulatedUserRef {
  _id: string;
  name?: string;
  email?: string;
  phone?: string;
  profile_image?: string;
  role?: UserRole;
}

export interface VehicleRecord {
  _id: string;
  owner_id: string | PopulatedUserRef;
  make: string;
  model: string;
  year: number;
  license_plate: string;
  mileage: number;
  fuel_type: "Electric" | "Hybrid" | "Petrol" | "Diesel";
  image?: string;
  created_at?: string;
  source?: "complaints_derived" | "vehicles_api";
}

export interface WorkshopRecord {
  _id: string;
  owner_id: string | PopulatedUserRef;
  name: string;
  address: string;
  phone: string;
  services: string[];
  capacity: number;
  is_verified: boolean;
  rating: number;
  review_count: number;
  city?: string;
  state?: string;
  pincode?: string;
  working_hours?: string;
  current_status?: string;
  about?: string;
  latitude?: number;
  longitude?: number;
  emergency_contact?: string;
  cover_image?: string;
  experience_years?: number;
  supported_vehicles?: string[];
  certifications?: string[];
  gst_number?: string;
  map_location?: string;
  accept_bookings?: boolean;
  auto_accept?: boolean;
  max_daily_bookings?: number;
  working_days?: string[];
  isFeatured?: boolean;
  isPriority?: boolean;
  subscriptionPlan?: string | null;
  created_at?: string;
}

export type ComplaintStatus =
  | "Pending"
  | "Accepted"
  | "Inspection"
  | "Repair Started"
  | "Waiting Parts"
  | "Completed"
  | "Delivered"
  | "Cancelled";

export type ComplaintPriority = "Low" | "Normal" | "High" | "Urgent";

export interface AIDiagnosticsPayload {
  category?: string;
  detected_faults?: string[];
  severity?: "Low" | "Medium" | "High" | "Critical";
  recommended_action?: string;
  estimated_cost_range?: { min: number; max: number };
  estimated_time?: string;
  confidence_score?: number;
}

export interface ComplaintLocationDetails {
  latitude?: number;
  longitude?: number;
  address?: string;
  street?: string;
  locality?: string;
  city?: string;
  district?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  accuracy?: number;
  source?: string;
  timestamp?: string;
}

export interface ComplaintRecord {
  _id: string;
  owner_id: string | PopulatedUserRef;
  vehicle_id: string | VehicleRecord;
  workshop_id?: string | PopulatedUserRef;
  booking_id?: string;
  assigned_mechanic_id?: string;
  title: string;
  description: string;
  category?: string;
  location?: string;
  images?: string[];
  image_url?: string;
  voice_url?: string;
  video_url?: string;
  repair_images?: string[];
  latitude?: number;
  longitude?: number;
  address?: string;
  street?: string;
  locality?: string;
  city?: string;
  district?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  locationAccuracy?: number;
  locationSource?: "gps" | "map_pin" | "manual" | "unknown";
  locationTimestamp?: string;
  locationDetails?: ComplaintLocationDetails;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  estimated_cost?: number;
  estimated_completion?: string;
  technician_notes?: string;
  ai_diagnostics?: AIDiagnosticsPayload;
  created_at?: string;
  updated_at?: string;
}

export type BookingStatus =
  | "Pending"
  | "Accepted"
  | "In Progress"
  | "Rejected"
  | "Completed"
  | "Cancelled";

export interface BookingRecord {
  _id: string;
  bookingId: string;
  ownerId: string;
  ownerName: string;
  ownerPhone?: string;
  ownerEmail?: string;
  vehicleId: string;
  vehicleName: string;
  vehicleRegNumber?: string;
  workshopId: string;
  workshopName: string;
  complaintId?: string;
  serviceType?: string;
  complaintDescription?: string;
  bookingDate?: string;
  preferredDate: string;
  preferredTime: string;
  notes?: string;
  status: BookingStatus;
  estimatedCost?: number;
  finalCost?: number;
  estimatedAmount?: number;
  paymentStatus?: "UNPAID" | "PENDING_REVIEW" | "PAID" | "FAILED" | "REFUNDED";
  paymentId?: string;
  invoiceId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface SubscriptionPlanRecord {
  _id?: string;
  planId: string;
  name: string;
  userRole: "owner" | "workshop";
  role?: "owner" | "workshop";
  description: string;
  amount: number;
  price?: number;
  yearlyAmount?: number | null;
  monthlyAmount?: number | null;
  currency: string;
  billingCycle: "free" | "monthly" | "yearly";
  durationDays: number;
  vehicleLimit: number;
  complaintLimit: number;
  aiUsageLimit: number;
  staffLimit: number;
  features: string[];
  featureFlags: Record<string, boolean | undefined>;
  isRecommended: boolean;
  isPopular?: boolean;
  isActive: boolean;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface SubscriptionRecord {
  _id: string;
  userId: string;
  userRole: "owner" | "workshop";
  planId: string;
  planName: string;
  amount: number;
  currency: string;
  billingCycle: "free" | "monthly" | "yearly";
  vehicleLimit: number;
  complaintLimit: number;
  aiUsageLimit: number;
  staffLimit: number;
  startDate: string;
  expiryDate?: string | null;
  paymentStatus: "FREE" | "PENDING" | "PAID" | "FAILED" | "CANCELLED";
  subscriptionStatus: "ACTIVE" | "PENDING" | "EXPIRED" | "CANCELLED" | "REPLACED";
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  user?: {
    _id: string;
    name?: string;
    email?: string;
    phone?: string;
    role?: string;
  } | null;
  createdAt?: string;
  updatedAt?: string;
}

export type PaymentPurpose =
  | "REPAIR_BOOKING"
  | "REPAIR_INVOICE"
  | "REPAIR_SERVICE"
  | "SUBSCRIPTION_PLAN"
  | "PLATFORM_FEE";

export type PaymentLifecycleStatus =
  | "CREATED"
  | "ORDER_CREATED"
  | "PAYMENT_PENDING"
  | "GATEWAY_VERIFIED"
  | "PENDING_REVIEW"
  | "APPROVED"
  | "REJECTED"
  | "FAILED"
  | "CANCELLED"
  | "REFUND_PENDING"
  | "REFUNDED"
  | "EXPIRED";

export interface PaymentAuditEntry {
  action: string;
  actorId: string;
  actorRole: string;
  note?: string;
  previousStatus?: string;
  nextStatus?: string;
  timestamp: string;
}

export interface PaymentRecord {
  _id: string;
  userId: string;
  userRole: "owner" | "workshop" | "admin";
  garageId?: string;
  workshopOwnerUserId?: string;
  bookingId?: string;
  invoiceId?: string;
  complaintId?: string;
  subscriptionId?: string;
  planId?: string;
  billingCycle?: string;
  purpose: PaymentPurpose;
  internalPaymentReference: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  baseAmount: number;
  taxAmount: number;
  platformFee: number;
  discountAmount: number;
  amount: number;
  amountPaise: number;
  currency: string;
  paymentMethod?: string;
  gatewayStatus: string;
  reviewStatus: "NOT_REQUIRED" | "PENDING_REVIEW" | "APPROVED" | "REJECTED";
  finalStatus: PaymentLifecycleStatus;
  settlementStatus: string;
  reviewerId?: string;
  reviewerRole?: string;
  reviewReason?: string;
  reviewedAt?: string;
  refundId?: string;
  refundStatus: "NONE" | "REFUND_PENDING" | "REFUNDED" | "REFUND_FAILED";
  refundAmount?: number;
  refundReason?: string;
  refundedAt?: string;
  failureReason?: string;
  auditLogs: PaymentAuditEntry[];
  metadata?: Record<string, unknown>;
  createdAt?: string;
  updatedAt?: string;
}

export interface NotificationRecord {
  _id: string;
  user_id: string;
  title: string;
  message: string;
  type: "info" | "success" | "warning" | "error";
  read: boolean;
  created_at?: string;
}

export interface InvoiceRecord {
  _id: string;
  complaint_id: string;
  workshop_id: string;
  owner_id: string;
  items: Array<{ description: string; cost: number }>;
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  status: "Unpaid" | "Paid";
  booking_id?: string;
  payment_id?: string;
  payment_status?: string;
  created_at?: string;
}

export interface DerivedUserSummary {
  _id: string;
  name: string;
  email: string;
  phone: string;
  role: "owner" | "workshop";
  vehiclesCount: number;
  complaintsCount: number;
  bookingsCount: number;
  subscriptionPlan: string;
  subscriptionStatus: string;
  accountStatus: string;
  registeredAt: string | null;
  source: string;
}

export interface AdminActivityEvent {
  id: string;
  actorId: string;
  actorRole: string;
  action: string;
  target: string;
  previousStatus?: string;
  nextStatus?: string;
  note?: string;
  timestamp: string;
  source: "payment_audit" | "admin_session" | "local_mutation";
}

export interface EnvValidationSummary {
  environment: string;
  apiBaseUrl: string;
  sessionSecretValid: boolean;
  exchangeSecretValid: boolean;
  devAuthEnabled: boolean;
  devAuthAllowed: boolean;
  vercelPassportOwnerConfigured: boolean;
  vercelPassportProjectConfigured: boolean;
  vercelPassportOwnerId: string | null;
  vercelPassportProjectId: string | null;
}

export interface BackendHealthStatus {
  reachable: boolean;
  statusCode?: number;
  latencyMs?: number;
  baseUrl: string;
  checkedAt: string;
  error?: string;
  envSummary?: EnvValidationSummary;
}
