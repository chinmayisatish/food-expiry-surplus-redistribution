# Test Cases & Verification Matrix

> **Honest Execution Status:** TypeScript compilation (`tsc --noEmit`) and production bundle (`vite build`) are executed in this build environment. Because no live MySQL 8.0 server is provisioned inside the build container, database-dependent integration tests below are marked **PENDING LIVE MYSQL EXECUTION** until `DB_HOST`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` are connected to a running MySQL 8.0 server.

| ID | Test Area | Scenario & Expected Result | Status |
| :--- | :--- | :--- | :--- |
| TC-01 | Registration & Login | Register Donor & NGO via `/api/auth/register`; verify `ADMIN` registration is rejected with HTTP 403; login returns JWT. | Pending Live MySQL Execution |
| TC-02 | Role-Based Access | NGO calling `POST /api/products` or `GET /api/admin/users` returns HTTP 403; Donor calling `/api/centres` `POST` returns HTTP 403. | Pending Live MySQL Execution |
| TC-03 | Food Product CRUD | Donor creates, edits, filters, and deletes a non-expired product in `food_products`. | Pending Live MySQL Execution |
| TC-04 | Expiry Date Classification | Product with `expiry_date < CURDATE()` is classified `EXPIRED`; `<= reminder_interval_days` is `EXPIRING_SOON`; else `SAFE`. | Pending Live MySQL Execution |
| TC-05 | Expiry Notifications | `POST /api/expiry-alerts/scan` inserts `expiry_alerts` & `notifications`; `PATCH /api/notifications/:id/read` sets `is_read = 1`. | Pending Live MySQL Execution |
| TC-06 | Expired Food Prevention | Attempting `POST /api/surplus` with an `EXPIRED` product is rejected with HTTP 400 and blocked by MySQL trigger `trg_surplus_listings_before_insert`. | Pending Live MySQL Execution |
| TC-07 | NGO Request & Validation | Unverified (`PENDING`) NGO is blocked from `POST /api/requests` (HTTP 403); approved NGO requesting `> available_quantity` gets HTTP 400. | Pending Live MySQL Execution |
| TC-08 | Transactional Acceptance | Concurrent/sequential `POST /api/requests/:id/accept` uses `FOR UPDATE` row lock; deducts `available_quantity`; never goes negative. | Pending Live MySQL Execution |
| TC-09 | Rejection Integrity | `POST /api/requests/:id/reject` marks request `REJECTED` and leaves `surplus_listings.available_quantity` unchanged. | Pending Live MySQL Execution |
| TC-10 | Redistribution Tracking | Valid stage transitions `ACCEPTED -> SCHEDULED -> COLLECTED -> IN_TRANSIT -> DELIVERED` record timestamps and update `listing_status = 'COMPLETED'`. | Pending Live MySQL Execution |
| TC-11 | Donation Centre Search | `GET /api/centres?city=Bengaluru&pin_code=560038` returns matching centres from MySQL. | Pending Live MySQL Execution |
| TC-12 | Reports & Analytics | `GET /api/reports/analytics` returns real `GROUP BY` sums matching stored rows in `food_products` and `redistribution_records`. | Pending Live MySQL Execution |
