# RePlate Frontend (React + TypeScript + Vite)

**RePlate** — *Rescue Food. Redistribute Hope.*  
*Academic Project: Food Expiry Management and Surplus Redistribution System*

The React + Vite frontend lives in `/src/` (entry `/index.html` -> `/src/main.tsx`).

## Environment Variable Used

- `VITE_API_BASE_URL`: Used in `src/services/api.ts` as the API base URL. Leave blank when served on the same origin (`server.ts` or Vercel rewrites), or set to the deployed backend URL when split-hosted.
- Never place `DB_*` or `JWT_SECRET` variables in frontend code or `VITE_*` variables.

## Key Directories

- `src/pages/` — Landing page, Auth/Admin Claim, Admin/Donor/NGO Dashboards, Food Inventory, Expiry Alerts, Surplus Listings, Donation Requests, Donation Centres, Redistribution Tracking, Reports & Analytics, User Management, and Profile Settings.
- `src/components/` — `RePlateLogo` (`full`, `compact`, `icon`), `StatusBadge`, `DatabaseStatusBanner`, and `DashboardLayout`.
- `public/favicon.svg` — Compact RePlate favicon icon.
