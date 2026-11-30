# AtlasWMS — Warehouse Management System

**AtlasWMS** is a full-stack **Warehouse Management System (WMS)** built with a **React + TypeScript** frontend and a **Django REST Framework (DRF)** backend using **SimpleJWT** authentication, **SQLite** for local development, and **PostgreSQL** support for production deployment.

The platform models a **5×5 automated storage and retrieval warehouse grid** (`A1` transfer point + `24` permanent storage locations across `A2–E5`), supporting atomic pallet loading/unloading, active pallet search and inspection, read-only shuttle telemetry, an Auditor occupancy analytics dashboard with 7-day history, and Admin user management with strict backend and frontend role-based access control.

---

## Live Links & Submission Placeholders

| Resource | URL |
| :--- | :--- |
| **Live Frontend (Vercel)** | `<Add deployed Vercel URL after deployment>` |
| **Live Backend API (Render)** | `<Add deployed Render URL>/api` |
| **API Health Check** | `<Add deployed Render URL>/api/health/` |
| **Detailed API Docs** | [`backend/API_DOCUMENTATION.md`](./backend/API_DOCUMENTATION.md) |
| **UI/UX Design Notes** | [`DESIGN.md`](./DESIGN.md) |
| **AI Usage Log** | [`AI_USAGE.md`](./AI_USAGE.md) |

---

## Problem Statement

Small-to-mid-sized automated pallet bays often rely on fragmented spreadsheets or disconnected terminal tools to track slot availability, pallet barcodes, shuttle battery health, and historical capacity utilization. Without strict slot locking and role boundaries:
- Operators risk double-assigning pallets into occupied bays or leaving pallets stranded in a transfer handoff point (`A1`).
- Auditors lack accurate, tamper-resistant historical occupancy metrics isolated from active operational mutations.
- Administrators lack centralized account provisioning and role enforcement across operations, audit, and system administration teams.

**AtlasWMS** solves these issues by unifying real-time 5×5 spatial visibility, transactional load/unload validation, dynamic 24-bay occupancy math, and JWT-protected RBAC into a single web application.

---

## Features

- **JWT Authentication & Session Lifecycle**: Backend login (`POST /api/auth/login/`), automatic token refresh (`POST /api/auth/token/refresh/`), active user lookup (`GET /api/auth/me/`), and logout (`POST /api/auth/logout/`), storing short-lived access tokens strictly in memory on the client.
- **5×5 Interactive Warehouse Map (`A1–E5`)**: Visualizes all 25 grid coordinates with distinct treatment for the `A1` Transfer Point and the 24 storage bays (`FREE` vs. `OCCUPIED`).
- **Transactional Pallet Loading (`POST /api/pallets/load/`)**: Uses `transaction.atomic()` and `select_for_update()` row locking to enforce unique pallet numbers, unique barcodes, positive integer quantities, free destination bays, and `A1` exclusion.
- **Transactional Pallet Unloading (`POST /api/pallets/unload/`)**: Unloads a pallet by storage location label, removes it from active warehouse stock, and frees the storage bay atomically.
- **Active Pallet Search & Inspection (`GET /api/pallets/`, `GET /api/pallets/<identifier>/`)**: Supports partial matching by `pallet_number`, `barcode`, `item_name`, `storage_location`, and `status`.
- **Shuttle Fleet Monitoring (`GET /api/shuttles/`)**: Read-only monitoring of shuttle IDs, aisle assignments, current positions, operational statuses, and battery percentages.
- **Auditor Dashboard & 7-Day History (`GET /api/dashboard/stats/`, `GET /api/dashboard/occupancy-history/`)**: Dynamically calculates occupancy across the 24 storage locations (always excluding `A1`) and maintains `OccupancySnapshot` records for the trailing 7 calendar days including today.
- **Admin User Management (`GET/POST /api/users/`, `PATCH /api/users/<id>/`, `PATCH /api/users/<id>/status/`)**: Full user lifecycle CRUD with Django PBKDF2 password hashing, zero password field exposure, self-deactivation protection, and self-role-demotion protection.

---

## Warehouse Layout

The warehouse operates on a fixed **5×5 coordinate grid** (`A1`–`E5`):

```text
      Col 1          Col 2        Col 3        Col 4        Col 5
   +--------------+------------+------------+------------+------------+
 A | A1 [XFER]    | A2 [BAY]   | A3 [BAY]   | A4 [BAY]   | A5 [BAY]   |
   +--------------+------------+------------+------------+------------+
 B | B1 [BAY]     | B2 [BAY]   | B3 [BAY]   | B4 [BAY]   | B5 [BAY]   |
   +--------------+------------+------------+------------+------------+
 C | C1 [BAY]     | C2 [BAY]   | C3 [BAY]   | C4 [BAY]   | C5 [BAY]   |
   +--------------+------------+------------+------------+------------+
 D | D1 [BAY]     | D2 [BAY]   | D3 [BAY]   | D4 [BAY]   | D5 [BAY]   |
   +--------------+------------+------------+------------+------------+
 E | E1 [BAY]     | E2 [BAY]   | E3 [BAY]   | E4 [BAY]   | E5 [BAY]   |
   +--------------+------------+------------+------------+------------+
```

- **`A1` (`TRANSFER_POINT`)**: Entry/exit handoff buffer only. Never holds permanent pallet stock and is strictly excluded from the 24-bay occupancy denominator.
- **`A2–A5`, `B1–E5` (`STORAGE`, 24 bays)**: Each bay can store **at most one active pallet** (`FREE` or `OCCUPIED`).

---

## User Roles

| Role | Warehouse Map (View) | Load / Unload Pallets | Pallets Search & Details | Shuttle Status | Auditor Dashboard & 7-Day History | Admin User Management | Settings |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Admin** | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| **Auditor** | Yes | No (`403`) | Yes | Yes | Yes | No (`403`) | Yes |
| **Technician** | Yes | Yes | Yes | Yes | No (`403`) | No (`403`) | Yes |

All role permissions are enforced server-side in `backend/warehouse/permissions.py` as well as in frontend route/action guards in `src/auth/permissions.ts`.

---

## Technology Stack

### Frontend
- **React 19** + **TypeScript**
- **Vite 8**
- **Tailwind CSS v4** (`@tailwindcss/vite`)
- **Lucide React** icons

### Backend
- **Python 3.11+** & **Django 5.1+**
- **Django REST Framework (DRF)**
- **djangorestframework-simplejwt** (JWT access + refresh tokens)
- **django-cors-headers**
- **python-dotenv**
- **SQLite** (local development) / **PostgreSQL** (`dj-database-url` + `psycopg[binary]` for production)
- **WhiteNoise** & **Gunicorn** (production static serving & WSGI)

---

## Architecture

```text
+-----------------------------------+        HTTPS / JSON + Bearer JWT       +----------------------------------------+
|       React 19 + TS Frontend      |  ----------------------------------->  |     Django 5 + DRF Backend API         |
|  - Pages & Modals (src/pages)     |                                        |  - SimpleJWT Auth & RBAC Permissions   |
|  - AuthContext & WarehouseContext |  <-----------------------------------  |  - Serializers & Atomic ORM Services   |
|  - Central Client (src/api/)      |         Structured JSON DTOs           |  - Warehouse, Pallet, Shuttle, Audit   |
+-----------------------------------+                                        +----------------------------------------+
           |                                                                                     |
   Vercel Static Hosting                                                              SQLite (Dev) / PostgreSQL (Prod)
```

### Project Directory Structure

```text
├── .env.example                 # Frontend environment variable template (VITE_API_BASE_URL)
├── .gitignore                   # Root ignore rules (env, secrets, DBs, build, Playwright)
├── package.json                 # Frontend scripts & dependencies
├── vercel.json                  # Vercel SPA build & rewrite rules
├── render.yaml                  # Render Blueprint (PostgreSQL + Django backend)
├── DESIGN.md                    # Design system & layout reference
├── AI_USAGE.md                  # AI assistance transparency log
├── src/
│   ├── api/                     # Centralized HTTP client, DTO mappers, and domain services
│   ├── auth/                    # Frontend RBAC matrix and route guards
│   ├── components/              # Modular UI, layout, modals, 5x5 grid, and SVG charts
│   ├── context/                 # AuthContext (JWT session) & WarehouseContext (live grid state)
│   ├── hooks/                   # Permission hooks
│   ├── pages/                   # Login, Dashboard, WarehouseMap, Pallets, Shuttles, Users, Settings
│   └── types/                   # TypeScript interfaces & API contracts
└── backend/
    ├── .env.example             # Backend environment variable template
    ├── .gitignore               # Python/Django ignore rules
    ├── API_DOCUMENTATION.md     # Detailed REST API endpoint reference
    ├── Procfile                 # Gunicorn process configuration
    ├── build.sh                 # Production build, migrate & idempotent seed script
    ├── manage.py
    ├── requirements.txt         # Python package requirements
    ├── warehouse_backend/       # Split settings (base, development, production), URLs, WSGI/ASGI
    └── warehouse/               # Models, serializers, permissions, views, management commands, tests
```

---

## Screenshots

> **Note**: Capture live screenshots after starting the local or deployed app and save them under `docs/screenshots/` before updating the links below.

| View | Planned File Path | Notes |
| :--- | :--- | :--- |
| **Login Page** | `docs/screenshots/01-login.png` | Sign-in form & workspace branding |
| **5×5 Warehouse Map** | `docs/screenshots/02-warehouse-map.png` | `A1` Transfer Point + 24 `FREE`/`OCCUPIED` bays |
| **Pallet Loading Modal** | `docs/screenshots/03-pallet-loading.png` | Destination bay selection & validation |
| **Pallet Unloading Modal** | `docs/screenshots/04-pallet-unloading.png` | Bay inspection & unload confirmation |
| **Auditor Dashboard** | `docs/screenshots/05-auditor-dashboard.png` | 24-bay occupancy KPIs & 7-day trend chart |
| **User Management** | `docs/screenshots/06-user-management.png` | Admin user list, create/edit, active toggle |
| **Shuttle Status** | `docs/screenshots/07-shuttle-status.png` | Fleet telemetry cards (ID, status, battery %) |
| **Responsive Mobile View** | `docs/screenshots/08-mobile-view.png` | Mobile drawer navigation & responsive grid |

---

## Backend Setup (Django + DRF)

From the repository root, enter `backend/`, create a virtual environment, and install dependencies:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate        # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

Create `backend/.env` from the template:

```bash
cp .env.example .env
```

Generate database migrations, apply them, and seed the demo accounts, 25 warehouse locations, 5 shuttles, and 7-day occupancy history baseline:

```bash
python manage.py makemigrations
python manage.py migrate
python manage.py create_demo_users
python manage.py init_shuttles
python manage.py init_warehouse --with-sample-pallets
```

> Omit `--with-sample-pallets` if you prefer starting with all 24 storage bays free.

Start the Django development server on port `8000`:

```bash
python manage.py runserver 8000
```

---

## Frontend Setup (React + Vite)

In a second terminal from the repository root:

```bash
npm install
cp .env.example .env
```

Verify `.env` contains:

```env
VITE_API_BASE_URL="http://127.0.0.1:8000/api"
```

Start the frontend development server on port `3000`:

```bash
npm run dev
```

Open `http://127.0.0.1:3000` (or `http://localhost:3000`) in your browser.

---

## API Endpoints

Base URL: `http://127.0.0.1:8000/api` (full request/response examples are documented in [`backend/API_DOCUMENTATION.md`](./backend/API_DOCUMENTATION.md)).

| Category | Method & Endpoint | Allowed Roles |
| :--- | :--- | :--- |
| **Health** | `GET /api/health/` | Public |
| **Auth** | `POST /api/auth/login/` | Public |
| **Auth** | `POST /api/auth/token/refresh/` | Public (valid refresh token) |
| **Auth** | `POST /api/auth/logout/` | Authenticated |
| **Auth** | `GET /api/auth/me/` | Admin, Auditor, Technician |
| **Locations** | `GET /api/warehouse/locations/` | Admin, Auditor, Technician |
| **Locations** | `GET /api/warehouse/locations/<label>/` | Admin, Auditor, Technician |
| **Pallets** | `GET /api/pallets/` | Admin, Auditor, Technician |
| **Pallets** | `GET /api/pallets/<identifier>/` | Admin, Auditor, Technician |
| **Pallets** | `POST /api/pallets/load/` | Admin, Technician |
| **Pallets** | `POST /api/pallets/unload/` | Admin, Technician |
| **Shuttles** | `GET /api/shuttles/` | Admin, Auditor, Technician |
| **Shuttles** | `GET /api/shuttles/<shuttle_id>/` | Admin, Auditor, Technician |
| **Dashboard** | `GET /api/dashboard/stats/` | Admin, Auditor |
| **Dashboard** | `GET /api/dashboard/occupancy-history/` | Admin, Auditor |
| **Users** | `GET`, `POST /api/users/` | Admin |
| **Users** | `GET`, `PUT`, `PATCH /api/users/<id>/` | Admin |
| **Users** | `PATCH /api/users/<id>/status/` | Admin |

---

## Demo Credentials

Seeded by `python manage.py create_demo_users` (all passwords hashed via Django PBKDF2):

| Role | Username | Password | Access Scope |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin` | `admin123` | All pages, load/unload, Auditor Dashboard, User Management |
| **Auditor** | `auditor` | `auditor123` | Auditor Dashboard, read-only Map, Pallets, Shuttle Status |
| **Technician** | `technician` | `technician123` | Warehouse Map (load/unload), Pallets, Shuttle Status |

> **Security Note**: Disable `SEED_DEMO_USERS` or rotate passwords immediately after initial evaluation in any public or production deployment.

---

## Testing

### Backend Unit & Integration Tests (Django)

From `backend/` (with your virtual environment activated):

```bash
python manage.py test warehouse
```

The Django test suite in `backend/warehouse/tests.py` verifies:
- JWT authentication, PBKDF2 password hashing, profile lookup, and token refresh
- Role-based access control (`401` unauthenticated, `403` forbidden roles)
- 25-location grid initialization & `A1` transfer-point storage rejection
- Pallet loading validation (unique pallet number, unique barcode, positive integer quantity, free storage bay)
- Pallet unloading & removal from active warehouse stock
- Partial pallet search & storage location filtering
- Read-only shuttle status endpoints
- Auditor Dashboard 24-bay occupancy math (excluding `A1`) & 7-day history snapshots
- Admin User Management CRUD, self-deactivation prevention, and self-role-demotion prevention
- Production health check endpoint (`GET /api/health/`)

### Frontend Type Check & Production Build

From the repository root:

```bash
npm run lint
npm run build
```

### End-to-End Playwright Tests

No Playwright test suite (`*.spec.ts` / `playwright.config.*`) is currently included in this repository, so browser E2E tests have not been executed.

---

## Deployment (Render + PostgreSQL + Vercel)

### Deployment Artifacts
- `render.yaml` — Render Blueprint provisioning the PostgreSQL database (`atlaswms-db`) and Django service (`atlaswms-backend`).
- `backend/build.sh` — Installs Python dependencies, runs `collectstatic`, applies migrations, and runs idempotent initialization (`init_shuttles`, `init_warehouse`, and optional demo seeding via env flags).
- `backend/Procfile` — Gunicorn start command.
- `backend/warehouse_backend/settings/` — Split `base.py`, `development.py` (SQLite), and `production.py` (PostgreSQL via `DATABASE_URL`, HTTPS/HSTS, WhiteNoise, strict CORS/CSRF).
- `vercel.json` — Vite build (`dist/`) and SPA route rewrites.

### 1. Backend + PostgreSQL on Render
1. Connect your GitHub repository in [Render](https://render.com) via **New -> Blueprint** (using `render.yaml`) or manually with **Root Directory** = `backend`, **Build Command** = `./build.sh`, and **Start Command** = `gunicorn warehouse_backend.wsgi:application --bind 0.0.0.0:$PORT --workers 2 --threads 4 --timeout 60`.
2. Configure environment variables:
   - `DJANGO_ENV=production`
   - `DJANGO_DEBUG=False`
   - `DJANGO_SECRET_KEY=<50+ char random secret>`
   - `DATABASE_URL=<Render PostgreSQL connection string>`
   - `DJANGO_DB_SSL_REQUIRE=True`
   - `DJANGO_ALLOWED_HOSTS=<your-backend-service>.onrender.com`
   - `DJANGO_CORS_ALLOWED_ORIGINS=https://<your-vercel-app>.vercel.app`
   - `DJANGO_CSRF_TRUSTED_ORIGINS=https://<your-vercel-app>.vercel.app,https://<your-backend-service>.onrender.com`
   - `SEED_DEMO_USERS=true` *(initial setup only)* and `SEED_SAMPLE_PALLETS=true` *(optional)*
3. Verify `https://<your-backend-service>.onrender.com/api/health/` returns `{"status": "ok", "database": "connected"}`.

### 2. Frontend on Vercel
1. Import the GitHub repository in [Vercel](https://vercel.com) with **Root Directory** = `./`, **Framework Preset** = `Vite`, **Build Command** = `npm run build`, and **Output Directory** = `dist`.
2. Set `VITE_API_BASE_URL=https://<your-backend-service>.onrender.com/api`.
3. Deploy and ensure the final Vercel origin is listed in Render's `DJANGO_CORS_ALLOWED_ORIGINS` and `DJANGO_CSRF_TRUSTED_ORIGINS`.

---

## Project Limitations

- **Single Active Stock State on Unload**: Unloading removes the pallet record from active stock; historical pallet movement audit trails (who loaded/unloaded each pallet over time) are not stored separately.
- **Read-Only Shuttle Telemetry**: Shuttle statuses and battery levels reflect database state and cannot be remotely commanded from the UI (`create/update/hardware control` endpoints are intentionally omitted).
- **Session-Scoped Client Preferences**: Theme/compact view preferences in `SettingsPage` persist in client state/browser session rather than a backend user-preferences model.
- **Free-Tier Hosting Cold Starts**: Render free web instances sleep after ~15 minutes of inactivity (~30–60s first wake-up) and lack interactive shell access (seed commands are therefore automated inside `backend/build.sh`).
- **No Automated Browser E2E Suite Yet**: Backend unit/integration tests and TypeScript/Vite build checks exist, while Playwright browser E2E specs remain to be added.

---

## Future Improvements

- Add an immutable `PalletMovementLog` audit table recording load/unload timestamps, operator IDs, and source/destination bays.
- Add an automated **Playwright E2E test suite** covering RBAC redirects, load/unload modals, search filters, and admin user management across desktop and mobile viewports.
- Support real-time grid and shuttle updates via **Django Channels / WebSockets** or SSE instead of manual/on-navigation refresh.
- Persist user notification and display preferences in a backend `UserPreference` endpoint.
- Add CSV/PDF export for Auditor 7-day occupancy reports and active inventory snapshots.
