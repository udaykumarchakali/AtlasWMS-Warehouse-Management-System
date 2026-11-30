# AtlasWMS — Django REST Framework Backend

Django 5 + Django REST Framework (DRF) backend for **AtlasWMS**, providing JWT authentication, strict role-based access control (`Admin`, `Auditor`, `Technician`), a 5×5 warehouse grid (`A1` transfer point + 24 storage bays), atomic pallet loading/unloading, active inventory search, read-only shuttle telemetry, an Auditor 7-day occupancy dashboard, and Admin user management.

---

## Quick Start (Local SQLite)

```bash
python3 -m venv .venv
source .venv/bin/activate        # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
python manage.py makemigrations
python manage.py migrate
python manage.py create_demo_users
python manage.py init_shuttles
python manage.py init_warehouse --with-sample-pallets
python manage.py runserver 8000
```

Base API URL: `http://127.0.0.1:8000/api`

---

## Key Documentation & Files

- **API Reference**: [`API_DOCUMENTATION.md`](./API_DOCUMENTATION.md)
- **Environment Template**: [`.env.example`](./.env.example)
- **Split Settings**:
  - `warehouse_backend/settings/base.py` — Shared DRF, SimpleJWT, and database helper configuration
  - `warehouse_backend/settings/development.py` — Local SQLite + `localhost:3000` CORS
  - `warehouse_backend/settings/production.py` — PostgreSQL (`DATABASE_URL`), WhiteNoise static files, HTTPS/HSTS, strict CORS/CSRF
- **Deployment Scripts**: `build.sh` and `Procfile` (configured for Render / PaaS hosting)

---

## Running Backend Tests

```bash
python manage.py test warehouse
```
