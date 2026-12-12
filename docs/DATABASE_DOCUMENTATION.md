# Database Schema & 3NF Normalization Documentation

## 1. Normalization Analysis (1NF → 2NF → 3NF)

- **First Normal Form (1NF):** Every table stores atomic column values with no repeating groups; every table has a single surrogate primary key (`id INT UNSIGNED AUTO_INCREMENT`).
- **Second Normal Form (2NF):** All tables use single-column primary keys, eliminating partial functional dependencies. Role-specific attributes (`donor_profiles`, `ngo_profiles`) are separated from `users` rather than leaving sparse columns in a single user table.
- **Third Normal Form (3NF):** Non-key attributes depend solely on the primary key:
  - Category storage guidelines and shelf-life defaults live in `food_categories`, referenced by `category_id` in `food_products` and `surplus_listings`.
  - Donor/NGO addresses and organization names live in `donor_profiles` / `ngo_profiles` rather than repeating inside `donation_requests` or `redistribution_records`.
  - Hub metadata lives in `donation_centres` referenced by `donation_centre_id`.

## 2. Core Tables Summary (12 Tables)

1. `users` — Authentication, roles (`ADMIN`, `DONOR`, `NGO`), verification status, configurable `reminder_interval_days`.
2. `donor_profiles` — 1:1 donor metadata (`organization_name`, `donor_type`, `city`, `pin_code`, `fssai_license_no`).
3. `ngo_profiles` — 1:1 NGO metadata (`registration_number` UNIQUE, `service_capacity_kg`, `storage_capability`).
4. `food_categories` — Food safety lookup table (`storage_requirement`, `default_shelf_life_days`, `handling_guidelines`).
5. `food_products` — Donor food inventory with `CHECK (quantity >= 0)`, `expiry_date`, `expiry_status`.
6. `surplus_listings` — Published surplus offers with `CHECK (available_quantity >= 0 AND available_quantity <= total_quantity)` and `CHECK (collection_deadline > available_from)`.
7. `donation_centres` — Collection hubs indexed on `(city, pin_code, is_active)`.
8. `donation_requests` — NGO requests against listings with `CHECK (requested_quantity > 0)`.
9. `redistribution_records` — Unique `request_id` audit trail tracking `ACCEPTED -> SCHEDULED -> COLLECTED -> IN_TRANSIT -> DELIVERED`.
10. `notifications` — Persistent user inbox with `is_read` and `read_at`.
11. `expiry_alerts` — Automated escalation records (`EXPIRING_SOON`, `CRITICAL_24H`, `EXPIRED`).
12. `admin_activity_logs` — Immutable administrative audit trail.
