# AtlasWMS — System Architecture & Design

## 1. Architecture Overview

AtlasWMS uses a decoupled client-server architecture separating presentation and workflow state from persistence and security enforcement:

- **Frontend (`src/`)**: Single-page application built with React 19, TypeScript, Vite, and Tailwind CSS v4. Communicates exclusively over JSON HTTP calls via a centralized `fetch` transport layer configured with `VITE_API_BASE_URL`.
- **Backend (`backend/`)**: Django 5 + Django REST Framework (DRF) REST API backed by SQLite, enforcing JWT authentication (`djangorestframework-simplejwt`), database constraints, atomic pallet operations, and server-side RBAC.

```text
+-----------------------------------+          HTTPS / JSON + JWT Bearer          +---------------------------------------+
| React + TypeScript SPA (Port 3000)| ------------------------------------------> | Django REST Framework API (Port 8000) |
| - AuthContext (in-memory access)  | <------------------------------------------ | - SimpleJWT Auth & Role Permissions   |
| - WarehouseContext (live grid)    |                                             | - Atomic Load/Unload Transactions     |
| - RoleProtectedRoute & UI Guards  |                                             | - SQLite ORM (25 bays, pallets, etc.) |
+-----------------------------------+                                             +---------------------------------------+
```

---

## 2. Frontend Architecture

### Centralized API Layer (`src/api/`)
- `src/api/config.ts`: Reads `VITE_API_BASE_URL` (falling back to `http://127.0.0.1:8000/api`) and defines all endpoint paths in one registry. No component hardcodes backend URLs.
- `src/api/client.ts`: Wraps `fetch` with request timeouts (`AbortController`), structured DRF error parsing (`ApiClientError` preserving both global messages and `fieldErrors`), single-flight JWT refresh (`POST /api/auth/token/refresh/`), and an auth-expiration event emitter.
- `src/api/mappers.ts`: Converts backend snake_case DTOs into strict TypeScript frontend domain models.
- `src/api/services/`: Six modular domain services (`authService`, `warehouseService`, `palletService`, `shuttleService`, `dashboardService`, `userService`).

### State Management & Routing
- `AuthContext.tsx`: Manages authenticated user state (`user`, `isCheckingSession`, `login`, `logout`). On startup, if a refresh token exists in `sessionStorage`, `client.ts` proactively obtains an in-memory access token and calls `GET /api/auth/me/` so sessions survive browser reloads without persisting the short-lived access token in Web Storage.
- `WarehouseContext.tsx`: Loads the 25-location grid (`GET /api/warehouse/locations/`) once upon authentication, derives active pallets, free bays, and 24-bay occupancy stats, and updates grid state immediately upon `loadPallet` / `unloadPallet` responses without full page reloads.
- `RoleProtectedRoute.tsx` & `src/auth/permissions.ts`: Mirrors backend permissions for sidebar visibility, button availability, and direct URL navigation (`/dashboard`, `/warehouse-map`, `/pallets`, `/shuttle-status`, `/users`, `/settings`).

---

## 3. Backend Architecture

### Project & App Layout (`backend/`)
- `warehouse_backend/settings.py`: Environment-driven configuration (`DJANGO_SECRET_KEY`, `DJANGO_DEBUG`, `DJANGO_ALLOWED_HOSTS`, `DJANGO_CORS_ALLOWED_ORIGINS`, `DJANGO_CSRF_TRUSTED_ORIGINS`, `SQLITE_DB_NAME`, JWT lifetimes, and HTTPS production settings when `DEBUG=False`).
- `warehouse/models.py`: Domain schema and model-level `clean()` invariants.
- `warehouse/permissions.py`: Custom DRF permission classes (`IsAdminRole`, `IsAuditorOrAdmin`, `IsTechnicianOrAdmin`, `IsWarehouseStaff`).
- `warehouse/serializers.py`: Input validation, atomic DB write serializers, and password-safe user serializers.
- `warehouse/views.py` & `warehouse/urls.py`: REST API views mapped under `/api/`.
- `warehouse/management/commands/`: Idempotent seed commands `create_demo_users` and `init_warehouse`.

---

## 4. Database Design

All data is persisted in SQLite (`db.sqlite3` by default) via Django ORM models:

1. **`auth_user` + `warehouse_userprofile` (`UserProfile`)**
   - Extends Django's built-in `User` (`OneToOneField`) without replacing `AUTH_USER_MODEL`, keeping Django's PBKDF2 password hashing and `is_active` enforcement intact.
   - `UserProfile` stores `full_name` and `role` (`Admin`, `Auditor`, `Technician`). A `post_save` signal ensures every user receives a profile.
2. **`warehouse_warehouselocation` (`WarehouseLocation`)**
   - Stores the 5×5 grid (`column` in `A..E`, `row` in `1..5`, unique `label` `A1..E5`, unique `(row, column)` constraint).
   - `location_type` is `TRANSFER` strictly for `A1` and `STORAGE` for the remaining 24 bays. Model validation forbids marking `A1` as occupied.
3. **`warehouse_pallet` (`Pallet`)**
   - Fields: `pallet_number` (unique), `barcode` (unique), `item_name`, `quantity` (`PositiveIntegerField`, `> 0`), `status` (`stored`, `staged`, `hold`), and `location` (`OneToOneField` to `WarehouseLocation`, enforcing at most one active pallet per storage bay).
   - Model `clean()` prevents assigning any pallet to `A1`.
4. **`warehouse_shuttle` (`Shuttle`)**
   - Fields: `shuttle_id` (unique), `name`, `aisle_assignment`, `current_location`, `status` (`active`, `idle`, `charging`, `maintenance`), `battery_percentage` (`0..100`), `cycles_today`, `last_diagnostic`.
5. **`warehouse_occupancysnapshot` (`OccupancySnapshot`)**
   - Fields: `date` (unique), `total_storage_locations` (`24`), `occupied_locations`, `free_locations`, `occupancy_percentage`.
   - Enforces `occupied_locations + free_locations == 24`.

---

## 5. Role-Based Access Control (RBAC)

Authorization is enforced on **every backend API view** (defaulting to `[IsAuthenticated]`) and mirrored in the frontend UX:

| Feature / Endpoint Group | Admin | Auditor | Technician | Unauthenticated |
| :--- | :---: | :---: | :---: | :---: |
| Auth (`/api/auth/login/`, `/token/refresh/`) | Allowed | Allowed | Allowed | Allowed |
| Profile & Logout (`/api/auth/me/`, `/logout/`) | Allowed | Allowed | Allowed | `401` |
| Warehouse Map (`GET /api/warehouse/locations/`) | Allowed | Allowed | Allowed | `401` |
| Pallet Search & Details (`GET /api/pallets/`) | Allowed | Allowed | Allowed | `401` |
| Load / Unload Pallet (`POST /api/pallets/load|unload/`) | Allowed | `403` | Allowed | `401` |
| Shuttle Status (`GET /api/shuttles/`) | Allowed | Allowed | Allowed | `401` |
| Auditor Dashboard (`GET /api/dashboard/*`) | Allowed | Allowed | `403` | `401` |
| Admin User Management (`/api/users/*`) | Allowed | `403` | `403` | `401` |

---

## 6. Warehouse Data Flow & Workflows

### Pallet Loading Workflow (`POST /api/pallets/load/`)
1. Authenticated `Admin` or `Technician` submits `pallet_number`, `barcode`, `item_name`, `quantity`, and `storage_location` via `LoadPalletModal`.
2. `LoadPalletSerializer` validates non-empty fields, positive integer `quantity`, and rejects `A1` immediately.
3. Inside `transaction.atomic()`, Django acquires a row lock (`select_for_update`) on the target `WarehouseLocation`, confirms it exists, is `STORAGE`, and is `FREE`, and checks case-insensitive uniqueness for `pallet_number` and `barcode`.
4. Creates the `Pallet` record, sets `location.is_occupied = True`, and returns the serialized `pallet` + `location`.
5. `WarehouseContext` updates the matching bay in state, immediately updating the 5×5 map (green -> red), KPI cards, and free-bay selector.

### Pallet Unloading Workflow (`POST /api/pallets/unload/`)
1. Authenticated `Admin` or `Technician` selects an occupied bay and confirms unload in `UnloadPalletModal`.
2. `UnloadPalletSerializer` rejects `A1` and locks the target `WarehouseLocation` inside `transaction.atomic()`.
3. Confirms an active `Pallet` occupies that location (returning `400` if already free).
4. Captures the unloaded pallet summary, deletes the active `Pallet` row from active stock, and sets `location.is_occupied = False`.
5. `WarehouseContext` updates the bay back to `FREE` (red -> green) and updates KPI counts live.

---

## 7. Historical Dashboard Approach

- **Live Occupancy (`_compute_live_occupancy_stats`)**: Queries `WarehouseLocation` filtered to `location_type='STORAGE'` and excluding `label='A1'`. Counts bays with an active `pallet` (`occupied_locations`), computes `free_locations = total - occupied`, and calculates `occupancy_percentage = round((occupied / total) * 100, 1)`.
- **7-Day History (`_build_seven_day_history`)**:
  - Past 6 calendar days are persisted in `OccupancySnapshot` (seeded reproducibly by `init_warehouse` and `get_or_create` fallback with fixed daily counts `[9, 11, 10, 14, 15, 12]`), ensuring deterministic historical charts across reloads.
  - Today's entry (`is_today=True`) is dynamically computed from the live database state and synchronized into `OccupancySnapshot` so any pallet load/unload immediately reflects on the Auditor Dashboard.

---

## 8. Technical Decisions & Limitations

- **Access Token in Memory + Refresh Token in `sessionStorage`**: Access tokens remain strictly in JavaScript memory to reduce token exposure in Web Storage, while the refresh token stays in `sessionStorage` so browser reloads restore authenticated sessions cleanly without forcing re-login.
- **Unloaded Pallets Removed from Active Stock**: Unloading deletes the active `Pallet` row so freed bays and historical pallet numbers behave cleanly for active inventory search; if an audit log of historical unloaded movements is needed later, a separate `PalletMovementLog` model can be added.
- **Settings Page Scope**: Profile details come from the authenticated backend user (`GET /api/auth/me/`), while Admin facility threshold preferences in `SettingsPage.tsx` remain client-session state because no backend facility-settings endpoint was specified.
- **SQLite Concurrency**: SQLite fits local development and evaluation cleanly; production multi-worker cloud deployments should use persistent volume storage or PostgreSQL.
