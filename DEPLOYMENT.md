# RePlate — Deployment Guide

## Step 1: Hosted MySQL via Railway (free, no credit card)

1. Go to https://railway.app — sign in with your GitHub account
2. Click **New Project** → **Deploy from template** → search "MySQL" → click it
3. Wait ~30 seconds for provisioning
4. Click the MySQL service tile → click **Variables** tab
5. Note these five values (you need them for Vercel):
   - `MYSQL_HOST` or `MYSQLHOST`
   - `MYSQL_PORT` or `MYSQLPORT`
   - `MYSQL_DATABASE` or `MYSQLDATABASE`
   - `MYSQL_USER` or `MYSQLUSER`
   - `MYSQL_PASSWORD` or `MYSQLPASSWORD`
6. Click the MySQL service → **Connect** tab → copy the **MySQL Client** connection string

## Step 2: Run schema on Railway MySQL

Open MySQL Workbench:
1. New Connection
2. Hostname: paste Railway MYSQL_HOST
3. Port: paste Railway MYSQL_PORT
4. Username: paste Railway MYSQL_USER
5. Password: paste Railway MYSQL_PASSWORD
6. Test Connection → OK → Connect
7. Open each SQL file and execute in this order:
   - database/01_create_database.sql
   - database/schema.sql
   - database/views_procedures_triggers.sql
   - database/seed_demo.sql (optional)

## Step 3: Deploy to Vercel

1. Go to https://vercel.com → sign in with GitHub
2. Click **Add New Project** → **Import Git Repository**
3. Select `food-expiry-surplus-redistribution`
4. Framework Preset: **Vite**
5. Build Command: `npm run build`
6. Output Directory: `dist`
7. Click **Environment Variables** and add ALL of these:

| Name | Value |
|---|---|
| DB_HOST | Railway MYSQL_HOST value |
| DB_PORT | Railway MYSQL_PORT value |
| DB_NAME | replate |
| DB_USER | Railway MYSQL_USER value |
| DB_PASSWORD | Railway MYSQL_PASSWORD value |
| DB_SSL | true |
| DB_CONNECTION_LIMIT | 5 |
| JWT_SECRET | Set a unique secret in Vercel; never reuse or commit it |
| ADMIN_BOOTSTRAP_PASSCODE | Optional; set a unique value in Vercel if admin bootstrap is enabled |
| FRONTEND_URL | https://YOUR-APP-NAME.vercel.app |
| NODE_ENV | production |

8. Click **Deploy**
9. Wait for build to complete (~2 minutes)
10. Copy the deployment URL (e.g. https://replate-xyz.vercel.app)

## Step 4: Update FRONTEND_URL

After deployment:
1. Go to Vercel → Project Settings → Environment Variables
2. Update FRONTEND_URL to your actual Vercel URL
3. Go to Deployments → click the three dots → Redeploy

## Step 5: Verify deployment

Open: https://YOUR-APP.vercel.app/api/health

Expected response:
```json
{
  "connected": true,
  "schemaReady": true,
  "status": "connected",
  "tableCount": 12
}
```

## Step 6: Update README with live URL

Send the live Vercel URL to Kiro and the README will be updated.
