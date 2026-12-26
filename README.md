# Evercare Hospital Management System (HMS)

Full-stack Enterprise Hospital Management System built with React, TypeScript, Express, Tailwind CSS, and Prisma ORM with persistent local SQLite storage (`prisma/dev.db`).

## System Scope
- **Business Modules**: 86 registered modules across clinical, diagnostic, inpatient/OT, pharmacy/supply chain, revenue cycle, HR/staffing, quality/governance, support ops, portals, and enterprise integrations
- **Database Schema**: 119 Prisma models mapped to SQLite tables (`prisma/schema.prisma`) with full relational integrity and 16 modular seed scripts (`prisma/seed*.ts`)
- **Frontend**: 94 authenticated application routes plus login/registration views (`client/src/`)
- **Backend**: Modular Express REST API (`server/src/routes/`) with JWT authentication, RBAC permissions, audit logging, file uploads, PDF/XLSX/CSV export, and background cron jobs
- **Offline / Local-First Operation**: Runs completely locally on Windows 10/11, macOS, or Linux with **zero paid cloud hosting** and **zero mandatory API keys** (`VITE_GOOGLE_MAPS_API_KEY` is optional; campus maps render a local fallback if blank)

---

## Windows 10 / 11 Quick Start (One-Click Scripts)

**Prerequisites**: Install **Node.js LTS (v20 or v22)** from [https://nodejs.org/](https://nodejs.org/).

1. **Install & Initialize**
   - Double-click **`INSTALL.bat`**
   - Automatically creates `.env` from `.env.example`, generates cryptographic `JWT_SECRET` and `JWT_REFRESH_SECRET` values, installs dependencies, generates the Prisma client, creates and seeds `prisma\dev.db`, and builds the backend + frontend bundles.
2. **Start the Application**
   - Double-click **`START.bat`**
   - Starts the Express API & web application on `http://localhost:3001`, verifies `/api/health`, and opens the app in your default browser.
3. **Stop the Application**
   - Double-click **`STOP.bat`**
   - Gracefully terminates the running `Evercare-HMS-Server` process on port `3001`.

### Default Administrator Account
- **Email**: `super_admin@hospital.com`
- **Password**: `Admin@123`
- Change this password immediately after your first login. All protected endpoints enforce Bearer JWT + RBAC checks.

---

## Manual / Cross-Platform Setup (macOS / Linux / Developer Mode)

1. Copy `.env.example` to `.env` and populate two distinct secrets for `JWT_SECRET` and `JWT_REFRESH_SECRET`:
   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   ```
2. Install workspace dependencies:
   ```bash
   npm install
   ```
3. Generate Prisma Client, initialize SQLite (`prisma/dev.db`), and seed initial hospital data:
   ```bash
   npm run prisma:generate
   npm run prisma:setup
   ```
4. Build and start:
   ```bash
   npm run build
   npm start
   ```
   - Application URL: `http://localhost:3001`
   - Health check: `http://localhost:3001/api/health`
   - Developer hot-reload mode: run `npm run dev:server` and `npm run dev:client` in separate terminals (`http://localhost:5173` proxies `/api` and `/uploads` to `http://localhost:3001`).

---

## Database Persistence & Backups
- **Active Local Database**: `prisma/dev.db` (configured via `DATABASE_URL=file:./prisma/dev.db` in `.env`). All patient, clinical, pharmacy, laboratory, billing, HR, and governance records persist locally across restarts.
- **SQL & Dump Reference Backups**: Available in `database/`:
  - `database/database-schema.sql`
  - `database/database-data.sql`
  - `database/database-full-backup.dump`
  - `database/database-restore-guide.md`
- **In-App Snapshots**: Super Admins can create SQLite snapshots from **Settings & RBAC -> Run Backup**.

---

## Verification & Quality Scripts
- Type-check: `npm run lint`
- Full production build: `npm run build`
- Schema push / sync: `npm run prisma:migrate`
- Seed scripts: `npm run prisma:seed`
- Playwright E2E regression audit: `npm run test:e2e`
