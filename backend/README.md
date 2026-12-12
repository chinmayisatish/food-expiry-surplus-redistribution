# RePlate Backend API Server (Node.js + Express + MySQL2)

**RePlate** — *Rescue Food. Redistribute Hope.*  
*Academic Project: Food Expiry Management and Surplus Redistribution System*

The backend provides RESTful JSON endpoints under `/api/*` backed strictly by **MySQL 8.0** via `mysql2/promise`.

## Server Environment Variables

- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_SSL` — Used in `backend/config/db.ts` for MySQL 8.0 connection pooling and `/api/health` diagnostics.
- `FRONTEND_URL` — Used in `backend/app.ts` to strictly allowlist the frontend origin in CORS validation.
- `JWT_SECRET`, `ADMIN_BOOTSTRAP_PASSCODE` — Used in `backend/middleware/auth.ts` and `backend/routes/authRoutes.ts` for token signing and optional first-run Admin setup protection.

## Key Modules

- `backend/config/db.ts` — Connection pool, parameterized SQL helpers, `withTransaction()` wrapper, and live `checkDatabaseHealth()`.
- `backend/middleware/auth.ts` — JWT Bearer verification against `users` table, role checks (`ADMIN`, `DONOR`, `NGO`), and NGO verification enforcement.
- `backend/routes/` — Modular Express routes for auth, inventory/expiry, surplus & SQL matching, atomic donation requests/redistribution, donation centres, and Admin analytics.
