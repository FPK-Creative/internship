# 📖 Logbook Magang

Digitalisasi logbook & presensi geolocation untuk siswa SMK PKL. Dibangun dengan Hono + React SPA + Cloudflare D1.

## Stack

- **API**: Hono (Cloudflare Workers)
- **Frontend**: React 19 + Vite (SPA, serve via Workers Assets atau Pages)
- **Database**: Cloudflare D1 (SQLite)
- **ORM**: Drizzle ORM
- **Auth**: DIY — httpOnly cookie + bcrypt + D1 sessions
- **Monorepo**: npm workspaces (`@logbook/shared`, `@logbook/api`, `@logbook/web`)

## Quick Start (Local Dev)

```bash
# Install dependencies
npm install
npm approve-scripts esbuild workerd sharp  # approve postinstall scripts

# Setup database (D1 local)
cd packages/api
npx drizzle-kit generate                    # generate migration dari schema
npx wrangler d1 migrations apply logbook-db --local
npx wrangler d1 execute logbook-db --local --file=./seed.sql
cd ../..

# Jalankan dev server (API di :8787, Web di :5173)
npm run dev
```

Buka `http://localhost:5173`.

## Akun Sample

| Peran | Email | Password | Keterangan |
|-------|-------|----------|------------|
| **admin** | `admin@fpkcreative.com` | `admin123` | Akses penuh, manajemen sistem |
| pembimbing | `fajar@fpkcreative.com` | `password123` | Approve/reject catatan siswa |
| siswa | `anisa@email.com` | `password123` | Buat catatan + presensi |
| siswa | `budi@email.com` | `password123` | Buat catatan + presensi |

> ⚠️ **Ganti password admin sebelum production!** Generate hash baru:
> ```bash
> node -e "import('bcryptjs').then(b => console.log(b.default.hashSync('PASSWORD_BARU', 10)))"
> ```

## Deployment ke Cloudflare

Ada dua opsi. **Opsi A (Workers + Assets)** paling sederhana — satu deploy untuk frontend + API + DB. **Opsi B (Pages)** deploy frontend terpisah.

### Prasyarat

```bash
# Login Cloudflare (sekali saja)
npx wrangler login

# Buat D1 database production
cd packages/api
npx wrangler d1 create logbook-db
# → Copy database_id ke wrangler.toml bila membuat database baru
```

Update `packages/api/wrangler.toml`:
```toml
[[d1_databases]]
binding = "DB"
database_name = "logbook-db"
database_id = "<ID-DARI-STEP-DI-ATAS>"
```

Apply migration + seed ke **remote** DB:
```bash
cd packages/api
npx wrangler d1 migrations apply logbook-db --remote
npx wrangler d1 execute logbook-db --remote --file=./seed.sql

# Seed admin user (hash bcrypt untuk password yang kuat)
node -e "import('bcryptjs').then(b => console.log(b.default.hashSync('ADMIN_PASSWORD_KUAT', 10)))"
# → Copy hash, buat file admin-seed.sql:
# INSERT INTO users (nama, email, password_hash, peran, perusahaan, created_at)
# VALUES ('Administrator', 'admin@fpkcreative.com', '<HASH>', 'admin', 'FPK Creative', 1752878400000);
npx wrangler d1 execute logbook-db --remote --file=./admin-seed.sql
```

---

### Opsi A: Workers + Assets (Recommended)

Frontend + API dalam satu Workers deploy. Ini adalah target utama repo ini dan sudah dikonfigurasi di `packages/api/wrangler.toml`.

```bash
# Dari root workspace
npm run build

# Deploy ke Cloudflare Workers (API + static assets)
cd packages/api
npx wrangler deploy
```

Output: `https://logbook-api.<subdomain>.workers.dev`

Set custom domain (opsional) di Cloudflare Dashboard → Workers → logbook-api → Settings → Triggers → Custom Domains → tambah `internship.fpkcreative.space`.

**Redeploy setelah ada perubahan code/UI/config:**
```bash
# Dari root workspace
npm run build

# Deploy ulang Worker + asset frontend
cd packages/api
npx wrangler deploy
```

**Kalau perubahan menyentuh schema database:**
```bash
cd packages/api

# Generate migration baru bila schema berubah
npm run db:generate

# Apply migration ke database production
npx wrangler d1 migrations apply logbook-db --remote

# Lalu deploy ulang Worker
npx wrangler deploy
```

**Kalau hanya ingin publish versi Worker yang sudah pernah di-upload:**
```bash
cd packages/api
npx wrangler versions deploy
```

**Tunnel lokal untuk testing sebelum deploy:**
```bash
# Pastikan wrangler dev berjalan di port 9723
cd packages/api
npx wrangler dev --port 9723

# Tunnel ke domain (butuh cloudflared terinstall)
cloudflared tunnel --url http://localhost:9723
```

---

### Opsi B: Workers (API) + Pages (Frontend) — Terpisah

Pakai ini jika mau scale frontend terpisah atau pakai Cloudflare Pages CI/CD.

**1. Deploy API ke Workers:**
```bash
cd packages/api
# Hapus section [assets] dari wrangler.toml dulu
npx wrangler deploy
# Catat URL: https://logbook-api.<subdomain>.workers.dev
```

**2. Deploy Frontend ke Pages:**
```bash
cd packages/web

# Set VITE_API_URL ke URL API Workers
echo 'VITE_API_URL=https://logbook-api.<subdomain>.workers.dev' > .env.production

npx vite build
npx wrangler pages deploy dist --project-name logbook-web
```

Output: `https://logbook-web.pages.dev`

**3. Update CORS:**

Set `FRONTEND_URL` di Workers ke URL Pages:
```bash
cd packages/api
npx wrangler secret put FRONTEND_URL
# paste: https://logbook-web.pages.dev
```

Atau set via dashboard Workers → logbook-api → Settings → Variables.

---

### Custom Domain (`internship.fpkcreative.space`)

**Jika pakai Workers + Assets (Opsi A):**
1. Cloudflare Dashboard → Workers & Pages → `logbook-api` → Settings → Triggers
2. Custom Domains → Add Custom Domain → `internship.fpkcreative.space`
3. DNS record dibuat otomatis

**Jika pakai Tunnel lokal (alternatif, tanpa deploy ke Workers):**
```bash
cloudflared tunnel create logbook
cloudflared tunnel route dns logbook internship.fpkcreative.space

# Buat ~/.cloudflared/config.yml
cat > ~/.cloudflared/config.yml << EOF
tunnel: <tunnel-id>
credentials-file: ~/.cloudflared/<tunnel-id>.json
ingress:
  - hostname: internship.fpkcreative.space
    service: http://localhost:9723
  - service: http_status:404
EOF

cloudflared tunnel run logbook
```

## API Endpoints

| Method | Path | Auth | Deskripsi |
|--------|------|------|-----------|
| GET | `/api/health` | — | Health check |
| POST | `/api/auth/login` | — | Login, set cookie session |
| POST | `/api/auth/logout` | session | Logout, hapus session |
| GET | `/api/auth/me` | session | Info user yang login |
| PATCH | `/api/auth/profile` | session | Update profile sendiri (nama, email, password) |
| GET | `/api/dashboard` | siswa | Statistik + catatan terbaru |
| GET | `/api/logbook` | siswa | Semua catatan siswa |
| POST | `/api/logbook` | siswa | Tambah catatan harian |
| GET | `/api/attendance` | siswa | State presensi hari ini + riwayat presensi |
| POST | `/api/attendance` | siswa | Catat presensi masuk/keluar berbasis geolocation |
| GET | `/api/admin/overview` | admin | Ringkasan dashboard + snapshot semua data |
| GET/POST/PATCH/DELETE | `/api/admin/users` | admin | CRUD user |
| GET/POST/PATCH/DELETE | `/api/admin/internships` | admin | CRUD program magang |
| GET/POST/PATCH/DELETE | `/api/admin/offices` | admin | CRUD office/lokasi |
| GET/DELETE | `/api/admin/attendance` | admin | Lihat dan hapus data presensi |
| GET/PATCH/DELETE | `/api/admin/logbook` | admin | Review dan hapus logbook |
| GET | `/api/pembimbing/logbook` | pembimbing/admin | Lihat logbook siswa bimbingan |
| PATCH | `/api/pembimbing/logbook/:id` | pembimbing/admin | Approve/reject logbook siswa bimbingan |
| GET | `/api/pembimbing/attendance` | pembimbing/admin | Lihat presensi siswa bimbingan |
| GET | `/api/pembimbing/students` | pembimbing/admin | Ringkasan siswa bimbingan + badge pending |

## Project Structure

```
webApp/
├── packages/
│   ├── shared/          # Types + Drizzle schema (shared FE & BE)
│   │   └── src/
│   │       ├── schema.ts    # Definisi tabel D1
│   │       └── types.ts     # TypeScript interfaces
│   ├── api/             # Hono backend (Cloudflare Workers)
│   │   ├── src/
│   │   │   ├── index.ts         # App entry + middleware
│   │   │   ├── auth.ts          # Session management
│   │   │   ├── db.ts            # Drizzle instance
│   │   │   ├── db-middleware.ts # Middleware inject db
│   │   │   └── routes/
│   │   │       ├── auth.ts
│   │   │       ├── admin.ts
│   │   │       ├── dashboard.ts
│   │   │       ├── logbook.ts
│   │   │       └── supervisor.ts
│   │   ├── migrations/      # Drizzle-generated SQL
│   │   ├── seed.sql         # Data awal (office, users, internships, entries)
│   │   ├── wrangler.toml    # Config Workers + D1 + Assets
│   │   └── .dev.vars        # Env local (FRONTEND_URL)
│   └── web/             # React SPA (Cloudflare Pages/Assets)
│       ├── src/
│       │   ├── App.tsx      # Routing siswa vs pembimbing/admin
│       │   ├── Login.tsx
│       │   ├── Dashboard.tsx
│       │   ├── Logbook.tsx
│       │   ├── Attendance.tsx   # Presensi siswa berbasis geolocation
│       │   ├── Supervisor.tsx   # Admin & pembimbing dashboard
│       │   ├── auth.tsx     # AuthProvider + context
│       │   └── api.ts       # Fetch wrapper
│       └── vite.config.ts
├── docs/
│   ├── PRD-Logbook-Magang.md   # Product Requirements Document
│   └── index.html              # Mockup statis (basis UI)
└── package.json                # Workspace root
```

## Scripts

```bash
# Development
npm run dev              # API (:8787) + Web (:5173) bersamaan
npm run dev:api          # API saja
npm run dev:web          # Web saja

# Database
cd packages/api
npm run db:generate          # Generate migration dari perubahan schema
npm run db:migrate:local     # Apply migration ke D1 local
npm run db:migrate:prod      # Apply migration ke D1 remote
npm run db:seed:local        # Seed data ke D1 local

# Build
npm run build            # Build semua packages

# Deploy
cd packages/api
npm run deploy           # Deploy API + Assets ke Workers (default production path)
cd ../web
npx wrangler pages deploy dist  # Deploy frontend ke Pages (Opsi B)
```

## Tech Notes

- **Auth**: Session token 32-byte random hex, disimpan di D1 table `sessions`. Cookie `httpOnly`, `secure` di HTTPS, `sameSite=None` cross-origin / `Lax` localhost. TTL 7 hari.
- **Profile self-service**: Semua role bisa update nama, email, dan password sendiri. Ganti password mewajibkan password saat ini.
- **Presensi**: Haversine formula, radius kantor dibaca dari `office`. Validasi di sisi server (`status_valid` boolean). Maksimal 1 `masuk` dan 1 `keluar` per siswa per hari.
- **Fallback office**: Jika `internship.office_id` kosong, sistem memakai office pertama yang tersedia sebagai fallback global.
- **UI feedback**: Aksi utama memakai toast ringan untuk sukses/gagal agar selaras dengan kebutuhan MVP.
- **D1 local**: State tersimpan di `.wrangler/state/v3/d1/`. Hapus folder untuk reset.
- **Drizzle schema**: SQLite enum di Drizzle = constraint level TS saja (SQLite tidak punya native enum type).
