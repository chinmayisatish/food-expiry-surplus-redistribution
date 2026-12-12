-- ============================================================================
-- Food Expiry and Surplus Redistribution - DEMONSTRATION SEED DATA
-- NOTICE: All records below are clearly labelled [DEMO] demonstration data
-- for academic DBMS PBL testing. They do not represent real partnerships.
-- Demo user password for demo Donor & NGO accounts: DemoUser@2026
-- ============================================================================

-- Run against your selected target database (matching DB_NAME, e.g. replate or food_redistribution_db)

-- 1. Standard Food Categories (Reference Data)
INSERT INTO food_categories (id, name, storage_requirement, default_shelf_life_days, handling_guidelines) VALUES
  (1, 'Fresh Produce & Vegetables', 'REFRIGERATED', 5, 'Store at 2-6 C in ventilated crates; inspect for bruising before dispatch.'),
  (2, 'Bakery & Artisan Breads', 'AMBIENT', 3, 'Keep sealed in food-grade kraft bags away from moisture; consume within 48 hours of pickup.'),
  (3, 'Dairy & Chilled Beverages', 'REFRIGERATED', 4, 'Maintain continuous cold chain below 4 C; verify intact factory seals.'),
  (4, 'Dry Grains, Pulses & Staples', 'AMBIENT', 180, 'Store in dry pest-free shelving below 25 C; check packaging integrity.'),
  (5, 'Cooked & Prepared Meals', 'REFRIGERATED', 1, 'Blast-chill below 5 C within 2 hours of preparation; label prep time and allergens.'),
  (6, 'Frozen Foods & Proteins', 'FROZEN', 90, 'Maintain at -18 C or below; transport in insulated thermal boxes.')
ON DUPLICATE KEY UPDATE
  storage_requirement = VALUES(storage_requirement),
  default_shelf_life_days = VALUES(default_shelf_life_days),
  handling_guidelines = VALUES(handling_guidelines);

-- 2. Demonstration Users (Donors & NGOs only; Admin is claimed via First-Run Setup or ENV passcode)
-- Password for all demo accounts below: DemoUser@2026
INSERT INTO users (id, full_name, email, password_hash, role, phone, is_active, verification_status, reminder_interval_days) VALUES
  (101, '[DEMO] Aarav Mehta (GreenLeaf Grocer)', 'donor.grocery@demo.local', '$2b$10$gRjMVARMKgUme4l3irHrReN9T8DY7R96tkMRHGhoQe5YpwVefNPaK', 'DONOR', '+91-9820100101', 1, 'APPROVED', 3),
  (102, '[DEMO] Priya Nair (Harvest Kitchen)', 'donor.bakery@demo.local', '$2b$10$gRjMVARMKgUme4l3irHrReN9T8DY7R96tkMRHGhoQe5YpwVefNPaK', 'DONOR', '+91-9820100102', 1, 'APPROVED', 2),
  (201, '[DEMO] Asha Community Pantry NGO', 'ngo.asha@demo.local', '$2b$10$gRjMVARMKgUme4l3irHrReN9T8DY7R96tkMRHGhoQe5YpwVefNPaK', 'NGO', '+91-9820200201', 1, 'APPROVED', 3),
  (202, '[DEMO] Annapurna Relief Trust NGO', 'ngo.annapurna@demo.local', '$2b$10$gRjMVARMKgUme4l3irHrReN9T8DY7R96tkMRHGhoQe5YpwVefNPaK', 'NGO', '+91-9820200202', 1, 'PENDING', 3)
ON DUPLICATE KEY UPDATE
  full_name = VALUES(full_name),
  verification_status = VALUES(verification_status);

-- 3. Demonstration Donor Profiles
INSERT INTO donor_profiles (user_id, organization_name, donor_type, address, city, state, pin_code, fssai_license_no, default_pickup_window) VALUES
  (101, '[DEMO] GreenLeaf Organic Market', 'GROCERY_STORE', '42 MG Road, Indiranagar', 'Bengaluru', 'Karnataka', '560038', 'FSSAI-DEMO-112233', '09:00 AM - 06:00 PM'),
  (102, '[DEMO] Harvest Artisan Kitchen & Bakery', 'BAKERY', '18 Link Road, Koramangala', 'Bengaluru', 'Karnataka', '560034', 'FSSAI-DEMO-445566', '05:00 PM - 09:00 PM')
ON DUPLICATE KEY UPDATE organization_name = VALUES(organization_name);

-- 4. Demonstration NGO Profiles
INSERT INTO ngo_profiles (user_id, organization_name, registration_number, address, city, state, pin_code, service_capacity_kg, preferred_categories, storage_capability) VALUES
  (201, '[DEMO] Asha Community Pantry', 'NGO-REG-DEMO-5601', '77 12th Main, HAL 2nd Stage', 'Bengaluru', 'Karnataka', '560038', 250.00, 'Fresh Produce & Vegetables,Bakery & Artisan Breads,Dry Grains, Pulses & Staples', 'ALL'),
  (202, '[DEMO] Annapurna Relief Trust', 'NGO-REG-DEMO-5602', '104 Residency Road', 'Bengaluru', 'Karnataka', '560025', 180.00, 'Dairy & Chilled Beverages,Dry Grains, Pulses & Staples', 'REFRIGERATED')
ON DUPLICATE KEY UPDATE organization_name = VALUES(organization_name);

-- 5. Demonstration Donation Centres
INSERT INTO donation_centres (id, centre_name, address, city, state, pin_code, contact_person, contact_phone, contact_email, operating_hours, cold_storage_available, capacity_kg, is_active) VALUES
  (1, '[DEMO] East Hub Cold-Chain Collection Centre', '15 CMH Road, Indiranagar', 'Bengaluru', 'Karnataka', '560038', 'Rohan Kulkarni', '+91-80-41120001', 'easthub@demo.local', '07:00 AM - 09:00 PM', 1, 1200.00, 1),
  (2, '[DEMO] South Community Pantry Hub', '88 80ft Road, Koramangala', 'Bengaluru', 'Karnataka', '560034', 'Meera Iyer', '+91-80-41120002', 'southhub@demo.local', '08:00 AM - 08:00 PM', 1, 800.00, 1),
  (3, '[DEMO] Central Dry Staples Depot', '220 Mission Road', 'Bengaluru', 'Karnataka', '560027', 'Vikram Rao', '+91-80-41120003', 'centraldepot@demo.local', '09:00 AM - 06:00 PM', 0, 2000.00, 1)
ON DUPLICATE KEY UPDATE centre_name = VALUES(centre_name);

-- 6. Demonstration Food Products (Relative to CURDATE() so expiry logic is always live)
INSERT INTO food_products (id, donor_user_id, category_id, product_name, quantity, unit, expiry_date, storage_condition, allergen_info, handling_instructions, batch_code, is_wasted) VALUES
  (1, 101, 1, '[DEMO] Organic Heirloom Tomatoes', 45.00, 'kg', DATE_ADD(CURDATE(), INTERVAL 2 DAY), 'REFRIGERATED', 'None', 'Keep in ventilated crates at 4 C.', 'BATCH-TOM-01', 0),
  (2, 101, 3, '[DEMO] Farm Fresh Pasteurized Milk', 30.00, 'liters', DATE_ADD(CURDATE(), INTERVAL 1 DAY), 'REFRIGERATED', 'Dairy', 'Maintain strict 2-4 C cold chain.', 'BATCH-MLK-02', 0),
  (3, 101, 4, '[DEMO] Unpolished Sona Masoori Rice', 120.00, 'kg', DATE_ADD(CURDATE(), INTERVAL 90 DAY), 'AMBIENT', 'None', 'Keep sealed sacks off floor on pallets.', 'BATCH-RIC-03', 0),
  (4, 102, 2, '[DEMO] Whole Wheat Sourdough Loaves', 24.00, 'loaves', DATE_ADD(CURDATE(), INTERVAL 1 DAY), 'AMBIENT', 'Wheat, Gluten', 'Pack in breathable kraft sleeves.', 'BATCH-SRD-04', 0),
  (5, 102, 1, '[DEMO] Fresh Baby Spinach Crates', 12.00, 'kg', DATE_SUB(CURDATE(), INTERVAL 2 DAY), 'REFRIGERATED', 'None', 'Expired sample item - must NOT be listed.', 'BATCH-SPN-05', 1)
ON DUPLICATE KEY UPDATE product_name = VALUES(product_name);

-- 7. Demonstration Surplus Listings (Only valid non-expired items)
INSERT INTO surplus_listings (id, product_id, donor_user_id, category_id, title, total_quantity, available_quantity, unit, pickup_address, pickup_city, pickup_pin_code, available_from, collection_deadline, handling_notes) VALUES
  (1, 1, 101, 1, '[DEMO] Surplus Organic Tomatoes (45 kg)', 45.00, 30.00, 'kg', '42 MG Road, Indiranagar', 'Bengaluru', '560038', NOW(), DATE_ADD(NOW(), INTERVAL 36 HOUR), 'Refrigerated crates ready at rear loading dock.'),
  (2, 2, 101, 3, '[DEMO] Surplus Chilled Dairy Milk (30 L)', 30.00, 30.00, 'liters', '42 MG Road, Indiranagar', 'Bengaluru', '560038', NOW(), DATE_ADD(NOW(), INTERVAL 20 HOUR), 'Insulated containers required for NGO pickup.'),
  (3, 4, 102, 2, '[DEMO] End-of-Day Sourdough Loaves', 24.00, 24.00, 'loaves', '18 Link Road, Koramangala', 'Bengaluru', '560034', NOW(), DATE_ADD(NOW(), INTERVAL 18 HOUR), 'Freshly baked today; ideal for evening meal distribution.')
ON DUPLICATE KEY UPDATE title = VALUES(title);

-- 8. Demonstration Donation Request & Redistribution Record
INSERT INTO donation_requests (id, listing_id, ngo_user_id, donor_user_id, donation_centre_id, requested_quantity, approved_quantity, request_status, ngo_notes, donor_response_notes, responded_at) VALUES
  (1, 1, 201, 101, 1, 15.00, 15.00, 'DELIVERED', 'Requesting 15 kg for Indiranagar community kitchen.', 'Approved 15 kg for immediate pickup.', NOW())
ON DUPLICATE KEY UPDATE request_status = VALUES(request_status);

INSERT INTO redistribution_records (id, request_id, listing_id, donor_user_id, ngo_user_id, donation_centre_id, allocated_quantity, unit, current_stage, pickup_scheduled_at, collected_at, delivered_at, handover_notes) VALUES
  (1, 1, 1, 101, 201, 1, 15.00, 'kg', 'DELIVERED', DATE_SUB(NOW(), INTERVAL 4 HOUR), DATE_SUB(NOW(), INTERVAL 2 HOUR), DATE_SUB(NOW(), INTERVAL 1 HOUR), 'Demo completed handover verified at East Hub.')
ON DUPLICATE KEY UPDATE current_stage = VALUES(current_stage);

-- Generate today's expiry alerts via stored procedure
CALL sp_generate_expiry_alerts(3);
