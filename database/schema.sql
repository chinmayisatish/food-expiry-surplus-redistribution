-- ============================================================================
-- Food Expiry and Surplus Redistribution - Normalized 3NF Relational Schema
-- Target RDBMS: MySQL 8.0+ (InnoDB Engine)
-- Tables: 12 Core Normalized Entities
-- ============================================================================

-- Run against your selected target database (matching DB_NAME, e.g. replate or food_redistribution_db)
-- Example: mysql -u root -p replate < database/schema.sql

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS admin_activity_logs;
DROP TABLE IF EXISTS expiry_alerts;
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS redistribution_records;
DROP TABLE IF EXISTS donation_requests;
DROP TABLE IF EXISTS donation_centres;
DROP TABLE IF EXISTS surplus_listings;
DROP TABLE IF EXISTS food_products;
DROP TABLE IF EXISTS food_categories;
DROP TABLE IF EXISTS ngo_profiles;
DROP TABLE IF EXISTS donor_profiles;
DROP TABLE IF EXISTS users;

SET FOREIGN_KEY_CHECKS = 1;

-- 1. USERS (Core Authentication & RBAC Identity Table)
CREATE TABLE users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('ADMIN', 'DONOR', 'NGO') NOT NULL,
  phone VARCHAR(25) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  verification_status ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'APPROVED',
  reminder_interval_days INT UNSIGNED NOT NULL DEFAULT 3,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_users_email UNIQUE (email),
  CONSTRAINT chk_users_reminder_days CHECK (reminder_interval_days BETWEEN 1 AND 30)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_users_role_status ON users (role, verification_status, is_active);

-- 2. DONOR_PROFILES (1:1 Extension for Users with role = 'DONOR')
CREATE TABLE donor_profiles (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  organization_name VARCHAR(160) NOT NULL,
  donor_type ENUM('INDIVIDUAL', 'RESTAURANT', 'GROCERY_STORE', 'CATERER', 'BAKERY') NOT NULL DEFAULT 'INDIVIDUAL',
  address VARCHAR(255) NOT NULL,
  city VARCHAR(100) NOT NULL,
  state VARCHAR(100) NOT NULL,
  pin_code VARCHAR(15) NOT NULL,
  fssai_license_no VARCHAR(60) NULL,
  default_pickup_window VARCHAR(100) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_donor_user UNIQUE (user_id),
  CONSTRAINT fk_donor_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_donor_city_pin ON donor_profiles (city, pin_code);

-- 3. NGO_PROFILES (1:1 Extension for Users with role = 'NGO')
CREATE TABLE ngo_profiles (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  organization_name VARCHAR(180) NOT NULL,
  registration_number VARCHAR(80) NOT NULL,
  address VARCHAR(255) NOT NULL,
  city VARCHAR(100) NOT NULL,
  state VARCHAR(100) NOT NULL,
  pin_code VARCHAR(15) NOT NULL,
  service_capacity_kg DECIMAL(10, 2) NOT NULL DEFAULT 100.00,
  preferred_categories VARCHAR(255) NULL,
  storage_capability ENUM('AMBIENT', 'REFRIGERATED', 'FROZEN', 'ALL') NOT NULL DEFAULT 'AMBIENT',
  verified_by_admin_id INT UNSIGNED NULL,
  verified_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_ngo_user UNIQUE (user_id),
  CONSTRAINT uq_ngo_reg_no UNIQUE (registration_number),
  CONSTRAINT chk_ngo_capacity CHECK (service_capacity_kg > 0),
  CONSTRAINT fk_ngo_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_ngo_verified_admin FOREIGN KEY (verified_by_admin_id) REFERENCES users (id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_ngo_city_pin ON ngo_profiles (city, pin_code);

-- 4. FOOD_CATEGORIES (Lookup/Reference Entity for Food Safety & Shelf-Life Standards)
CREATE TABLE food_categories (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  storage_requirement ENUM('AMBIENT', 'REFRIGERATED', 'FROZEN') NOT NULL DEFAULT 'AMBIENT',
  default_shelf_life_days INT UNSIGNED NOT NULL DEFAULT 7,
  handling_guidelines VARCHAR(500) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_food_category_name UNIQUE (name),
  CONSTRAINT chk_category_shelf_life CHECK (default_shelf_life_days > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. FOOD_PRODUCTS (Donor Inventory & Expiry Tracking)
CREATE TABLE food_products (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  donor_user_id INT UNSIGNED NOT NULL,
  category_id INT UNSIGNED NOT NULL,
  product_name VARCHAR(160) NOT NULL,
  quantity DECIMAL(10, 2) NOT NULL,
  unit ENUM('kg', 'g', 'liters', 'packs', 'boxes', 'plates', 'loaves') NOT NULL DEFAULT 'kg',
  expiry_date DATE NOT NULL,
  storage_condition ENUM('AMBIENT', 'REFRIGERATED', 'FROZEN') NOT NULL DEFAULT 'AMBIENT',
  allergen_info VARCHAR(255) NULL,
  handling_instructions VARCHAR(400) NULL,
  batch_code VARCHAR(60) NULL,
  expiry_status ENUM('SAFE', 'EXPIRING_SOON', 'EXPIRED') NOT NULL DEFAULT 'SAFE',
  is_wasted TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_product_qty_non_negative CHECK (quantity >= 0),
  CONSTRAINT fk_product_donor FOREIGN KEY (donor_user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_product_category FOREIGN KEY (category_id) REFERENCES food_categories (id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_products_expiry_status ON food_products (expiry_status, expiry_date);
CREATE INDEX idx_products_donor_cat ON food_products (donor_user_id, category_id);

-- 6. SURPLUS_LISTINGS (Donated Food Offered for NGO Allocation)
CREATE TABLE surplus_listings (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  product_id INT UNSIGNED NOT NULL,
  donor_user_id INT UNSIGNED NOT NULL,
  category_id INT UNSIGNED NOT NULL,
  title VARCHAR(180) NOT NULL,
  total_quantity DECIMAL(10, 2) NOT NULL,
  available_quantity DECIMAL(10, 2) NOT NULL,
  unit ENUM('kg', 'g', 'liters', 'packs', 'boxes', 'plates', 'loaves') NOT NULL DEFAULT 'kg',
  pickup_address VARCHAR(255) NOT NULL,
  pickup_city VARCHAR(100) NOT NULL,
  pickup_pin_code VARCHAR(15) NOT NULL,
  available_from DATETIME NOT NULL,
  collection_deadline DATETIME NOT NULL,
  handling_notes VARCHAR(400) NULL,
  listing_status ENUM('AVAILABLE', 'PARTIALLY_ALLOCATED', 'ALLOCATED', 'EXPIRED', 'CANCELLED', 'COMPLETED') NOT NULL DEFAULT 'AVAILABLE',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_listing_total_qty CHECK (total_quantity > 0),
  CONSTRAINT chk_listing_avail_qty CHECK (available_quantity >= 0 AND available_quantity <= total_quantity),
  CONSTRAINT chk_listing_window CHECK (collection_deadline > available_from),
  CONSTRAINT fk_listing_product FOREIGN KEY (product_id) REFERENCES food_products (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_listing_donor FOREIGN KEY (donor_user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_listing_category FOREIGN KEY (category_id) REFERENCES food_categories (id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_listings_status_city ON surplus_listings (listing_status, pickup_city, pickup_pin_code);
CREATE INDEX idx_listings_deadline ON surplus_listings (collection_deadline);

-- 7. DONATION_CENTRES (Physical Collection & Redistribution Hubs)
CREATE TABLE donation_centres (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  centre_name VARCHAR(180) NOT NULL,
  address VARCHAR(255) NOT NULL,
  city VARCHAR(100) NOT NULL,
  state VARCHAR(100) NOT NULL,
  pin_code VARCHAR(15) NOT NULL,
  contact_person VARCHAR(120) NOT NULL,
  contact_phone VARCHAR(25) NOT NULL,
  contact_email VARCHAR(190) NULL,
  operating_hours VARCHAR(120) NOT NULL DEFAULT '08:00 AM - 08:00 PM',
  cold_storage_available TINYINT(1) NOT NULL DEFAULT 0,
  capacity_kg DECIMAL(10, 2) NOT NULL DEFAULT 500.00,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  managed_by_admin_id INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_centre_capacity CHECK (capacity_kg > 0),
  CONSTRAINT fk_centre_admin FOREIGN KEY (managed_by_admin_id) REFERENCES users (id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_centres_city_pin ON donation_centres (city, pin_code, is_active);

-- 8. DONATION_REQUESTS (NGO Requests Against Surplus Listings)
CREATE TABLE donation_requests (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  listing_id INT UNSIGNED NOT NULL,
  ngo_user_id INT UNSIGNED NOT NULL,
  donor_user_id INT UNSIGNED NOT NULL,
  donation_centre_id INT UNSIGNED NULL,
  requested_quantity DECIMAL(10, 2) NOT NULL,
  approved_quantity DECIMAL(10, 2) NULL,
  request_status ENUM('PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'COLLECTED', 'DELIVERED') NOT NULL DEFAULT 'PENDING',
  ngo_notes VARCHAR(400) NULL,
  donor_response_notes VARCHAR(400) NULL,
  requested_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  responded_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_req_qty_positive CHECK (requested_quantity > 0),
  CONSTRAINT chk_app_qty_valid CHECK (approved_quantity IS NULL OR approved_quantity > 0),
  CONSTRAINT fk_request_listing FOREIGN KEY (listing_id) REFERENCES surplus_listings (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_request_ngo FOREIGN KEY (ngo_user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_request_donor FOREIGN KEY (donor_user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_request_centre FOREIGN KEY (donation_centre_id) REFERENCES donation_centres (id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_requests_status ON donation_requests (request_status, donor_user_id, ngo_user_id);

-- 9. REDISTRIBUTION_RECORDS (Immutable Audit & Logistics Tracking After Allocation)
CREATE TABLE redistribution_records (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  request_id INT UNSIGNED NOT NULL,
  listing_id INT UNSIGNED NOT NULL,
  donor_user_id INT UNSIGNED NOT NULL,
  ngo_user_id INT UNSIGNED NOT NULL,
  donation_centre_id INT UNSIGNED NULL,
  allocated_quantity DECIMAL(10, 2) NOT NULL,
  unit ENUM('kg', 'g', 'liters', 'packs', 'boxes', 'plates', 'loaves') NOT NULL DEFAULT 'kg',
  current_stage ENUM('ACCEPTED', 'SCHEDULED', 'COLLECTED', 'IN_TRANSIT', 'DELIVERED') NOT NULL DEFAULT 'ACCEPTED',
  pickup_scheduled_at DATETIME NULL,
  collected_at DATETIME NULL,
  delivered_at DATETIME NULL,
  handover_notes VARCHAR(400) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_redistribution_request UNIQUE (request_id),
  CONSTRAINT chk_redist_qty CHECK (allocated_quantity > 0),
  CONSTRAINT fk_redist_request FOREIGN KEY (request_id) REFERENCES donation_requests (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_redist_listing FOREIGN KEY (listing_id) REFERENCES surplus_listings (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_redist_donor FOREIGN KEY (donor_user_id) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_redist_ngo FOREIGN KEY (ngo_user_id) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_redist_centre FOREIGN KEY (donation_centre_id) REFERENCES donation_centres (id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_redist_stage ON redistribution_records (current_stage, created_at);

-- 10. NOTIFICATIONS (User Notification History & Read Tracking)
CREATE TABLE notifications (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  notification_type ENUM('EXPIRY_ALERT', 'DONATION_REQUEST', 'REQUEST_UPDATE', 'REDISTRIBUTION_UPDATE', 'ACCOUNT_VERIFICATION', 'SYSTEM') NOT NULL,
  title VARCHAR(180) NOT NULL,
  message VARCHAR(500) NOT NULL,
  related_entity_type VARCHAR(50) NULL,
  related_entity_id INT UNSIGNED NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  read_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_notification_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_notifications_user_read ON notifications (user_id, is_read, created_at);

-- 11. EXPIRY_ALERTS (Automated Expiry Escalation Records Linked to Products)
CREATE TABLE expiry_alerts (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  product_id INT UNSIGNED NOT NULL,
  donor_user_id INT UNSIGNED NOT NULL,
  alert_level ENUM('EXPIRING_SOON', 'CRITICAL_24H', 'EXPIRED') NOT NULL,
  days_remaining INT NOT NULL,
  is_acknowledged TINYINT(1) NOT NULL DEFAULT 0,
  generated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_alert_product FOREIGN KEY (product_id) REFERENCES food_products (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_alert_donor FOREIGN KEY (donor_user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_alerts_donor_ack ON expiry_alerts (donor_user_id, is_acknowledged, alert_level);

-- 12. ADMIN_ACTIVITY_LOGS (Audit Trail for Administrative Governance)
CREATE TABLE admin_activity_logs (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  admin_user_id INT UNSIGNED NOT NULL,
  action_type VARCHAR(80) NOT NULL,
  target_table VARCHAR(60) NOT NULL,
  target_record_id INT UNSIGNED NULL,
  action_summary VARCHAR(400) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_admin_log_user FOREIGN KEY (admin_user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_admin_logs_time ON admin_activity_logs (created_at, action_type);
