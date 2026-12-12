-- ============================================================================
-- Food Expiry and Surplus Redistribution - DBMS SQL Query Collection
-- Demonstrates: JOINs, GROUP BY, HAVING, Subqueries, Aggregates, Transactions
-- ============================================================================

-- Run against your selected target database (matching DB_NAME, e.g. replate or food_redistribution_db)

-- 1. INNER JOIN + Filtering: Active Surplus Food with Category & Donor Organization
SELECT
  sl.id AS listing_id,
  sl.title,
  fc.name AS category_name,
  sl.available_quantity,
  sl.unit,
  sl.pickup_city,
  fp.expiry_date,
  DATEDIFF(fp.expiry_date, CURDATE()) AS days_left,
  dp.organization_name AS donor_org
FROM surplus_listings sl
INNER JOIN food_products fp ON sl.product_id = fp.id
INNER JOIN food_categories fc ON sl.category_id = fc.id
INNER JOIN donor_profiles dp ON sl.donor_user_id = dp.user_id
WHERE sl.listing_status IN ('AVAILABLE', 'PARTIALLY_ALLOCATED')
  AND fp.expiry_date >= CURDATE()
ORDER BY days_left ASC, sl.available_quantity DESC;

-- 2. GROUP BY + Aggregate Functions + HAVING: Categories with High Surplus Volume (> 10 units)
SELECT
  fc.name AS category_name,
  COUNT(sl.id) AS total_listings,
  SUM(sl.available_quantity) AS total_available_units,
  AVG(DATEDIFF(fp.expiry_date, CURDATE())) AS avg_days_to_expiry
FROM food_categories fc
INNER JOIN surplus_listings sl ON fc.id = sl.category_id
INNER JOIN food_products fp ON sl.product_id = fp.id
WHERE sl.listing_status IN ('AVAILABLE', 'PARTIALLY_ALLOCATED')
GROUP BY fc.id, fc.name
HAVING SUM(sl.available_quantity) > 10
ORDER BY total_available_units DESC;

-- 3. Subquery (Nested Query): NGOs Whose Delivered Volume Exceeds the Platform Average
SELECT
  np.organization_name,
  np.city,
  SUM(rr.allocated_quantity) AS delivered_qty
FROM ngo_profiles np
INNER JOIN redistribution_records rr ON np.user_id = rr.ngo_user_id
WHERE rr.current_stage = 'DELIVERED'
GROUP BY np.user_id, np.organization_name, np.city
HAVING SUM(rr.allocated_quantity) > (
  SELECT COALESCE(AVG(ngo_total), 0)
  FROM (
    SELECT SUM(allocated_quantity) AS ngo_total
    FROM redistribution_records
    WHERE current_stage = 'DELIVERED'
    GROUP BY ngo_user_id
  ) AS ngo_totals
);

-- 4. Monthly Donation & Redistribution Trend Report (GROUP BY Year-Month)
SELECT
  DATE_FORMAT(rr.created_at, '%Y-%m') AS month_key,
  COUNT(rr.id) AS total_allocations,
  SUM(rr.allocated_quantity) AS total_allocated_qty,
  SUM(CASE WHEN rr.current_stage = 'DELIVERED' THEN rr.allocated_quantity ELSE 0 END) AS delivered_qty
FROM redistribution_records rr
GROUP BY DATE_FORMAT(rr.created_at, '%Y-%m')
ORDER BY month_key ASC;

-- 5. Wastage vs. Safe Inventory Summary Using CASE Aggregates
SELECT
  fc.name AS category_name,
  SUM(CASE WHEN fp.expiry_status = 'EXPIRED' OR fp.is_wasted = 1 THEN fp.quantity ELSE 0 END) AS wasted_or_expired_qty,
  SUM(CASE WHEN fp.expiry_status = 'EXPIRING_SOON' AND fp.is_wasted = 0 THEN fp.quantity ELSE 0 END) AS expiring_soon_qty,
  SUM(CASE WHEN fp.expiry_status = 'SAFE' AND fp.is_wasted = 0 THEN fp.quantity ELSE 0 END) AS safe_qty
FROM food_categories fc
LEFT JOIN food_products fp ON fc.id = fp.category_id
GROUP BY fc.id, fc.name;

-- 6. LEFT JOIN + Subquery: Donation Centres and Pending/Completed Volume Routed Through Them
SELECT
  dc.id,
  dc.centre_name,
  dc.city,
  dc.pin_code,
  COUNT(rr.id) AS handled_transfers,
  COALESCE(SUM(rr.allocated_quantity), 0) AS total_quantity_routed
FROM donation_centres dc
LEFT JOIN redistribution_records rr ON dc.id = rr.donation_centre_id
WHERE dc.is_active = 1
GROUP BY dc.id, dc.centre_name, dc.city, dc.pin_code
ORDER BY total_quantity_routed DESC;

-- 7. Concurrency Control Example (Row-Level Locking inside Transaction)
-- Used by the backend when an NGO requests and a Donor accepts a surplus quantity:
START TRANSACTION;
  SELECT available_quantity
  FROM surplus_listings
  WHERE id = 1
  FOR UPDATE;
  -- Validate available_quantity >= requested_qty before committing deduction
ROLLBACK;
