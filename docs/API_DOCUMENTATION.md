# REST API Endpoint Documentation

All authenticated endpoints require `Authorization: Bearer <JWT>`.

| Method | Endpoint | Allowed Roles | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Verifies MySQL connectivity (`SELECT 1`) and checks presence of all 12 tables. |
| `GET` | `/api/public/stats` | Public | Returns live aggregate statistics from MySQL (or `connected: false` if pending). |
| `GET` | `/api/categories` | Public | Lists food categories and handling guidelines. |
| `GET` | `/api/auth/bootstrap-status` | Public | Checks if initial Admin account claim is needed. |
| `POST` | `/api/auth/bootstrap-admin` | Public (1-time) | Claims first Admin account; locks once an Admin exists. |
| `POST` | `/api/auth/register` | Public | Registers `DONOR` or `NGO` inside a MySQL transaction (blocks `ADMIN`). |
| `POST` | `/api/auth/login` | Public | Authenticates email/password via `bcryptjs` and issues JWT. |
| `GET` | `/api/auth/me` | Any Auth | Fetches user and role-specific profile. |
| `PUT` | `/api/auth/profile` | Any Auth | Updates profile and `reminder_interval_days`. |
| `GET` | `/api/products` | `ADMIN`, `DONOR` | Searches/filters food inventory. |
| `POST` | `/api/products` | `ADMIN`, `DONOR` | Creates food product, computes expiry status, logs alert if near expiry. |
| `PUT` | `/api/products/:id` | `ADMIN`, `DONOR` (owner) | Updates product and recalculates expiry status. |
| `DELETE` | `/api/products/:id` | `ADMIN`, `DONOR` (owner) | Deletes product (blocks if linked to surplus listings). |
| `GET` | `/api/expiry-alerts` | `ADMIN`, `DONOR` | Lists product expiry alerts ordered by urgency. |
| `POST` | `/api/expiry-alerts/scan` | `ADMIN`, `DONOR` | Scans inventory dates, updates statuses, and generates alerts/notifications. |
| `PATCH` | `/api/expiry-alerts/:id/acknowledge` | `ADMIN`, `DONOR` | Marks an expiry alert acknowledged. |
| `GET` | `/api/notifications` | Any Auth | Lists user notification history (`?unread=1` supported). |
| `PATCH` | `/api/notifications/:id/read` | Any Auth | Marks notification read. |
| `PATCH` | `/api/notifications/read-all` | Any Auth | Marks all user notifications read. |
| `GET` | `/api/surplus` | Any Auth | Searches/filters surplus food listings. |
| `GET` | `/api/surplus/smart-match` | `NGO`, `ADMIN` | Executes rule-based SQL matching score query. |
| `POST` | `/api/surplus` | `DONOR`, `ADMIN` | Publishes surplus listing (rejects expired products). |
| `PUT` | `/api/surplus/:id` | `DONOR` (owner), `ADMIN` | Updates listing quantities/deadline. |
| `DELETE` | `/api/surplus/:id` | `DONOR` (owner), `ADMIN` | Cancels or deletes listing. |
| `GET` | `/api/requests` | Any Auth | Lists role-scoped donation requests. |
| `POST` | `/api/requests` | Approved `NGO` | Submits donation request (`<= available_quantity`). |
| `POST` | `/api/requests/:id/accept` | `DONOR` (owner), `ADMIN` | Atomic MySQL transaction (`FOR UPDATE`) allocating quantity & creating redistribution record. |
| `POST` | `/api/requests/:id/reject` | `DONOR` (owner), `ADMIN` | Rejects request without reducing inventory. |
| `POST` | `/api/requests/:id/cancel` | `NGO` (owner), `ADMIN` | Cancels pending NGO request. |
| `GET` | `/api/redistributions` | Any Auth | Lists role-scoped redistribution tracking records. |
| `PATCH` | `/api/redistributions/:id/stage` | Participant / `ADMIN` | Advances stage (`ACCEPTED -> SCHEDULED -> COLLECTED -> IN_TRANSIT -> DELIVERED`). |
| `GET` | `/api/centres` | Any Auth | Searches donation centres by city, PIN code, and cold storage. |
| `POST` | `/api/centres` | `ADMIN` | Registers donation centre and logs admin activity. |
| `PUT` | `/api/centres/:id` | `ADMIN` | Updates donation centre. |
| `DELETE` | `/api/centres/:id` | `ADMIN` | Deactivates or removes donation centre. |
| `GET` | `/api/dashboard/summary` | Any Auth | Role-specific live MySQL dashboard aggregations. |
| `GET` | `/api/admin/users` | `ADMIN` | Lists/searches all registered users. |
| `PATCH` | `/api/admin/users/:id/status` | `ADMIN` | Approves/rejects NGOs or activates/deactivates accounts. |
| `GET` | `/api/reports/analytics` | Any Auth | Returns SQL `GROUP BY` / `HAVING` report datasets. |
