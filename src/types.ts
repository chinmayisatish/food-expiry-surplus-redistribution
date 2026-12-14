// =============================================================================
// RePlate — Shared TypeScript Type Definitions
// Food Expiry Management and Surplus Redistribution System
// These types are shared between all frontend pages and components.
// They match the exact shapes returned by the Express/MySQL backend API.
// =============================================================================

// ---------------------------------------------------------------------------
// Navigation
// ---------------------------------------------------------------------------

export type AppView =
  | 'landing'
  | 'login'
  | 'register'
  | 'dashboard'
  | 'inventory'
  | 'expiry-alerts'
  | 'surplus'
  | 'requests'
  | 'centres'
  | 'redistributions'
  | 'reports'
  | 'users'
  | 'profile';

// ---------------------------------------------------------------------------
// User / Auth
// ---------------------------------------------------------------------------

export type UserRole = 'ADMIN' | 'DONOR' | 'NGO';
export type VerificationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface UserSession {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  phone: string | null;
  verification_status: VerificationStatus;
  is_active?: boolean;
  reminder_interval_days: number;
}

// ---------------------------------------------------------------------------
// Database health (returned by GET /api/health)
// ---------------------------------------------------------------------------

export interface DatabaseHealth {
  connected: boolean;
  schemaReady: boolean;
  status: 'connected' | 'schema_incomplete' | 'pending_configuration' | 'connection_error';
  database: string | null;
  host: string | null;
  tableCount: number;
  expectedTableCount: number;
  missingTables: string[];
  missingEnv: string[];
  message: string;
}

// ---------------------------------------------------------------------------
// Public stats (returned by GET /api/public/stats)
// ---------------------------------------------------------------------------

export interface PublicStats {
  totalUsers: number;
  totalDonors: number;
  verifiedNgos: number;
  activeListings: number;
  totalAvailableUnits: number;
  totalRedistributions: number;
  completedDeliveries: number;
  deliveredUnits: number;
  activeCentres: number;
}

// ---------------------------------------------------------------------------
// Food categories (returned by GET /api/categories)
// ---------------------------------------------------------------------------

export interface FoodCategory {
  id: number;
  name: string;
  storage_requirement: 'AMBIENT' | 'REFRIGERATED' | 'FROZEN';
  default_shelf_life_days: number;
  handling_guidelines: string;
}

// ---------------------------------------------------------------------------
// Food products / inventory (GET /api/products)
// ---------------------------------------------------------------------------

export type ExpiryStatus = 'SAFE' | 'EXPIRING_SOON' | 'EXPIRED';
export type StorageCondition = 'AMBIENT' | 'REFRIGERATED' | 'FROZEN';
export type FoodUnit = 'kg' | 'g' | 'liters' | 'packs' | 'boxes' | 'plates' | 'loaves';

export interface FoodProduct {
  id: number;
  donor_user_id: number;
  category_id: number;
  product_name: string;
  quantity: number;
  unit: FoodUnit;
  expiry_date: string;        // YYYY-MM-DD
  storage_condition: StorageCondition;
  allergen_info: string | null;
  handling_instructions: string | null;
  batch_code: string | null;
  expiry_status: ExpiryStatus;
  is_wasted: number;          // 0 or 1
  created_at: string;
  updated_at: string;
  // Joined fields
  days_remaining: number;
  category_name: string;
  donor_name: string;
  donor_organization: string | null;
}

// ---------------------------------------------------------------------------
// Surplus listings (GET /api/surplus)
// ---------------------------------------------------------------------------

export type ListingStatus =
  | 'AVAILABLE'
  | 'PARTIALLY_ALLOCATED'
  | 'ALLOCATED'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'COMPLETED';

export interface SurplusListing {
  // Some routes return id, smart-match returns listing_id — handle both
  id: number;
  listing_id?: number;
  product_id: number;
  donor_user_id: number;
  category_id: number;
  title: string;
  total_quantity: number;
  available_quantity: number;
  unit: FoodUnit;
  pickup_address: string;
  pickup_city: string;
  pickup_pin_code: string;
  available_from: string;
  collection_deadline: string;
  handling_notes: string | null;
  listing_status: ListingStatus;
  created_at: string;
  updated_at: string;
  // Joined fields
  product_name: string;
  expiry_date: string;
  expiry_status: ExpiryStatus;
  days_until_expiry: number;
  storage_condition: StorageCondition;
  allergen_info: string | null;
  category_name: string;
  donor_name: string;
  donor_organization: string | null;
  donor_type?: string;
  // Smart-match scoring fields (optional — only present in /api/surplus/smart-match)
  total_match_score?: number;
  urgency_score?: number;
  location_score?: number;
  category_storage_score?: number;
  capacity_score?: number;
}

// ---------------------------------------------------------------------------
// Donation centres (GET /api/centres)
// ---------------------------------------------------------------------------

export interface DonationCentre {
  id: number;
  centre_name: string;
  address: string;
  city: string;
  state: string;
  pin_code: string;
  contact_person: string;
  contact_phone: string;
  contact_email: string | null;
  operating_hours: string;
  cold_storage_available: number;   // 0 or 1
  capacity_kg: number;
  is_active: number;                // 0 or 1
  managed_by_admin_id: number | null;
  created_at: string;
  updated_at: string;
  // Aggregated fields from LEFT JOIN redistribution_records
  total_handovers: number;
  total_routed_quantity: number;
}

// ---------------------------------------------------------------------------
// Donation requests (GET /api/requests)
// ---------------------------------------------------------------------------

export type RequestStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'COLLECTED'
  | 'DELIVERED';

export interface DonationRequest {
  id: number;
  listing_id: number;
  ngo_user_id: number;
  donor_user_id: number;
  donation_centre_id: number | null;
  requested_quantity: number;
  approved_quantity: number | null;
  request_status: RequestStatus;
  ngo_notes: string | null;
  donor_response_notes: string | null;
  requested_at: string;
  responded_at: string | null;
  created_at: string;
  updated_at: string;
  // Joined fields
  listing_title: string;
  available_quantity: number;
  unit: FoodUnit;
  pickup_address: string;
  pickup_city: string;
  collection_deadline: string;
  product_name: string;
  expiry_date: string;
  category_name: string;
  ngo_contact_name: string;
  ngo_organization: string | null;
  ngo_city: string | null;
  donor_contact_name: string;
  donor_organization: string | null;
  centre_name: string | null;
}

// ---------------------------------------------------------------------------
// Redistribution records (GET /api/redistributions)
// ---------------------------------------------------------------------------

export type RedistributionStage =
  | 'ACCEPTED'
  | 'SCHEDULED'
  | 'COLLECTED'
  | 'IN_TRANSIT'
  | 'DELIVERED';

export interface RedistributionRecord {
  id: number;
  request_id: number;
  listing_id: number;
  donor_user_id: number;
  ngo_user_id: number;
  donation_centre_id: number | null;
  allocated_quantity: number;
  unit: FoodUnit;
  current_stage: RedistributionStage;
  pickup_scheduled_at: string | null;
  collected_at: string | null;
  delivered_at: string | null;
  handover_notes: string | null;
  created_at: string;
  updated_at: string;
  // Joined fields
  listing_title: string;
  pickup_address: string;
  pickup_city: string;
  product_name: string;
  category_name: string;
  donor_organization: string | null;
  donor_name: string;
  ngo_organization: string | null;
  ngo_name: string;
  centre_name: string | null;
  centre_city: string | null;
}

// ---------------------------------------------------------------------------
// Notifications (GET /api/notifications)
// ---------------------------------------------------------------------------

export type NotificationType =
  | 'EXPIRY_ALERT'
  | 'DONATION_REQUEST'
  | 'REQUEST_UPDATE'
  | 'REDISTRIBUTION_UPDATE'
  | 'ACCOUNT_VERIFICATION'
  | 'SYSTEM';

export interface AppNotification {
  id: number;
  user_id: number;
  notification_type: NotificationType;
  title: string;
  message: string;
  related_entity_type: string | null;
  related_entity_id: number | null;
  is_read: number;    // 0 or 1
  read_at: string | null;
  created_at: string;
  updated_at: string;
}

// ---------------------------------------------------------------------------
// Expiry alerts (GET /api/expiry-alerts)
// ---------------------------------------------------------------------------

export type AlertLevel = 'EXPIRING_SOON' | 'CRITICAL_24H' | 'EXPIRED';

export interface ExpiryAlert {
  id: number;
  product_id: number;
  donor_user_id: number;
  alert_level: AlertLevel;
  days_remaining: number;
  is_acknowledged: number;  // 0 or 1
  generated_at: string;
  created_at: string;
  updated_at: string;
  // Joined fields
  product_name: string;
  quantity: number;
  unit: FoodUnit;
  expiry_date: string;
  storage_condition: StorageCondition;
  expiry_status: ExpiryStatus;
  category_name: string;
  donor_name: string;
  donor_organization: string | null;
}
