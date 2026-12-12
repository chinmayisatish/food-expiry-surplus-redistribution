export type UserRole = 'ADMIN' | 'DONOR' | 'NGO';

export type VerificationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type ExpiryStatus = 'SAFE' | 'EXPIRING_SOON' | 'EXPIRED';
export type StorageCondition = 'AMBIENT' | 'REFRIGERATED' | 'FROZEN';
export type ListingStatus =
  | 'AVAILABLE'
  | 'PARTIALLY_ALLOCATED'
  | 'ALLOCATED'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'COMPLETED';
export type RequestStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'COLLECTED'
  | 'DELIVERED';
export type RedistributionStage =
  | 'ACCEPTED'
  | 'SCHEDULED'
  | 'COLLECTED'
  | 'IN_TRANSIT'
  | 'DELIVERED';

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

export interface UserSession {
  id: number;
  full_name: string;
  email: string;
  role: UserRole;
  phone?: string | null;
  verification_status: VerificationStatus;
  reminder_interval_days: number;
}

export interface FoodCategory {
  id: number;
  name: string;
  storage_requirement: StorageCondition;
  default_shelf_life_days: number;
  handling_guidelines: string;
}

export interface FoodProduct {
  id: number;
  donor_user_id: number;
  category_id: number;
  category_name: string;
  product_name: string;
  quantity: number;
  unit: string;
  expiry_date: string;
  days_remaining: number;
  storage_condition: StorageCondition;
  allergen_info: string | null;
  handling_instructions: string | null;
  batch_code: string | null;
  expiry_status: ExpiryStatus;
  is_wasted: number;
  donor_name?: string;
  donor_organization?: string;
}

export interface SurplusListing {
  id: number;
  listing_id?: number;
  product_id: number;
  donor_user_id: number;
  category_id: number;
  category_name: string;
  product_name: string;
  title: string;
  total_quantity: number;
  available_quantity: number;
  unit: string;
  pickup_address: string;
  pickup_city: string;
  pickup_pin_code: string;
  available_from: string;
  collection_deadline: string;
  handling_notes: string | null;
  listing_status: ListingStatus;
  expiry_date: string;
  expiry_status: ExpiryStatus;
  days_until_expiry: number;
  storage_condition: StorageCondition;
  allergen_info: string | null;
  donor_name?: string;
  donor_organization?: string;
  donor_type?: string;
  urgency_score?: number;
  location_score?: number;
  category_storage_score?: number;
  capacity_score?: number;
  total_match_score?: number;
}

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
  cold_storage_available: number;
  capacity_kg: number;
  is_active: number;
  total_handovers?: number;
  total_routed_quantity?: number;
}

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
  listing_title: string;
  available_quantity: number;
  unit: string;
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

export interface RedistributionRecord {
  id: number;
  request_id: number;
  listing_id: number;
  donor_user_id: number;
  ngo_user_id: number;
  donation_centre_id: number | null;
  allocated_quantity: number;
  unit: string;
  current_stage: RedistributionStage;
  pickup_scheduled_at: string | null;
  collected_at: string | null;
  delivered_at: string | null;
  handover_notes: string | null;
  created_at: string;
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

export interface ExpiryAlert {
  id: number;
  product_id: number;
  donor_user_id: number;
  alert_level: 'EXPIRING_SOON' | 'CRITICAL_24H' | 'EXPIRED';
  days_remaining: number;
  is_acknowledged: number;
  generated_at: string;
  product_name: string;
  quantity: number;
  unit: string;
  expiry_date: string;
  storage_condition: StorageCondition;
  expiry_status: ExpiryStatus;
  category_name: string;
  donor_name: string;
  donor_organization: string | null;
}

export interface AppNotification {
  id: number;
  user_id: number;
  notification_type: string;
  title: string;
  message: string;
  related_entity_type: string | null;
  related_entity_id: number | null;
  is_read: number;
  read_at: string | null;
  created_at: string;
}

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
