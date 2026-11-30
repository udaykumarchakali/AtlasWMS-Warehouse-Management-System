# Warehouse Management System — Django REST API Documentation

Base URL (local development): `http://127.0.0.1:8000/api`

All protected endpoints require a JWT Bearer token in the `Authorization` header:

```http
Authorization: Bearer <access_token>
```

---

## 0. Health Check

### Service & Database Status
- **Endpoint**: `GET /api/health/`
- **Access**: Public
- **Response (`200 OK`)**: `{ "status": "ok", "database": "connected" }`

---

## 1. Authentication

### Login
- **Endpoint**: `POST /api/auth/login/`
- **Access**: Public
- **Body**:
```json
{
  "username": "admin",
  "password": "<password>"
}
```
- **Response (`200 OK`)**: Returns `access`, `refresh`, and `user` (`id`, `username`, `full_name`, `role`, `is_active`, `permissions`).

### Refresh Token
- **Endpoint**: `POST /api/auth/token/refresh/`
- **Access**: Public (valid refresh token required)
- **Body**: `{ "refresh": "<refresh_token>" }`

### Logout
- **Endpoint**: `POST /api/auth/logout/`
- **Access**: Authenticated users (`200 OK`)

### Current User Profile
- **Endpoint**: `GET /api/auth/me/`
- **Access**: `Admin`, `Auditor`, `Technician`

---

## 2. Warehouse Locations (Read-Only)

- **List All 25 Locations**: `GET /api/warehouse/locations/` (`Admin`, `Auditor`, `Technician`)
  - Returns `A1` (`location_type: "TRANSFER"`, `occupancy_status: "TRANSFER"`) and 24 storage bays (`A2`–`E5`).
- **Location Details**: `GET /api/warehouse/locations/<label>/` (`Admin`, `Auditor`, `Technician`)

---

## 3. Pallet Operations & Search

- **Search Active Pallets**: `GET /api/pallets/` (`Admin`, `Auditor`, `Technician`)
  - Query params: `?search=`, `?pallet_number=`, `?barcode=`, `?item_name=`, `?storage_location=`, `?status=`
- **Pallet Details**: `GET /api/pallets/<identifier>/` (`Admin`, `Auditor`, `Technician`)
  - `<identifier>` supports numeric `id`, `pallet_number`, or `barcode`.
- **Load Pallet**: `POST /api/pallets/load/` (`Admin`, `Technician`; `Auditor` -> `403`)
  - Body: `{ "pallet_number": "PLT-2026-201", "barcode": "8901425002011", "item_name": "Stepper Motors", "quantity": 24, "storage_location": "C3" }`
  - Rejects `A1` and occupied locations.
- **Unload Pallet**: `POST /api/pallets/unload/` (`Admin`, `Technician`; `Auditor` -> `403`)
  - Body: `{ "storage_location": "C3" }`

---

## 4. Shuttle Status (Read-Only)

- **List Shuttles**: `GET /api/shuttles/` (`Admin`, `Auditor`, `Technician`)
- **Shuttle Detail**: `GET /api/shuttles/<shuttle_id>/` (`Admin`, `Auditor`, `Technician`)

---

## 5. Auditor Dashboard (Admin & Auditor Only)

- **Dashboard Statistics & 7-Day History**: `GET /api/dashboard/stats/` (`Admin`, `Auditor`; `Technician` -> `403`)
  - Dynamically calculates `total_storage_locations` (24, excluding `A1`), `occupied_locations`, `free_locations`, `occupancy_percentage`, `active_pallet_count`, `active_shuttle_count`, `total_shuttle_count`, and `occupancy_history` (7 calendar days including live today).
- **7-Day Occupancy History**: `GET /api/dashboard/occupancy-history/` (`Admin`, `Auditor`; `Technician` -> `403`)

---

## 6. Admin User Management (Admin Only)

All `/api/users/` endpoints enforce `[IsAuthenticated, IsAdminRole]`.
- Unauthenticated requests -> `401 Unauthorized`
- `Auditor` or `Technician` requests -> `403 Forbidden`
- Passwords are stored using Django's password hashing (`PBKDF2`) and are **never** returned in responses.

### List Users
- **Endpoint**: `GET /api/users/`
- **Optional Query Params**: `?role=Admin|Auditor|Technician`, `?status=active|inactive`, `?search=<text>`
- **Response (`200 OK`)**:
```json
{
  "count": 3,
  "results": [
    {
      "id": 1,
      "user_id": "USR-001",
      "username": "admin",
      "full_name": "System Administrator",
      "role": "Admin",
      "is_active": true,
      "status": "active",
      "created_at": "2026-11-29T08:00:00Z",
      "updated_at": "2026-11-29T08:00:00+00:00"
    }
  ]
}
```

### Create User
- **Endpoint**: `POST /api/users/`
- **Body**:
```json
{
  "username": "operator_01",
  "full_name": "Alex Rivera",
  "password": "OperatorPass99",
  "role": "Technician"
}
```
- **Validation**:
  - `username`: minimum 3 characters, `[A-Za-z0-9_.-]+`, unique (case-insensitive).
  - `full_name`: required, non-blank.
  - `password`: required, minimum 6 characters, write-only, hashed via Django `User.objects.create_user`.
  - `role`: must be `Admin`, `Auditor`, or `Technician`.
- **Response (`201 Created`)**:
```json
{
  "message": "User 'operator_01' created successfully.",
  "user": {
    "id": 4,
    "user_id": "USR-004",
    "username": "operator_01",
    "full_name": "Alex Rivera",
    "role": "Technician",
    "is_active": true,
    "status": "active",
    "created_at": "2026-11-29T08:55:00Z",
    "updated_at": "2026-11-29T08:55:00+00:00"
  }
}
```

### Retrieve or Update User
- **Endpoints**:
  - `GET /api/users/<id>/` — Retrieve user details.
  - `PUT /api/users/<id>/` — Full update (`username`, `full_name`, `role`, optional `password`, optional `is_active`/`status`).
  - `PATCH /api/users/<id>/` — Partial update of any subset of fields.
- **Example `PUT /api/users/4/` Body**:
```json
{
  "username": "operator_01",
  "full_name": "Alex Rivera",
  "role": "Auditor"
}
```
- **Response (`200 OK`)**:
```json
{
  "message": "User 'operator_01' updated successfully.",
  "user": {
    "id": 4,
    "user_id": "USR-004",
    "username": "operator_01",
    "full_name": "Alex Rivera",
    "role": "Auditor",
    "is_active": true,
    "status": "active",
    "created_at": "2026-11-29T08:55:00Z",
    "updated_at": "2026-11-29T08:56:00+00:00"
  }
}
```

### Activate / Deactivate User
- **Endpoint**: `PATCH /api/users/<id>/status/`
- **Body** (accepts either `is_active` boolean or `status` string):
```json
{
  "is_active": false
}
```
or
```json
{
  "status": "active"
}
```
- **Self-Deactivation Guard**: If an Admin attempts to deactivate their own user ID (`id == current_user.id`), the API rejects the request with `400 Bad Request`:
```json
{
  "detail": [
    "You cannot deactivate your own admin account."
  ]
}
```
- **Response (`200 OK`)**:
```json
{
  "message": "User 'operator_01' has been deactivated.",
  "user": {
    "id": 4,
    "user_id": "USR-004",
    "username": "operator_01",
    "full_name": "Alex Rivera",
    "role": "Auditor",
    "is_active": false,
    "status": "inactive",
    "created_at": "2026-11-29T08:55:00Z",
    "updated_at": "2026-11-29T08:57:00+00:00"
  }
}
```

---

## 6. Postman Testing Guide (Admin User Management)

1. Start the Django server locally:
   ```bash
   cd backend
   python manage.py migrate
   python manage.py create_demo_users
   python manage.py runserver 8000
   ```
2. **Authenticate as Admin**: `POST http://127.0.0.1:8000/api/auth/login/` with Admin credentials and copy `access`.
3. **List Users**: `GET http://127.0.0.1:8000/api/users/` with `Authorization: Bearer <admin_access>`.
4. **Create User**: `POST http://127.0.0.1:8000/api/users/` with `username`, `full_name`, `password`, `role`. Verify `201 Created` and test logging in with the new user at `/api/auth/login/`.
5. **Update User & Role**: `PUT http://127.0.0.1:8000/api/users/<id>/` with updated `full_name` and `role`.
6. **Deactivate / Reactivate User**: `PATCH http://127.0.0.1:8000/api/users/<id>/status/` with `{"is_active": false}` and verify login fails (`401`) for that user; then send `{"is_active": true}` to reactivate.
7. **Self-Deactivation Check**: Send `PATCH http://127.0.0.1:8000/api/users/<admin_id>/status/` with `{"is_active": false}` and verify `400 Bad Request`.
8. **Permission Check**: Log in as `auditor` or `technician` and send `GET /api/users/` — verify `403 Forbidden`.
