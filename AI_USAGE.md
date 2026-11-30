# AI Usage Disclosure (`AI_USAGE.md`)

## 1. How AI Tools Were Used

AI coding assistance was used iteratively across the development lifecycle of **AtlasWMS** to scaffold, connect, test, and audit both the React + TypeScript frontend and the Django REST Framework backend while keeping the architecture modular and aligned with project requirements.

---

## 2. Areas Assisted by AI

- **Frontend UI & Component Architecture (`src/`)**:
  - Layout shell (`DashboardLayout`, `Sidebar`, `TopBar`), theme tokens (`src/styles/theme.ts`), reusable UI primitives (`StatCard`, `SectionCard`, `DataTable`, `FilterBar`, `StatusText`), and interactive modals (`LoadPalletModal`, `UnloadPalletModal`, `PalletDetailModal`, `UserFormModal`).
  - Role-based route guards (`RoleProtectedRoute`, `src/auth/permissions.ts`) and live `WarehouseContext` state synchronization.
- **Backend API & Data Modeling (`backend/`)**:
  - Django project setup (`warehouse_backend/settings.py`), SQLite + CORS + SimpleJWT configuration.
  - Relational models (`UserProfile`, `WarehouseLocation`, `Pallet`, `Shuttle`, `OccupancySnapshot`), custom DRF role permission classes, serializers with atomic transactions (`select_for_update`), management commands (`create_demo_users`, `init_warehouse`), and Django `APITestCase` coverage.
- **Frontend–Backend Integration**:
  - Centralized `fetch` client (`src/api/client.ts`) with silent single-flight JWT refresh, DRF validation error mapping (`fieldErrors`), DTO mappers (`src/api/mappers.ts`), and integration of all six domain services.
- **Documentation & Final Review**:
  - Generating `README.md`, `DESIGN.md`, `backend/API_DOCUMENTATION.md`, and security/readiness audit checklists.

---

## 3. Prompting & Development Approach

Development followed an incremental, step-by-step milestone approach:
1. Build and stabilize the React + TypeScript UI and RBAC structure first using typed service boundaries (`src/api/services/*`).
2. Build the Django REST Framework backend in discrete steps (project setup, JWT auth & roles, warehouse locations, pallet load/unload, pallet search/details, shuttle status, auditor dashboard, and admin user management).
3. Replace frontend mock data sources with live Django API calls through the existing service layer without altering the UI design.
4. Perform a final audit covering security safeguards, warehouse invariants (`A1` transfer point vs. 24 storage bays), build/lint checks, and submission documentation.

---

## 4. What Was Reviewed, Tested, and Modified

During review and verification, the following manual checks and fixes were applied:
- **Missing Backend Dashboard Endpoints**: Detected that the Auditor Dashboard API (`/api/dashboard/stats/` and `/api/dashboard/occupancy-history/`) was missing from `backend/`, and implemented `OccupancySnapshot`, views, URLs, seed logic, and `AuditorDashboardAPITests`.
- **Cross-Platform Date Formatting Fix**: Replaced Unix-specific `%-d` in `strftime` inside `backend/warehouse/views.py` with `f"{snapshot.date.strftime('%b')} {snapshot.date.day}"` for Windows/macOS/Linux compatibility.
- **Token & Admin Safety Hardening**: Moved JWT access token storage from `sessionStorage` into JS memory (`src/api/client.ts`), added backend field-error mapping in `UserFormModal.tsx`, added a self-role-demotion guard in `AdminUpdateUserSerializer`, and fixed `PalletsPage.tsx` status tab counts when 0 pallets remain in stock.
- **Production & GitHub Readiness**: Added `DEBUG=False` HTTPS/static/CSRF settings in `backend/warehouse_backend/settings.py`, removed dead mock files containing placeholder credentials (`src/data/mockAuthData.ts`, `palletData.ts`, `userManagementData.ts`), and expanded `.gitignore` rules.

---

## 5. Limitations of AI-Generated Code Observed

- **Environment & Runtime Execution Limits**: In the container environment where Python/Django packages and Playwright browsers are not installed, TypeScript (`tsc --noEmit`), Vite production builds (`vite build`), dependency audits (`bun audit`), and Python syntax compilation (`py_compile`) were verified directly, whereas Django database migrations, `manage.py test`, and browser E2E tests require execution in a local Python + browser runtime.
- **Consistency Across Milestones**: When frontend and backend are built in separate steps, endpoint contracts and validation shapes must be explicitly cross-checked (for example, catching missing dashboard endpoints and DRF error key mappings) rather than assumed.
- **Security Defaults Require Explicit Auditing**: Initial scaffolding often favors developer convenience (such as `sessionStorage` access tokens or permissive `DEBUG` defaults); explicit review was required to harden token handling, self-protection rules, and production HTTPS settings.
