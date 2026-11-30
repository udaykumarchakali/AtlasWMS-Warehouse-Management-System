# Frontend API Integration Guide (`AtlasWMS`)

This guide documents the React + TypeScript frontend architecture, TypeScript data contracts, and how to connect the existing mock-backed frontend to a **Django REST Framework (DRF)** backend.

---

## 1. Frontend Structure

```text
├── .env.example                    # Environment variable template (includes VITE_API_BASE_URL)
├── index.html                      # HTML entry point & typography setup
├── package.json                    # Vite, React 19, TypeScript, Tailwind CSS v4, lucide-react
├── FRONTEND_API_GUIDE.md           # This integration guide
└── src/
    ├── main.tsx                    # Root mount (<AuthProvider><WarehouseProvider><App /></WarehouseProvider></AuthProvider>)
    ├── App.tsx                     # URL pathname sync, auth gate, and role-protected routing
    ├── index.css                   # Tailwind CSS v4 setup & base font styles
    ├── api/
    │   ├── index.ts                # Barrel exports for config, client, and domain services
    │   ├── config.ts               # Central API_CONFIG, API_ENDPOINTS, and buildApiUrl helper
    │   ├── client.ts               # Reusable typed apiRequest wrapper, headers, and ApiClientError
    │   └── services/
    │       ├── authService.ts      # Login/logout service boundary (mock-backed until DRF integration)
    │       ├── warehouseService.ts # 5x5 grid & occupancy service boundary
    │       ├── palletService.ts    # Pallet search, inspection, load, and unload service boundary
    │       ├── shuttleService.ts   # Shuttle fleet read-only monitoring service boundary
    │       ├── dashboardService.ts # Auditor occupancy stats & 7-day history service boundary
    │       └── userService.ts      # Admin user management CRUD/status service boundary
    ├── auth/
    │   └── permissions.ts          # RBAC matrix (Admin, Auditor, Technician) & route guards
    ├── context/
    │   ├── AuthContext.tsx         # Session authentication state (sessionStorage + authService)
    │   └── WarehouseContext.tsx    # Live in-memory 5x5 warehouse map, pallets, load/unload state
    ├── data/
    │   ├── mockAuthData.ts         # Temporary demo accounts (admin, auditor, technician)
    │   ├── mockWmsData.ts          # Navigation config, mock shuttles, default facility settings
    │   ├── occupancyHistoryData.ts # 7-day occupancy history generator (Today bound to live stats)
    │   ├── palletData.ts           # Canonical initial 13 mock pallets across storage bays A2-E5
    │   ├── userManagementData.ts   # Initial mock managed user records for Admin User Management
    │   └── warehouseMapData.ts     # 5x5 grid builder (A1 transfer point + 24 storage bays)
    ├── hooks/
    │   └── usePermissions.ts       # Role permission helpers & authorized sidebar items
    ├── pages/                      # Top-level route views
    ├── components/                 # Modular UI, layout, auth, map, pallet, shuttle, chart, user modals
    ├── styles/
    │   └── theme.ts                # Semantic status presentation tokens
    └── types/
        ├── api.ts                  # Canonical API contracts (User, Pallet, WarehouseLocation, Shuttle, DashboardStatistics)
        ├── auth.ts                 # UserRole, Permission, AuthUser, LoginCredentials
        ├── userManagement.ts       # ManagedUser, UserAccountStatus, CreateUserInput, UpdateUserInput
        └── wms.ts                  # WarehouseGridLocation, WarehouseOccupancyStats, Load/Unload types
```

---

## 2. Main Pages, Components, and Role Access

### Pages (`src/pages/`)

| Route | Page Component | Allowed Roles | Purpose |
| :--- | :--- | :--- | :--- |
| `/login` | `LoginPage.tsx` | Public (unauthenticated) | Username/password login, validation, show/hide password, loading state |
| `/dashboard` | `DashboardPage.tsx` | `Admin`, `Auditor` | Auditor Dashboard: 4 occupancy KPIs, 7-day grouped bar chart, stock & shuttle snapshots |
| `/warehouse-map` | `WarehouseMapPage.tsx` | `Admin`, `Auditor`, `Technician` | 5×5 warehouse grid (`A1` transfer point + 24 bays `A2–E5`), location detail inspection, Load/Unload triggers |
| `/pallets` | `PalletsPage.tsx` | `Admin`, `Auditor`, `Technician` | Search by pallet number/barcode/product, filter by location/status, inspect pallet modal |
| `/shuttle-status` | `ShuttleStatusPage.tsx` | `Admin`, `Auditor`, `Technician` | Read-only shuttle fleet cards/table with status badges and battery progress bars |
| `/users` | `UsersPage.tsx` | `Admin` only | 6-column user directory, Create/Edit user modal, duplicate username check, Activate/Deactivate |
| `/settings` | `SettingsPage.tsx` | `Admin`, `Auditor`, `Technician` | User Profile Information (Username, Full Name, Role) + Admin-only facility configuration |
| `*` (denied) | `AccessDeniedPage.tsx` | Authenticated unauthorized role | Shown automatically by `RoleProtectedRoute` when entering a restricted URL directly |

### Key Component Groups (`src/components/`)

- `layout/`: `DashboardLayout.tsx`, `Sidebar.tsx`, `TopBar.tsx` (displays `username · role` and `Logout`).
- `auth/`: `RoleProtectedRoute.tsx` (prevents unauthorized URL access).
- `warehouse-map/`: `WarehouseGrid.tsx`, `WarehouseLocationCell.tsx`, `WarehouseLegend.tsx`, `LocationDetailPanel.tsx`, `LoadPalletModal.tsx`, `UnloadPalletModal.tsx`.
- `pallets/`: `PalletDetailsContent.tsx`, `PalletDetailModal.tsx`.
- `shuttles/`: `ShuttleCard.tsx`, `BatteryProgressBar.tsx`.
- `dashboard/`: `OccupancyHistoryChart.tsx`.
- `users/`: `UserFormModal.tsx`.
- `ui/`: `PageHeader.tsx`, `StatCard.tsx`, `SectionCard.tsx`, `FilterBar.tsx`, `DataTable.tsx`, `StatusText.tsx`.

---

## 3. Core TypeScript Data Types

All core API-ready types are consolidated in `src/types/api.ts` (re-exporting/extending `src/types/wms.ts`, `src/types/auth.ts`, and `src/types/userManagement.ts`):

- **`User`** (`src/types/api.ts`):
  ```ts
  interface User {
    id: string;
    userId: string;       // e.g. "USR-001"
    username: string;
    fullName: string;
    role: 'Admin' | 'Auditor' | 'Technician';
    status: 'active' | 'inactive';
    createdAt?: string;
  }
  ```
- **`Pallet`** (`src/types/wms.ts`):
  ```ts
  interface Pallet {
    id: string;
    palletNumber: string; // unique
    barcode: string;      // unique
    productName: string;
    quantity: number;     // positive integer
    storageLocation: string; // "B1".."E5" excluding "A1"
    status: 'stored' | 'staged' | 'hold';
    updatedAt: string;
  }
  ```
- **`WarehouseLocation` / `WarehouseGridLocation`** (`src/types/api.ts`, `src/types/wms.ts`):
  ```ts
  interface WarehouseLocation {
    code: string;         // "A1".."E5"
    column: 'A' | 'B' | 'C' | 'D' | 'E';
    row: 1 | 2 | 3 | 4 | 5;
    kind: 'transfer' | 'storage'; // A1 = 'transfer', remaining 24 = 'storage'
    status: 'transfer' | 'free' | 'occupied';
    pallet: Pallet | null;
  }
  ```
- **`Shuttle` / `ShuttleUnit`** (`src/types/api.ts`, `src/types/wms.ts`):
  ```ts
  interface Shuttle {
    id: string;
    name: string;
    aisleAssignment: string;
    currentLocation: string;
    state: 'active' | 'idle' | 'charging' | 'maintenance';
    batteryPercent: number;
    carryingPalletId: string | null;
    cyclesToday: number;
    lastDiagnostic: string;
  }
  ```
- **`DashboardStatistics`** (`src/types/api.ts`):
  ```ts
  interface DashboardStatistics {
    totalStorageLocations: number; // always 24 storage bays (excludes A1)
    occupiedLocations: number;
    freeLocations: number;
    occupancyPercentage: number;
    activePalletCount: number;
    activeShuttleCount: number;
    totalShuttleCount: number;
    occupancyHistory: OccupancyHistoryPoint[];
  }
  ```

---

## 4. Where Django API Calls Will Be Added

Currently, `API_CONFIG.useMockData` in `src/api/config.ts` is `true`, and no real HTTP calls are made. When connecting Django REST Framework:

1. **`src/api/client.ts`**: Implement real `fetch` + `AbortController` timeout, JSON parsing, token refresh on `401`, and DRF validation error mapping inside `apiRequest<TResponse, TBody>()`.
2. **`src/api/services/authService.ts`**: Replace mock lookup with `apiRequest(API_ENDPOINTS.auth.login)` and store returned JWT/session tokens; update `AuthContext.tsx` to hydrate user via `/api/auth/me/`.
3. **`src/api/services/warehouseService.ts` & `src/api/services/palletService.ts`**: Replace in-memory `WarehouseContext.tsx` mutations (`loadPallet`, `unloadPallet`) and initial pallet loading with calls to `/api/warehouse/locations/`, `/api/pallets/`, `/api/pallets/load/`, and `/api/pallets/unload/`, then refetch or update state from server responses.
4. **`src/api/services/shuttleService.ts`**: Replace `getInitialMockShuttles()` in `ShuttleStatusPage.tsx` and `DashboardPage.tsx` with `shuttleService.listShuttles()` inside a `useEffect` (with loading/error UI states).
5. **`src/api/services/dashboardService.ts`**: Replace `buildStatistics()` in `DashboardPage.tsx` with `dashboardService.getDashboardStatistics()` and `dashboardService.getOccupancyHistory()`.
6. **`src/api/services/userService.ts`**: Replace `INITIAL_MANAGED_USERS` state in `UsersPage.tsx` with `userService.listUsers()`, `createUser()`, `updateUser()`, and `toggleUserStatus()`.
7. **`src/pages/SettingsPage.tsx`**: Optionally persist Admin facility settings via `/api/settings/facility/`.

---

## 5. Recommended Django REST Framework (DRF) Endpoints

All endpoints below assume base prefix `/api` (configured via `VITE_API_BASE_URL`) and Bearer JWT or DRF session authentication.

| Feature | Method | Endpoint | Allowed Roles | Request / Query | Response Payload |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Authentication — Login** | `POST` | `/api/auth/login/` | Public | `{ username, password }` | `{ user: AuthUser, accessToken, refreshToken }` |
| **Authentication — Current User** | `GET` | `/api/auth/me/` | Authenticated | `Authorization: Bearer <token>` | `AuthUser` |
| **Authentication — Logout** | `POST` | `/api/auth/logout/` | Authenticated | `{ refreshToken? }` | `{ loggedOut: true }` |
| **Authentication — Token Refresh** | `POST` | `/api/auth/token/refresh/` | Public (refresh token) | `{ refresh }` | `{ access }` |
| **Warehouse Locations — Grid** | `GET` | `/api/warehouse/locations/` | All roles | — | `WarehouseLocation[]` (25 coordinates: `A1` transfer + 24 storage bays) |
| **Warehouse Location — Detail** | `GET` | `/api/warehouse/locations/{code}/` | All roles | Path param `code` (`A1`–`E5`) | `WarehouseLocation` |
| **Pallet Loading** | `POST` | `/api/pallets/load/` | `Admin`, `Technician` | `{ palletNumber, barcode, productName, quantity, storageLocation }` | `201 Created`: `Pallet` (rejects `A1`, occupied bay, duplicate pallet/barcode) |
| **Pallet Unloading** | `POST` | `/api/pallets/unload/` | `Admin`, `Technician` | `{ storageLocation }` | `200 OK`: `{ unloadedPallet: Pallet, locationCode }` (rejects `A1` or free bay) |
| **Pallet Search & List** | `GET` | `/api/pallets/` | All roles | `?search=&storageLocation=&status=` | `Pallet[]` |
| **Pallet Details** | `GET` | `/api/pallets/{id}/` | All roles | Path param `id` | `Pallet` |
| **Shuttle Status** | `GET` | `/api/shuttles/` | All roles | Optional `?state=&search=` | `Shuttle[]` (read-only) |
| **Auditor Dashboard Stats** | `GET` | `/api/dashboard/stats/` | `Admin`, `Auditor` | — | `DashboardStatistics` |
| **Auditor 7-Day History** | `GET` | `/api/dashboard/occupancy-history/` | `Admin`, `Auditor` | — | `OccupancyHistoryPoint[]` |
| **User Management — List** | `GET` | `/api/users/` | `Admin` | Optional `?status=&search=` | `User[]` |
| **User Management — Create** | `POST` | `/api/users/` | `Admin` | `{ username, fullName, password, role }` | `201 Created`: `User` |
| **User Management — Update** | `PATCH` | `/api/users/{id}/` | `Admin` | `{ username?, fullName?, role?, password? }` | `200 OK`: `User` |
| **User Management — Status** | `PATCH` | `/api/users/{id}/status/` | `Admin` | `{ status: 'active' \| 'inactive' }` | `200 OK`: `User` (blocks self-deactivation) |

---

## 6. Connecting the Frontend to Django REST Framework Later

1. **Configure Environment Variables**:
   - Create `.env.local` in the frontend root and set:
     ```env
     VITE_API_BASE_URL="http://localhost:8000/api"
     ```
   - Set `API_CONFIG.useMockData` to `false` (or drive it from an env variable such as `VITE_USE_MOCK_API=false`) once backend endpoints are running.
2. **Configure Django CORS & Auth**:
   - Install `djangorestframework`, `djangorestframework-simplejwt` (or session/token auth), and `django-cors-headers` in Django.
   - Allow the frontend dev origin (`http://localhost:3000`) in `CORS_ALLOWED_ORIGINS`.
3. **Enforce Business Rules & RBAC on the Backend**:
   - Never rely solely on frontend `RoleProtectedRoute` guards: enforce `Admin`, `Auditor`, and `Technician` DRF permission classes (`IsAdminRole`, `IsAuditorOrAdmin`, `IsOperatorOrAdmin`) on every endpoint.
   - Enforce warehouse invariants atomically inside database transactions (`select_for_update()`):
     - Exactly 25 grid coordinates (`A1–E5`), with `A1` permanently locked as `kind='transfer'` (never loadable or unloadable as storage).
     - `storageLocation` must be free before loading, and occupied before unloading.
     - Unique constraints on `palletNumber`, `barcode`, and `username`.
     - Prevent admins from deactivating their own account.
4. **Update `apiRequest` & Contexts**:
   - Uncomment/implement the `fetch` transport in `src/api/client.ts` with `buildRequestHeaders()` and structured `ApiClientError` handling (`400` field errors, `401` logout/refresh, `403` access denied).
   - Switch `AuthContext`, `WarehouseContext`, `DashboardPage`, `ShuttleStatusPage`, and `UsersPage` from synchronous mock initializers to async service calls with loading/error states.
