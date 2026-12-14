# RePlate — Rescue Food. Redistribute Hope.

**Food Expiry Management and Surplus Redistribution System**

> **Academic Project** · Department of Artificial Intelligence and Machine Learning
> **Primary Focus:** Relational Database Management Systems (MySQL 8.0)

---

## Live Deployment

| Resource | URL |
|---|---|
| **Live Application** | [https://food-expiry-surplus-redistribution.vercel.app](https://food-expiry-surplus-redistribution.vercel.app) — MySQL health check passed (12/12 tables) |
| **GitHub Repository** | https://github.com/chinmayisatish/food-expiry-surplus-redistribution |

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Technology Stack](#2-technology-stack)
3. [Features — All 42 Requirements](#3-features--all-42-requirements)
4. [Project Structure](#4-project-structure)
5. [Local Setup — Step by Step](#5-local-setup--step-by-step)
6. [Database Configuration](#6-database-configuration)
7. [Vercel Deployment](#7-vercel-deployment)
8. [Environment Variables](#8-environment-variables)
9. [API Endpoints](#9-api-endpoints)
10. [DBMS Academic Requirements](#10-dbms-academic-requirements)
11. [User Roles & Demo Accounts](#11-user-roles--demo-accounts)

---

## 1. Project Overview

RePlate is a full-stack web application that connects food donors (grocery stores, restaurants, caterers) with verified NGOs to redistribute surplus food before it expires. The platform enforces food safety rules at the database level, preventing expired food from ever being listed or allocated.

**Problem:** Edible perishable food is wasted because donors and NGOs have no shared visibility of expiry dates and surplus availability.

**Solution:** A centralized MySQL 8.0 relational platform with:
- Automated expiry classification (SAFE / EXPIRING_SOON / EXPIRED)
- Atomic MySQL transactions for all donation allocations
- Role-based access control (Admin / Donor / NGO)
- Rule-based SQL matching of surplus to NGO capacity and location

---

## 2. Technology Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19, TypeScript, Tailwind CSS v4, Recharts, Lucide React |
| **Backend** | Node.js, Express.js, TypeScript, tsx |
| **Database** | MySQL 8.0+ via mysql2/promise |
| **Auth** | JWT (jsonwebtoken), bcryptjs |
| **Deployment** | Vercel (frontend + serverless API), Railway (MySQL) |

---

## 3. Features — All 42 Requirements

### Admin
- Platform overview dashboard with live MySQL metrics
- User management — approve/reject NGOs, activate/deactivate accounts
- NGO verification workflow (PENDING → APPROVED / REJECTED)
- Donation centre CRUD with admin activity logs
- Inventory monitoring across all donors
- SQL analytics and reports

### Donor
- Food product CRUD with batch codes, storage conditions, allergen info
- Automated expiry status classification on INSERT/UPDATE (via MySQL trigger)
- Configurable expiry reminder window (1â€“30 days)
- Non-expired surplus listing creation with collection deadlines
- Accept/reject NGO donation requests (atomic MySQL transaction)
- Delivery handover tracking (ACCEPTED → SCHEDULED → COLLECTED → IN_TRANSIT → DELIVERED)

### NGO
- Surplus food catalog with search by city, PIN code, and category
- Rule-based SQL smart matching (expiry urgency + location + category fit + capacity)
- Quantity-validated donation requests
- Donation centre search by city/PIN and cold storage availability
- Redistribution delivery tracking

### Safety Rules (enforced at both database and API level)
- Expired products are blocked from surplus listing (MySQL trigger + API check)
- Over-allocation prevented via `SELECT ... FOR UPDATE` row locking
- Duplicate pending requests blocked per NGO per listing
- Quantity validation on every request

---

## 4. Project Structure

```
replate/
â”œâ”€â”€ server.ts                    # Unified entry point (Express + Vite dev server)
â”œâ”€â”€ vercel.json                  # Vercel deployment config
â”œâ”€â”€ package.json
â”œâ”€â”€ tsconfig.json                # TypeScript config — React frontend
â”œâ”€â”€ tsconfig.node.json           # TypeScript config — Node.js backend
â”œâ”€â”€ .env.example                 # Template for environment variables
â”‚
â”œâ”€â”€ api/
â”‚   â””â”€â”€ index.ts                 # Vercel serverless handler (wraps Express app)
â”‚
â”œâ”€â”€ backend/
â”‚   â”œâ”€â”€ app.ts                   # Express app factory, CORS, error handler
â”‚   â”œâ”€â”€ config/
â”‚   â”‚   â””â”€â”€ db.ts                # MySQL pool, query(), withTransaction(), health check
â”‚   â”œâ”€â”€ middleware/
â”‚   â”‚   â””â”€â”€ auth.ts              # JWT middleware, requireRole(), requireApprovedNgo()
â”‚   â””â”€â”€ routes/
â”‚       â”œâ”€â”€ publicRoutes.ts      # /api/health, /api/public/stats, /api/categories
â”‚       â”œâ”€â”€ authRoutes.ts        # register, login, /me, profile, bootstrap-admin
â”‚       â”œâ”€â”€ inventoryRoutes.ts   # Food products, expiry alerts, notifications
â”‚       â”œâ”€â”€ surplusRoutes.ts     # Surplus listings, smart-match
â”‚       â”œâ”€â”€ donationRoutes.ts    # Donation requests, redistribution tracking
â”‚       â”œâ”€â”€ centreRoutes.ts      # Donation centres CRUD
â”‚       â””â”€â”€ adminRoutes.ts       # Dashboard, user management, analytics
â”‚
â”œâ”€â”€ database/
â”‚   â”œâ”€â”€ 01_create_database.sql   # CREATE DATABASE
â”‚   â”œâ”€â”€ schema.sql               # 12 normalized tables (3NF)
â”‚   â”œâ”€â”€ views_procedures_triggers.sql  # 4 views, 4 triggers, 3 stored procedures
â”‚   â””â”€â”€ seed_demo.sql            # Optional demo data
â”‚
â”œâ”€â”€ src/                         # React frontend
â”‚   â”œâ”€â”€ App.tsx                  # Root component, routing
â”‚   â”œâ”€â”€ types.ts                 # Shared TypeScript interfaces
â”‚   â”œâ”€â”€ services/api.ts          # Fetch wrapper with JWT auth
â”‚   â”œâ”€â”€ components/
â”‚   â”‚   â”œâ”€â”€ DatabaseStatusBanner.tsx
â”‚   â”‚   â”œâ”€â”€ RePlateLogo.tsx
â”‚   â”‚   â”œâ”€â”€ StatusBadge.tsx
â”‚   â”‚   â””â”€â”€ workspace/DashboardLayout.tsx
â”‚   â””â”€â”€ pages/
â”‚       â”œâ”€â”€ LandingPage.tsx
â”‚       â”œâ”€â”€ AuthPage.tsx
â”‚       â”œâ”€â”€ RoleDashboardPage.tsx
â”‚       â”œâ”€â”€ FoodInventoryPage.tsx
â”‚       â”œâ”€â”€ ExpiryAlertsPage.tsx
â”‚       â”œâ”€â”€ SurplusListingsPage.tsx
â”‚       â”œâ”€â”€ DonationRequestsPage.tsx
â”‚       â”œâ”€â”€ DonationCentresPage.tsx
â”‚       â”œâ”€â”€ RedistributionTrackingPage.tsx
â”‚       â”œâ”€â”€ ReportsAnalyticsPage.tsx
â”‚       â”œâ”€â”€ UserManagementPage.tsx
â”‚       â””â”€â”€ ProfileSettingsPage.tsx
â”‚
â””â”€â”€ docs/
    â”œâ”€â”€ ER_AND_DFD_DIAGRAMS.md
    â”œâ”€â”€ DATABASE_DOCUMENTATION.md
    â”œâ”€â”€ API_DOCUMENTATION.md
    â””â”€â”€ TEST_CASES.md
```

---

## 5. Local Setup — Step by Step

### Prerequisites
- Node.js 18+ and npm
- MySQL 8.0 (service must be running)
- Git

### 1. Clone the repository

```bash
git clone https://github.com/chinmayisatish/food-expiry-surplus-redistribution.git
cd food-expiry-surplus-redistribution
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

```bash
copy .env.example .env
```

Open `.env` and fill in:
- `DB_PASSWORD` — your MySQL root password
- `JWT_SECRET` — any random string of 32+ characters

### 4. Add MySQL bin to your system PATH (Windows)

Add `C:\Program Files\MySQL\MySQL Server 8.0\bin` to your Windows PATH so you can run `mysql` from the terminal.

### 5. Create the database and schema

```bash
mysql -u root -p < database/01_create_database.sql
mysql -u root -p replate < database/schema.sql
mysql -u root -p replate < database/views_procedures_triggers.sql
```

Optional — load demo data:
```bash
mysql -u root -p replate < database/seed_demo.sql
```

### 6. Start the development server

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

The app checks MySQL connectivity on startup. The status banner at the top shows whether the database is connected.

### 7. Create the first Admin account

On first run, the login page shows a **"Claim First Admin"** tab. Use it to create the Admin account with the passcode from your `.env` (`ADMIN_BOOTSTRAP_PASSCODE`).

---

## 6. Database Configuration

### Schema — 12 Normalized Tables (3NF)

| Table | Purpose |
|---|---|
| `users` | Authentication, roles, verification status |
| `donor_profiles` | 1:1 extension for DONOR users |
| `ngo_profiles` | 1:1 extension for NGO users |
| `food_categories` | Reference data for food types and shelf life |
| `food_products` | Donor inventory with expiry tracking |
| `surplus_listings` | Published surplus food available for allocation |
| `donation_centres` | Physical collection and redistribution hubs |
| `donation_requests` | NGO requests against surplus listings |
| `redistribution_records` | Delivery audit trail after allocation |
| `notifications` | In-app notification history |
| `expiry_alerts` | Automated expiry escalation records |
| `admin_activity_logs` | Administrative audit trail |

### DBMS Features Implemented

- **Foreign keys** — 15 FK relationships with CASCADE / RESTRICT / SET NULL
- **CHECK constraints** — quantity non-negative, reminder days 1â€“30, etc.
- **Composite indexes** — on expiry status, city/PIN, listing status
- **4 Views** — `vw_active_surplus_catalog`, `vw_expiry_risk_summary`, `vw_ngo_redistribution_summary`, `vw_category_availability`
- **4 Triggers** — auto-compute expiry status on product INSERT/UPDATE; block expired listings on INSERT/UPDATE
- **3 Stored Procedures** — `sp_generate_expiry_alerts`, `sp_accept_donation_request`, `sp_smart_match_surplus`
- **Transactions** — all critical mutations use `withTransaction()` with automatic ROLLBACK
- **Row locking** — `SELECT ... FOR UPDATE` prevents concurrent over-allocation

---

## 7. Vercel Deployment

### Step 1 — Provision a hosted MySQL database

Use [Railway](https://railway.app):
1. Create a free account
2. New Project → Add MySQL
3. Note the connection details: host, port, database, user, password

Then run the schema against Railway:
1. Open MySQL Workbench
2. Connect using Railway credentials
3. Run `database/01_create_database.sql`, `database/schema.sql`, `database/views_procedures_triggers.sql` in order

### Step 2 — Deploy to Vercel

1. Push this repository to GitHub
2. Go to [vercel.com](https://vercel.com) → Import Git Repository
3. Select `food-expiry-surplus-redistribution`
4. Set build settings:
   - Build Command: `npm run build`
   - Output Directory: `dist`

### Step 3 — Set environment variables in Vercel

In Vercel → Project Settings → Environment Variables, add:

| Variable | Value |
|---|---|
| `DB_HOST` | Railway MySQL host |
| `DB_PORT` | Railway MySQL port |
| `DB_NAME` | `replate` |
| `DB_USER` | Railway MySQL user |
| `DB_PASSWORD` | Railway MySQL password |
| `DB_SSL` | `true` |
| `JWT_SECRET` | Your 32+ character secret |
| `ADMIN_BOOTSTRAP_PASSCODE` | Your chosen admin passcode |
| `FRONTEND_URL` | `https://your-app.vercel.app` |

---

## 8. Environment Variables

| Variable | Side | Purpose |
|---|---|---|
| `PORT` | Server | Express listening port (default 3000) |
| `FRONTEND_URL` | Server | Comma-separated allowed CORS origins |
| `VITE_API_BASE_URL` | Client | API base URL (blank = same-origin) |
| `DB_HOST` | Server | MySQL host |
| `DB_PORT` | Server | MySQL port (default 3306) |
| `DB_NAME` | Server | Database name |
| `DB_USER` | Server | MySQL username |
| `DB_PASSWORD` | Server | MySQL password — **never expose in client code** |
| `DB_SSL` | Server | `true` for cloud MySQL providers |
| `JWT_SECRET` | Server | Token signing secret — 32+ chars |
| `ADMIN_BOOTSTRAP_PASSCODE` | Server | Protects first Admin creation |

---

## 9. API Endpoints

All authenticated endpoints require `Authorization: Bearer <JWT>`.

| Method | Endpoint | Roles | Description |
|---|---|---|---|
| GET | `/api/health` | Public | MySQL connectivity check |
| GET | `/api/public/stats` | Public | Live platform statistics |
| GET | `/api/categories` | Public | Food categories list |
| GET | `/api/auth/bootstrap-status` | Public | Check if admin setup needed |
| POST | `/api/auth/bootstrap-admin` | Public (1-time) | Create first Admin account |
| POST | `/api/auth/register` | Public | Register Donor or NGO |
| POST | `/api/auth/login` | Public | Email/password login → JWT |
| GET | `/api/auth/me` | Auth | Fetch current user + profile |
| PUT | `/api/auth/profile` | Auth | Update profile |
| GET | `/api/products` | ADMIN, DONOR | List/search food inventory |
| POST | `/api/products` | ADMIN, DONOR | Add food product |
| PUT | `/api/products/:id` | ADMIN, DONOR | Update food product |
| DELETE | `/api/products/:id` | ADMIN, DONOR | Delete food product |
| GET | `/api/expiry-alerts` | ADMIN, DONOR | List expiry alerts |
| POST | `/api/expiry-alerts/scan` | ADMIN, DONOR | Run expiry scan |
| PATCH | `/api/expiry-alerts/:id/acknowledge` | ADMIN, DONOR | Acknowledge alert |
| GET | `/api/notifications` | Auth | Notification inbox |
| PATCH | `/api/notifications/:id/read` | Auth | Mark notification read |
| PATCH | `/api/notifications/read-all` | Auth | Mark all read |
| GET | `/api/surplus` | Auth | Browse surplus listings |
| GET | `/api/surplus/smart-match` | NGO, ADMIN | Rule-based SQL matching |
| POST | `/api/surplus` | DONOR, ADMIN | Publish surplus listing |
| PUT | `/api/surplus/:id` | DONOR, ADMIN | Update listing |
| DELETE | `/api/surplus/:id` | DONOR, ADMIN | Cancel listing |
| GET | `/api/requests` | Auth | Donation requests |
| POST | `/api/requests` | Approved NGO | Submit donation request |
| POST | `/api/requests/:id/accept` | DONOR, ADMIN | Accept (atomic transaction) |
| POST | `/api/requests/:id/reject` | DONOR, ADMIN | Reject request |
| POST | `/api/requests/:id/cancel` | NGO, ADMIN | Cancel request |
| GET | `/api/redistributions` | Auth | Redistribution records |
| PATCH | `/api/redistributions/:id/stage` | Participant | Advance delivery stage |
| GET | `/api/centres` | Auth | Donation centres search |
| POST | `/api/centres` | ADMIN | Register centre |
| PUT | `/api/centres/:id` | ADMIN | Update centre |
| DELETE | `/api/centres/:id` | ADMIN | Deactivate centre |
| GET | `/api/dashboard/summary` | Auth | Role-specific KPI metrics |
| GET | `/api/admin/users` | ADMIN | List all users |
| PATCH | `/api/admin/users/:id/status` | ADMIN | Update user verification |
| GET | `/api/reports/analytics` | Auth | SQL analytics datasets |

---

## 10. DBMS Academic Requirements

| Requirement | Implementation |
|---|---|
| Multi-table JOINs | Every route — 4â€“6 table JOINs in inventory, surplus, donation, admin routes |
| Nested queries / subqueries | Smart-match route, analytics GROUP BY / HAVING |
| Views | 4 views in `views_procedures_triggers.sql` |
| Indexes | 12+ composite indexes in `schema.sql` |
| Stored Procedures | 3 procedures — expiry alerts, donation accept, smart match |
| Triggers | 4 triggers — auto expiry status, block expired listings |
| Transactions + ROLLBACK | `withTransaction()` used in all critical mutations |
| Row locking | `SELECT ... FOR UPDATE` in accept and listing creation |
| 3NF Normalization | All 12 tables — no transitive dependencies |
| Foreign Keys | 15 FK constraints with CASCADE / RESTRICT / SET NULL |
| CHECK constraints | 8 CHECK constraints in schema |
| Audit log | `admin_activity_logs` table, written on every admin action |

---

## 11. User Roles & Demo Accounts

The optional `database/seed_demo.sql` script contains demonstration records. It is not run during setup. For local demonstrations, create accounts through registration and approve NGO accounts through the Admin interface. No shared demo password is published.

Admin account is claimed via the **"Claim First Admin"** tab on the login page on first run.

---

*RePlate — Food Expiry Management and Surplus Redistribution System*
*Department of Artificial Intelligence and Machine Learning — DBMS PBL Academic Project*
