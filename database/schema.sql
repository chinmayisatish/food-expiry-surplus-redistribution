-- ============================================================================
-- RePlate - Normalized 3NF Relational Schema
-- Target RDBMS: MySQL 8.0+ (InnoDB Engine)
-- Tables: 12 Core Normalized Entities
-- SAFE VERSION: CREATE TABLE IF NOT EXISTS preserves existing data.
-- Indexes are created via a helper procedure that checks existence first,
-- so re-running this file on an existing database is fully safe.
-- ============================================================================

USE replate;

-- ============================================================================
-- 12 TABLES (all use IF NOT EXISTS — existing tables and data are preserved)
-- ============================================================================

-- 1. USERS
CREATE TABLE IF NOT EXISTS users (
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

-- 2. DONOR_PROFILES
CREATE TABLE IF NOT EXISTS donor_profiles (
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

-- 3. NGO_PROFILES
CREATE TABLE IF NOT EXISTS ngo_profiles (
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

-- 4. FOOD_CATEGORIES
CREATE TABLE IF NOT EXISTS food_categories (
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

-- 5. FOOD_PRODUCTS
CREATE TABLE IF NOT EXISTS food_products (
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

-- 6. SURPLUS_LISTINGS
CREATE TABLE IF NOT EXISTS surplus_listings (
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

-- 7. DONATION_CENTRES
CREATE TABLE IF NOT EXISTS donation_centres (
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

-- 8. DONATION_REQUESTS
CREATE TABLE IF NOT EXISTS donation_requests (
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

-- 9. REDISTRIBUTION_RECORDS
CREATE TABLE IF NOT EXISTS redistribution_records (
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

-- 10. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS notifications (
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

-- 11. EXPIRY_ALERTS
CREATE TABLE IF NOT EXISTS expiry_alerts (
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

-- 12. ADMIN_ACTIVITY_LOGS
CREATE TABLE IF NOT EXISTS admin_activity_logs (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  admin_user_id INT UNSIGNED NOT NULL,
  action_type VARCHAR(80) NOT NULL,
  target_table VARCHAR(60) NOT NULL,
  target_record_id INT UNSIGNED NULL,
  action_summary VARCHAR(400) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_admin_log_user FOREIGN KEY (admin_user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- INDEXES — created via a helper procedure that checks existence first.
-- This avoids the CREATE INDEX IF NOT EXISTS syntax issue on MySQL 8.0.
-- The procedure creates each index only if it does not already exist,
-- then drops itself. Your data is never touched.
-- ============================================================================

DROP PROCEDURE IF EXISTS rp_create_indexes;

DELIMITER $$

CREATE PROCEDURE rp_create_indexes()
BEGIN
  -- users: role + verification_status + is_active
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = 'replate' AND TABLE_NAME = 'users'
      AND INDEX_NAME = 'idx_users_role_status'
  ) THEN
    CREATE INDEX idx_users_role_status ON users (role, verification_status, is_active);
  END IF;

  -- donor_profiles: city + pin_code
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = 'replate' AND TABLE_NAME = 'donor_profiles'
      AND INDEX_NAME = 'idx_donor_city_pin'
  ) THEN
    CREATE INDEX idx_donor_city_pin ON donor_profiles (city, pin_code);
  END IF;

  -- ngo_profiles: city + pin_code
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = 'replate' AND TABLE_NAME = 'ngo_profiles'
      AND INDEX_NAME = 'idx_ngo_city_pin'
  ) THEN
    CREATE INDEX idx_ngo_city_pin ON ngo_profiles (city, pin_code);
  END IF;

  -- food_products: expiry_status + expiry_date
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = 'replate' AND TABLE_NAME = 'food_products'
      AND INDEX_NAME = 'idx_products_expiry_status'
  ) THEN
    CREATE INDEX idx_products_expiry_status ON food_products (expiry_status, expiry_date);
  END IF;

  -- food_products: donor_user_id + category_id
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = 'replate' AND TABLE_NAME = 'food_products'
      AND INDEX_NAME = 'idx_products_donor_cat'
  ) THEN
    CREATE INDEX idx_products_donor_cat ON food_products (donor_user_id, category_id);
  END IF;

  -- surplus_listings: listing_status + city + pin
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = 'replate' AND TABLE_NAME = 'surplus_listings'
      AND INDEX_NAME = 'idx_listings_status_city'
  ) THEN
    CREATE INDEX idx_listings_status_city ON surplus_listings (listing_status, pickup_city, pickup_pin_code);
  END IF;

  -- surplus_listings: collection_deadline
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = 'replate' AND TABLE_NAME = 'surplus_listings'
      AND INDEX_NAME = 'idx_listings_deadline'
  ) THEN
    CREATE INDEX idx_listings_deadline ON surplus_listings (collection_deadline);
  END IF;

  -- donation_centres: city + pin_code + is_active
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = 'replate' AND TABLE_NAME = 'donation_centres'
      AND INDEX_NAME = 'idx_centres_city_pin'
  ) THEN
    CREATE INDEX idx_centres_city_pin ON donation_centres (city, pin_code, is_active);
  END IF;

  -- donation_requests: request_status + donor + ngo
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = 'replate' AND TABLE_NAME = 'donation_requests'
      AND INDEX_NAME = 'idx_requests_status'
  ) THEN
    CREATE INDEX idx_requests_status ON donation_requests (request_status, donor_user_id, ngo_user_id);
  END IF;

  -- redistribution_records: current_stage + created_at
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = 'replate' AND TABLE_NAME = 'redistribution_records'
      AND INDEX_NAME = 'idx_redist_stage'
  ) THEN
    CREATE INDEX idx_redist_stage ON redistribution_records (current_stage, created_at);
  END IF;

  -- notifications: user_id + is_read + created_at
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = 'replate' AND TABLE_NAME = 'notifications'
      AND INDEX_NAME = 'idx_notifications_user_read'
  ) THEN
    CREATE INDEX idx_notifications_user_read ON notifications (user_id, is_read, created_at);
  END IF;

  -- expiry_alerts: donor_user_id + is_acknowledged + alert_level
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = 'replate' AND TABLE_NAME = 'expiry_alerts'
      AND INDEX_NAME = 'idx_alerts_donor_ack'
  ) THEN
    CREATE INDEX idx_alerts_donor_ack ON expiry_alerts (donor_user_id, is_acknowledged, alert_level);
  END IF;

  -- admin_activity_logs: created_at + action_type
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = 'replate' AND TABLE_NAME = 'admin_activity_logs'
      AND INDEX_NAME = 'idx_admin_logs_time'
  ) THEN
    CREATE INDEX idx_admin_logs_time ON admin_activity_logs (created_at, action_type);
  END IF;

END$$

DELIMITER ;

-- Run the index creation procedure, then remove it.
CALL rp_create_indexes();
DROP PROCEDURE IF EXISTS rp_create_indexes;
