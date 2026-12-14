-- ============================================================================
-- Food Expiry and Surplus Redistribution - Views, Triggers & Stored Procedures
-- Target RDBMS: MySQL 8.0+
-- ============================================================================

USE replate;

-- ----------------------------------------------------------------------------
-- SECTION 1: DATABASE VIEWS
-- ----------------------------------------------------------------------------

DROP VIEW IF EXISTS vw_active_surplus_catalog;
CREATE VIEW vw_active_surplus_catalog AS
SELECT
  sl.id AS listing_id,
  sl.title,
  sl.total_quantity,
  sl.available_quantity,
  sl.unit,
  sl.pickup_address,
  sl.pickup_city,
  sl.pickup_pin_code,
  sl.available_from,
  sl.collection_deadline,
  sl.listing_status,
  sl.handling_notes,
  fp.id AS product_id,
  fp.product_name,
  fp.expiry_date,
  fp.expiry_status,
  DATEDIFF(fp.expiry_date, CURDATE()) AS days_until_expiry,
  fp.storage_condition,
  fp.allergen_info,
  fc.id AS category_id,
  fc.name AS category_name,
  u.id AS donor_user_id,
  u.full_name AS donor_name,
  dp.organization_name AS donor_organization,
  dp.donor_type
FROM surplus_listings sl
INNER JOIN food_products fp ON sl.product_id = fp.id
INNER JOIN food_categories fc ON sl.category_id = fc.id
INNER JOIN users u ON sl.donor_user_id = u.id
LEFT JOIN donor_profiles dp ON u.id = dp.user_id
WHERE sl.listing_status IN ('AVAILABLE', 'PARTIALLY_ALLOCATED')
  AND sl.available_quantity > 0
  AND fp.expiry_status <> 'EXPIRED'
  AND fp.expiry_date >= CURDATE()
  AND sl.collection_deadline > NOW();

DROP VIEW IF EXISTS vw_expiry_risk_summary;
CREATE VIEW vw_expiry_risk_summary AS
SELECT
  fc.id AS category_id,
  fc.name AS category_name,
  fp.expiry_status,
  COUNT(fp.id) AS product_count,
  COALESCE(SUM(fp.quantity), 0) AS total_quantity
FROM food_products fp
INNER JOIN food_categories fc ON fp.category_id = fc.id
GROUP BY fc.id, fc.name, fp.expiry_status;

DROP VIEW IF EXISTS vw_ngo_redistribution_summary;
CREATE VIEW vw_ngo_redistribution_summary AS
SELECT
  u.id AS ngo_user_id,
  np.organization_name AS ngo_name,
  np.city,
  np.pin_code,
  COUNT(rr.id) AS total_allocations,
  SUM(CASE WHEN rr.current_stage = 'DELIVERED' THEN 1 ELSE 0 END) AS completed_deliveries,
  COALESCE(SUM(rr.allocated_quantity), 0) AS total_allocated_quantity,
  COALESCE(SUM(CASE WHEN rr.current_stage = 'DELIVERED' THEN rr.allocated_quantity ELSE 0 END), 0) AS delivered_quantity
FROM users u
INNER JOIN ngo_profiles np ON u.id = np.user_id
LEFT JOIN redistribution_records rr ON u.id = rr.ngo_user_id
WHERE u.role = 'NGO'
GROUP BY u.id, np.organization_name, np.city, np.pin_code;

DROP VIEW IF EXISTS vw_category_availability;
CREATE VIEW vw_category_availability AS
SELECT
  fc.id AS category_id,
  fc.name AS category_name,
  fc.storage_requirement,
  COUNT(sl.id) AS active_listing_count,
  COALESCE(SUM(sl.available_quantity), 0) AS total_available_quantity
FROM food_categories fc
LEFT JOIN surplus_listings sl
  ON fc.id = sl.category_id
  AND sl.listing_status IN ('AVAILABLE', 'PARTIALLY_ALLOCATED')
  AND sl.available_quantity > 0
GROUP BY fc.id, fc.name, fc.storage_requirement;

-- ----------------------------------------------------------------------------
-- SECTION 2: TRIGGERS FOR AUTOMATIC EXPIRY & INTEGRITY ENFORCEMENT
-- ----------------------------------------------------------------------------

DROP TRIGGER IF EXISTS trg_food_products_before_insert;
DROP TRIGGER IF EXISTS trg_food_products_before_update;
DROP TRIGGER IF EXISTS trg_surplus_listings_before_insert;
DROP TRIGGER IF EXISTS trg_surplus_listings_before_update;

DELIMITER $$

CREATE TRIGGER trg_food_products_before_insert
BEFORE INSERT ON food_products
FOR EACH ROW
BEGIN
  DECLARE v_reminder_days INT DEFAULT 3;
  SELECT COALESCE(reminder_interval_days, 3)
    INTO v_reminder_days
    FROM users
    WHERE id = NEW.donor_user_id
    LIMIT 1;

  IF NEW.expiry_date < CURDATE() THEN
    SET NEW.expiry_status = 'EXPIRED';
  ELSEIF DATEDIFF(NEW.expiry_date, CURDATE()) <= v_reminder_days THEN
    SET NEW.expiry_status = 'EXPIRING_SOON';
  ELSE
    SET NEW.expiry_status = 'SAFE';
  END IF;
END$$

CREATE TRIGGER trg_food_products_before_update
BEFORE UPDATE ON food_products
FOR EACH ROW
BEGIN
  DECLARE v_reminder_days INT DEFAULT 3;
  SELECT COALESCE(reminder_interval_days, 3)
    INTO v_reminder_days
    FROM users
    WHERE id = NEW.donor_user_id
    LIMIT 1;

  IF NEW.expiry_date < CURDATE() THEN
    SET NEW.expiry_status = 'EXPIRED';
  ELSEIF DATEDIFF(NEW.expiry_date, CURDATE()) <= v_reminder_days THEN
    SET NEW.expiry_status = 'EXPIRING_SOON';
  ELSE
    SET NEW.expiry_status = 'SAFE';
  END IF;
END$$

CREATE TRIGGER trg_surplus_listings_before_insert
BEFORE INSERT ON surplus_listings
FOR EACH ROW
BEGIN
  DECLARE v_expiry_date DATE;
  DECLARE v_expiry_status VARCHAR(20);

  SELECT expiry_date, expiry_status
    INTO v_expiry_date, v_expiry_status
    FROM food_products
    WHERE id = NEW.product_id
    LIMIT 1;

  IF v_expiry_date < CURDATE() OR v_expiry_status = 'EXPIRED' THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Business Rule Violation: Expired food products cannot be listed for surplus donation.';
  END IF;

  IF NEW.available_quantity > NEW.total_quantity THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Inventory Integrity Violation: Available quantity cannot exceed total quantity.';
  END IF;
END$$

CREATE TRIGGER trg_surplus_listings_before_update
BEFORE UPDATE ON surplus_listings
FOR EACH ROW
BEGIN
  IF NEW.available_quantity < 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Inventory Integrity Violation: Available quantity cannot be negative.';
  END IF;

  IF NEW.listing_status NOT IN ('CANCELLED', 'EXPIRED', 'COMPLETED') THEN
    IF NEW.available_quantity = 0 THEN
      SET NEW.listing_status = 'ALLOCATED';
    ELSEIF NEW.available_quantity < NEW.total_quantity THEN
      SET NEW.listing_status = 'PARTIALLY_ALLOCATED';
    ELSE
      SET NEW.listing_status = 'AVAILABLE';
    END IF;
  END IF;
END$$

DELIMITER ;

-- ----------------------------------------------------------------------------
-- SECTION 3: STORED PROCEDURES (TRANSACTIONS & RULE-BASED MATCHING)
-- ----------------------------------------------------------------------------

DROP PROCEDURE IF EXISTS sp_generate_expiry_alerts;
DROP PROCEDURE IF EXISTS sp_accept_donation_request;
DROP PROCEDURE IF EXISTS sp_smart_match_surplus;

DELIMITER $$

CREATE PROCEDURE sp_generate_expiry_alerts(IN p_default_days INT)
BEGIN
  -- Refresh product statuses based on each donor's configured reminder window
  UPDATE food_products fp
  INNER JOIN users u ON fp.donor_user_id = u.id
  SET fp.expiry_status = CASE
    WHEN fp.expiry_date < CURDATE() THEN 'EXPIRED'
    WHEN DATEDIFF(fp.expiry_date, CURDATE()) <= COALESCE(u.reminder_interval_days, p_default_days) THEN 'EXPIRING_SOON'
    ELSE 'SAFE'
  END;

  -- Mark active surplus listings as EXPIRED if their underlying food product has expired
  UPDATE surplus_listings sl
  INNER JOIN food_products fp ON sl.product_id = fp.id
  SET sl.listing_status = 'EXPIRED'
  WHERE fp.expiry_status = 'EXPIRED'
    AND sl.listing_status IN ('AVAILABLE', 'PARTIALLY_ALLOCATED');

  -- Insert new expiry_alerts rows for products expiring soon or expired without an active alert today
  INSERT INTO expiry_alerts (product_id, donor_user_id, alert_level, days_remaining, is_acknowledged)
  SELECT
    fp.id,
    fp.donor_user_id,
    CASE
      WHEN fp.expiry_date < CURDATE() THEN 'EXPIRED'
      WHEN DATEDIFF(fp.expiry_date, CURDATE()) <= 1 THEN 'CRITICAL_24H'
      ELSE 'EXPIRING_SOON'
    END,
    DATEDIFF(fp.expiry_date, CURDATE()),
    0
  FROM food_products fp
  WHERE fp.expiry_status IN ('EXPIRING_SOON', 'EXPIRED')
    AND fp.quantity > 0
    AND fp.is_wasted = 0
    AND NOT EXISTS (
      SELECT 1 FROM expiry_alerts ea
      WHERE ea.product_id = fp.id
        AND DATE(ea.generated_at) = CURDATE()
    );

  -- Create corresponding user notifications for newly flagged items today
  INSERT INTO notifications (user_id, notification_type, title, message, related_entity_type, related_entity_id)
  SELECT
    ea.donor_user_id,
    'EXPIRY_ALERT',
    CONCAT(
      CASE
        WHEN ea.alert_level = 'EXPIRED' THEN 'Expired Item Alert: '
        WHEN ea.alert_level = 'CRITICAL_24H' THEN 'Urgent 24h Expiry Warning: '
        ELSE 'Expiring Soon Reminder: '
      END,
      fp.product_name
    ),
    CONCAT(
      fp.product_name, ' (', fp.quantity, ' ', fp.unit, ') ',
      CASE
        WHEN ea.days_remaining < 0 THEN CONCAT('expired ', ABS(ea.days_remaining), ' day(s) ago. Remove from donation eligibility.')
        WHEN ea.days_remaining = 0 THEN 'expires today. Prioritize immediate redistribution or safe disposal.'
        ELSE CONCAT('expires in ', ea.days_remaining, ' day(s) on ', DATE_FORMAT(fp.expiry_date, '%Y-%m-%d'), '.')
      END
    ),
    'food_products',
    fp.id
  FROM expiry_alerts ea
  INNER JOIN food_products fp ON ea.product_id = fp.id
  WHERE DATE(ea.generated_at) = CURDATE()
    AND NOT EXISTS (
      SELECT 1 FROM notifications n
      WHERE n.user_id = ea.donor_user_id
        AND n.notification_type = 'EXPIRY_ALERT'
        AND n.related_entity_id = fp.id
        AND DATE(n.created_at) = CURDATE()
    );
END$$

CREATE PROCEDURE sp_accept_donation_request(
  IN p_request_id INT UNSIGNED,
  IN p_donor_user_id INT UNSIGNED,
  IN p_approved_qty DECIMAL(10, 2),
  IN p_notes VARCHAR(400)
)
BEGIN
  DECLARE v_listing_id INT UNSIGNED;
  DECLARE v_ngo_user_id INT UNSIGNED;
  DECLARE v_centre_id INT UNSIGNED;
  DECLARE v_req_status VARCHAR(20);
  DECLARE v_avail_qty DECIMAL(10, 2);
  DECLARE v_unit VARCHAR(20);
  DECLARE v_expiry_date DATE;

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;

  SELECT dr.listing_id, dr.ngo_user_id, dr.donation_centre_id, dr.request_status
    INTO v_listing_id, v_ngo_user_id, v_centre_id, v_req_status
    FROM donation_requests dr
    WHERE dr.id = p_request_id AND dr.donor_user_id = p_donor_user_id
    FOR UPDATE;

  IF v_listing_id IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Donation request not found or unauthorized donor.';
  END IF;

  IF v_req_status <> 'PENDING' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only PENDING donation requests can be accepted.';
  END IF;

  SELECT sl.available_quantity, sl.unit, fp.expiry_date
    INTO v_avail_qty, v_unit, v_expiry_date
    FROM surplus_listings sl
    INNER JOIN food_products fp ON sl.product_id = fp.id
    WHERE sl.id = v_listing_id
    FOR UPDATE;

  IF v_expiry_date < CURDATE() THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Cannot allocate expired food product.';
  END IF;

  IF p_approved_qty <= 0 OR p_approved_qty > v_avail_qty THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Approved quantity exceeds currently available surplus quantity.';
  END IF;

  UPDATE surplus_listings
    SET available_quantity = available_quantity - p_approved_qty
    WHERE id = v_listing_id;

  UPDATE donation_requests
    SET request_status = 'ACCEPTED',
        approved_quantity = p_approved_qty,
        donor_response_notes = p_notes,
        responded_at = NOW()
    WHERE id = p_request_id;

  INSERT INTO redistribution_records (
    request_id, listing_id, donor_user_id, ngo_user_id,
    donation_centre_id, allocated_quantity, unit, current_stage, handover_notes
  ) VALUES (
    p_request_id, v_listing_id, p_donor_user_id, v_ngo_user_id,
    v_centre_id, p_approved_qty, v_unit, 'ACCEPTED', p_notes
  );

  INSERT INTO notifications (
    user_id, notification_type, title, message, related_entity_type, related_entity_id
  ) VALUES (
    v_ngo_user_id,
    'REQUEST_UPDATE',
    'Donation Request Accepted',
    CONCAT('Your donation request #', p_request_id, ' was accepted for ', p_approved_qty, ' ', v_unit, '.'),
    'donation_requests',
    p_request_id
  );

  COMMIT;
END$$

CREATE PROCEDURE sp_smart_match_surplus(IN p_ngo_user_id INT UNSIGNED)
BEGIN
  SELECT
    c.listing_id,
    c.title,
    c.product_name,
    c.category_name,
    c.available_quantity,
    c.unit,
    c.pickup_city,
    c.pickup_pin_code,
    c.expiry_date,
    c.days_until_expiry,
    c.storage_condition,
    c.donor_organization,
    c.collection_deadline,
    (
      -- Rule 1: Expiry Urgency (max 40 pts)
      CASE
        WHEN c.days_until_expiry <= 1 THEN 40
        WHEN c.days_until_expiry <= 3 THEN 30
        WHEN c.days_until_expiry <= 7 THEN 18
        ELSE 8
      END
      +
      -- Rule 2: Geographic Proximity by PIN & City (max 30 pts)
      CASE
        WHEN c.pickup_pin_code = np.pin_code THEN 30
        WHEN LOWER(c.pickup_city) = LOWER(np.city) THEN 20
        ELSE 5
      END
      +
      -- Rule 3: Category Preference & Storage Compatibility (max 20 pts)
      CASE
        WHEN np.preferred_categories IS NOT NULL AND FIND_IN_SET(c.category_name, np.preferred_categories) > 0 THEN 12
        ELSE 4
      END
      +
      CASE
        WHEN np.storage_capability = 'ALL' OR np.storage_capability = c.storage_condition THEN 8
        ELSE 0
      END
      +
      -- Rule 4: Capacity Fit (max 10 pts)
      CASE
        WHEN c.available_quantity <= np.service_capacity_kg THEN 10
        ELSE 4
      END
    ) AS match_score
  FROM vw_active_surplus_catalog c
  INNER JOIN ngo_profiles np ON np.user_id = p_ngo_user_id
  ORDER BY match_score DESC, c.days_until_expiry ASC;
END$$

DELIMITER ;
