# LigtasBili PH

**Privacy-Preserving Online-Selling Scam Risk Checker & Tamper-Evident PNP-ACG / CICC Evidence Dossier Builder (RA 10173 & RA 12010 Aligned).**

Built as a 100% standalone, open-source, VS Code-portable TypeScript monorepo (`React 19 + Tailwind CSS v4` Modern Pinoy minimalist UI with live `FIL | EN` toggle, `Node.js + Express + Zod + PDFKit` backend, and `PostgreSQL 16` database).

## Quickstart in VS Code
```bash
cd ligtasbili-ph
npm install
npm run dev
```
- **Web App:** http://localhost:5173
- **REST API:** http://localhost:4000/api/v1/health
- **OpenAPI Docs:** http://localhost:4000/api/docs

## Synthetic Test Identifiers (Zero Real People Accused)
- **High Risk (`MOBILE_EWALLET`):** `09170009999` (or `+63 917-000-9999` — proves PH canonicalization!)
- **Caution (`MOBILE_EWALLET`):** `09180005555`
- **Under Appeal (`BANK_ACCOUNT`):** `109900007777`
- **Clean (`MOBILE_EWALLET`):** `09171112222`

## Moderator Demo Accounts (Password: `LigtasBili@2026!`)
- **Moderator:** `mod@ligtasbili.ph`
- **Admin:** `admin@ligtasbili.ph`

## Verification Commands
```bash
npm run typecheck
npm run test
npm run build
```

## Real-Life Production Deployment Guide (Free / Low-Cost Cloud)

In production (`NODE_ENV=production`), LigtasBili PH automatically:
- **Refuses to boot** if default `dev_only_` secrets are still present.
- **Hides all synthetic Demo pills & demo login shortcuts** from the frontend (`SHOW_DEMO_SAMPLES` is off in production builds).
- **Skips synthetic demo seeding** and bootstraps only your real `INITIAL_ADMIN_EMAIL` / `INITIAL_ADMIN_PASSWORD` account.
- **Serves both the API and compiled React Web App from one single Node.js server** (`SERVE_WEB_DIST=true`).

### Option 1 — Deploy Free HTTPS Web App on Render + Neon PostgreSQL 16
1. Push the `ligtasbili-ph/` folder to a GitHub repository.
2. Create a free PostgreSQL 16 database on [Neon](https://neon.tech) or [Supabase](https://supabase.com) and copy its `DATABASE_URL` (`postgresql://...`).
3. Generate unique production cryptographic secrets locally:
   ```bash
   npm run secrets:generate
   ```
4. On [Render](https://render.com), click **New → Blueprint** (uses `render.yaml`) or **New → Web Service**:
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
   - **Environment Variables:**
     - `NODE_ENV=production`
     - `SERVE_WEB_DIST=true`
     - `DATABASE_URL=<your-neon-or-supabase-postgresql-url>`
     - `CORS_ORIGIN=https://<your-app-name>.onrender.com`
     - `HMAC_IDENTIFIER_PEPPER=<generated-64-char-hex>`
     - `JWT_ACCESS_SECRET=<generated-64-char-hex>`
     - `JWT_REFRESH_SECRET=<generated-64-char-hex>`
     - `INITIAL_ADMIN_EMAIL=<your-real-admin-email>`
     - `INITIAL_ADMIN_PASSWORD=<your-strong-12+-char-password>`
5. Open your live `https://<your-app-name>.onrender.com` URL on any phone or browser!

### Option 2 — Self-Hosted VPS / Docker Compose
```bash
npm run secrets:generate
# Create .env with production secrets + PostgreSQL DATABASE_URL
docker compose up -d
npm run build
NODE_ENV=production npm start
```
