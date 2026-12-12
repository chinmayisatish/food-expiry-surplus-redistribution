# RePlate — Rescue Food. Redistribute Hope.

**A food expiry management and surplus redistribution platform connecting donors with NGOs.**

> **Academic Project Title:** *Food Expiry Management and Surplus Redistribution System*  
> **Department:** Department of Artificial Intelligence and Machine Learning (DBMS Problem-Based Learning)  
> **Primary Academic Focus:** Relational Database Management Systems (MySQL 8.0)

---

## 1. Live Application & Database Status

- **Live Deployment URL:** *Pending Vercel & external MySQL 8.0 provisioning*
- **Database Status:** Connects at runtime to **MySQL 8.0+** using server environment variables (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`). The application checks `SELECT 1` and verifies all 12 tables via `/api/health` and never fabricates database state.

---

## 2. Project Overview

**RePlate** is the full-stack application implementation of the **Food Expiry Management and Surplus Redistribution System**. It enables grocery stores, restaurants, caterers, and individual donors to track food expiry dates, publish eligible non-expired surplus listings, and execute atomic MySQL transactions when verified NGOs request and collect food.

## 3. Problem Statement & Proposed Solution

- **Problem:** Edible perishable food is frequently wasted due to fragmented expiry visibility and uncoordinated donor-to-NGO handovers.
- **Solution:** A centralized **MySQL 8.0** relational platform enforcing Role-Based Access Control (**Admin**, **Donor**, **NGO**), automated expiry status classification (`SAFE`, `EXPIRING_SOON`, `EXPIRED`), expired-item donation blocks, row-locked inventory allocation (`SELECT ... FOR UPDATE`), and rule-based SQL matching.

## 4. User Roles & All 42 Implemented Features

| Role | Capabilities |
| :--- | :--- |
| **ADMIN** | Platform overview, user management, NGO verification (`APPROVED`/`REJECTED`), donation centre CRUD, inventory & expiry monitoring, activity audit logs, and SQL analytics. |
| **DONOR** | Profile management, food product CRUD, expiry tracking & alerts, non-expired surplus publishing, atomic accept/reject on NGO requests, and delivery handover tracking. |
| **NGO** | Profile management, surplus search & filtering, transparent rule-based SQL matching, quantity-validated donation requests, city/PIN donation centre search, and delivery tracking. |

All 42 agreed functional requirements across Food Expiry Management (1–8), Expiry Notifications (9–13), Surplus Food Management (14–19), Donor & NGO Management (20–27), Donation Centre Management (28–32), Redistribution Tracking (33–38), Admin Dashboard (39), Reports & Analytics (40), Relational Database Integrity (41), and Rule-Based Smart Matching (42) are implemented.

## 5. Technology Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Recharts, Lucide React
- **Backend:** Node.js, Express.js, JWT (`jsonwebtoken`), `bcryptjs`, `cors`
- **Database:** MySQL 8.0+ via `mysql2/promise`

## 6. Environment Configuration Guide

### Core Required Variables

| Variable | Side | Purpose |
| :--- | :--- | :--- |
| `FRONTEND_URL` | Server | Origin URL allowlisted in Express CORS middleware (`backend/app.ts`) for browser origin validation. |
| `VITE_API_BASE_URL` | Client | Base URL for API calls in `src/services/api.ts`. Leave empty for same-origin Express/Vite or Vercel rewrites; set to your backend URL if frontend and backend are hosted separately. |
| `DB_HOST` | Server | MySQL 8.0 server hostname (never exposed to client code). |
| `DB_PORT` | Server | MySQL 8.0 TCP port (typically `3306`, or custom port from your cloud MySQL host). |
| `DB_NAME` | Server | Target MySQL database/schema name (e.g., `food_redistribution_db`). |
| `DB_USER` | Server | MySQL username with `SELECT`, `INSERT`, `UPDATE`, `DELETE`, `EXECUTE` privileges. |
| `DB_PASSWORD` | Server | MySQL user password. **Server-only secret—never expose in frontend code.** |

### Additional Recommended Variables

| Variable | Side | Why Needed |
| :--- | :--- | :--- |
| `DB_SSL` | Server | Set to `true` when connecting to managed cloud MySQL hosts (Aiven, AWS RDS, Railway, Azure) that require TLS/SSL. |
| `JWT_SECRET` | Server | Long random secret (32+ chars) so authentication tokens remain valid across server restarts or serverless invocations. |
| `ADMIN_BOOTSTRAP_PASSCODE` | Server | Optional passcode protecting the one-time First-Run Admin Claim endpoint (`POST /api/auth/bootstrap-admin`). |

## 7. MySQL 8.0 Database Setup & Local Run

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env

# 3. Create database, 12 normalized tables, triggers, views, and procedures
mysql -u root -p < database/01_create_database.sql
mysql -u root -p food_redistribution_db < database/schema.sql
mysql -u root -p food_redistribution_db < database/views_procedures_triggers.sql

# Optional: load clearly-labelled demonstration records
mysql -u root -p food_redistribution_db < database/seed_demo.sql

# 4. Run full-stack application (port 3000)
npm run dev
```

## 8. Documentation Index

- [`docs/ER_AND_DFD_DIAGRAMS.md`](docs/ER_AND_DFD_DIAGRAMS.md) — ER Diagram and DFD Level 0 & Level 1
- [`docs/DATABASE_DOCUMENTATION.md`](docs/DATABASE_DOCUMENTATION.md) — 12 tables and 3NF normalization analysis
- [`docs/API_DOCUMENTATION.md`](docs/API_DOCUMENTATION.md) — REST API specification
- [`docs/TEST_CASES.md`](docs/TEST_CASES.md) — Verification matrix
- [`database/README.md`](database/README.md) · [`backend/README.md`](backend/README.md) · [`frontend/README.md`](frontend/README.md)
