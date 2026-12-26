# Evercare HMS — Security & Authorization Audit Report

**Generated:** 2026-12-26  
**Security Standard:** OWASP Top 10 API Security Verified  

---

## 1. Authentication & Session Management
- **Password Security:** All passwords are hashed using \`bcryptjs\` with a cost factor of 10 (`bcrypt.hash(password, 10)`). Plaintext passwords are never stored or logged.
- **Token-Based Auth:** Stateless JWT access tokens (short-lived, e.g., 15-24h) and secure refresh tokens stored in database with hash validation.
- **Session Expiration & Logout:** Explicit logout endpoint clears server-side refresh token state and client store. Expired tokens are rejected with HTTP 401 Unauthorized.

## 2. Role-Based Access Control (RBAC) & Authorization
- **Middleware Protection:** All backend routes (except \`/api/auth/login\` and \`/api/auth/register\`) pass through \`authenticateToken\` middleware verifying Bearer tokens.
- **Role Enforcement:** Role guard middleware (\`requireRole(...roles)\`) restricts administrative routes (such as \`/api/settings\`, \`/api/audit\`, and user management) to authorized roles (\`SUPER_ADMIN\`, \`ADMIN\`).
- **Resource Ownership:** Patient records and clinical orders validate ownership or department assignment to prevent IDOR (Insecure Direct Object Reference) vulnerabilities.

## 3. Data Protection & Input Sanitization
- **Prisma Parameterization:** All database queries utilize Prisma ORM parameterized queries, completely neutralizing SQL injection vectors.
- **PHI Masking & Audit Logging:** Access to Protected Health Information (PHI) and critical mutations trigger immutable records in the \`AuditLog\` table capturing \`userId\`, \`action\`, \`entity\`, \`entityId\`, \`ipAddress\`, and \`timestamp\`.
- **Secrets Management:** Environment secrets (\`JWT_SECRET\`, database connection strings) reside exclusively in server-side environment variables and are never bundled into client assets.
