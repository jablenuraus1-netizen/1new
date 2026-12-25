# Google AI Studio Handoff — Hospital HMS

## Project identity
This repository is the source of truth for the Hospital HMS application. It is a full-stack React + TypeScript + Express + Prisma workspace. The active Prisma datasource in this branch is SQLite; PostgreSQL is **not** configured as the active provider.

## Current verified baseline
- 86 application modules are documented in the project README.
- Prisma schema and seed scripts are part of the source tree.
- Client and server are npm workspaces.
- CI runs clean install, Prisma Client generation, TypeScript checks, and production builds.
- Use npm and the committed `package-lock.json`. Do not introduce Bun, pnpm, Yarn, or a second lockfile.

## Import and run
1. Download the repository ZIP from GitHub (Code → Download ZIP) or use the repository archive.
2. Extract the complete source tree.
3. Open/import the extracted project in the coding environment.
4. Read this file and `README.md` before changing anything.
5. Follow the README local setup. Copy `.env.example` to `.env`, generate unique JWT secrets, install with `npm ci`, generate Prisma Client, initialize/seed the database, then run `npm run dev`.
6. Do not commit `.env`, real credentials, generated local database files, `node_modules`, or build output.

## Master instruction for Google AI Studio

You are taking over an existing Hospital Management System, not starting a new project.

**First inspect the entire repository. Do not immediately rewrite, scaffold, or replace the app.** Map the route tree, all modules, Prisma schema/models/relations, seed scripts, API routes, authentication/authorization, shared UI components, and npm scripts. Produce a concise inventory and identify incomplete or broken workflows before editing.

### Non-negotiable preservation rules
- Preserve all existing modules, routes, pages, navigation, forms, CRUD operations, business rules, role permissions, API endpoints, Prisma models, relations, and seed data unless a specific defect requires a narrowly scoped change.
- Do not delete or replace features merely because they look repetitive or are difficult to understand.
- Do not replace the hospital staff/admin system with a patient-facing portal, dashboard-only mockup, or static prototype.
- Preserve the existing React + TypeScript + Express + Prisma architecture.
- Keep the current SQLite configuration unless I explicitly authorize a PostgreSQL migration. Never claim PostgreSQL is active when the Prisma schema/configuration still uses SQLite.
- Use npm workspaces and the existing `package-lock.json`. Do not add Bun, `bun.lock`, pnpm, Yarn, or another package manager.
- Do not remove seed scripts, demo records, schema files, migrations, or generated-client setup.
- Do not expose secrets. Keep credentials in environment variables and update `.env.example` only with safe placeholders.
- Do not silently change authentication, authorization, session handling, or demo administrator credentials.
- Keep the project runnable locally on Windows and Linux.

### Required engineering process
1. Build a module/route/API/schema inventory before editing.
2. Identify defects with file paths and reproducible evidence.
3. Make small, cohesive changes; avoid broad rewrites.
4. Keep TypeScript strict and remove new unsafe `any` usage.
5. Validate every affected workflow, including create, read, update, delete, filtering, search, pagination, form validation, and role access where applicable.
6. Run:
   - `npm ci`
   - `npx prisma generate --schema=prisma/schema.prisma`
   - `npm run lint`
   - `npm run build`
7. Fix all errors introduced by your changes. Do not report success unless the commands actually pass.
8. Provide a final report listing changed files, preserved modules, schema/database impact, commands executed, test results, and any remaining blockers.

### Database safety
- Never reset, drop, truncate, or overwrite an existing database as a cleanup shortcut.
- Before any schema change, explain the migration and data-loss risk.
- Keep seed scripts repeatable where practical; do not duplicate records on every run.
- Never replace real data with mock data without explicit approval.
- If PostgreSQL migration is later requested, inspect every Prisma provider-specific field, relation, native type, migration, raw SQL query, and seed script before proposing or implementing it. Preserve a tested SQLite path if dual-database support is required.

### Delivery requirement
Return a working, complete application—not just a plan, screenshots, or a mockup. Keep all source files needed to install, build, initialize the database, and run the app. Include a clear list of environment variables and exact Windows PowerShell commands. Do not claim that the app is deployed unless a real deployment target has been configured and verified.

## Important credential warning
The README documents a demo administrator account. It is for local demonstration only. Change its password immediately and never use it in a public or production deployment.
