# Logbook Magang

Digital logbook + geolocation presensi untuk siswa magang SMK PKL.

## Stack
- **Frontend:** React + Vite → Cloudflare Pages
- **Backend:** Hono → Cloudflare Workers
- **Database:** D1 (SQLite) → Cloudflare D1
- **ORM:** Drizzle ORM

## Quick Start

```bash
# 1. Install
npm install

# 2. Generate migration + apply to local D1
npm -w @logbook/api run db:generate
npm -w @logbook/api run db:migrate:local

# 3. Seed sample data
npm -w @logbook/api run db:seed:local

# 4. Run dev (API :8787 + Web :5173)
npm run dev
```

## Sample Accounts
- **Siswa:** anisa@email.com / password123
- **Pembimbing:** fajar@fpkcreative.com / password123

## Deploy to Cloudflare
```bash
# Create D1 database (one-time)
npx wrangler d1 create logbook-db
# → Update database_id in packages/api/wrangler.toml

# Deploy API
npm -w @logbook/api run deploy

# Deploy Web
npm -w @logbook/web run deploy
```
