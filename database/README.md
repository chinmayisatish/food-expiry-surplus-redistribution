# RePlate — MySQL 8.0 Database Setup Guide

**RePlate** — *Rescue Food. Redistribute Hope.*  
*Academic Project: Food Expiry Management and Surplus Redistribution System*

This directory contains all SQL scripts required to provision and test the relational database (`food_redistribution_db`) in **MySQL 8.0+**.

## Script Execution Order

1. **`01_create_database.sql`** — Creates `food_redistribution_db` with `utf8mb4_unicode_ci` collation.
2. **`schema.sql`** — Creates all **12 normalized 3NF tables** (`users`, `donor_profiles`, `ngo_profiles`, `food_categories`, `food_products`, `surplus_listings`, `donation_centres`, `donation_requests`, `redistribution_records`, `notifications`, `expiry_alerts`, `admin_activity_logs`) with primary keys, foreign keys, `CHECK` constraints, `UNIQUE` constraints, and indexes.
3. **`views_procedures_triggers.sql`** — Creates 4 views, 4 integrity/expiry triggers, and 3 stored procedures.
4. **`seed_demo.sql`** *(Optional, clearly labelled `[DEMO]` data)* — Inserts standard food categories, demo Donor/NGO accounts, demo donation centres, and sample inventory/listings.
5. **`queries.sql`** — Reference collection of analytical SQL queries (`JOIN`, `GROUP BY`, `HAVING`, subqueries, `CASE` aggregates, row-level locking transactions).

## Example CLI Commands

```bash
mysql -u root -p < database/01_create_database.sql
mysql -u root -p food_redistribution_db < database/schema.sql
mysql -u root -p food_redistribution_db < database/views_procedures_triggers.sql
mysql -u root -p food_redistribution_db < database/seed_demo.sql
```
