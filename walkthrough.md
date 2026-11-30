# Security Summary

**Reviewed Files**: 34 (React frontend API layer, auth context, pages/modals, Django settings, models, permissions, serializers, views, and gitignore templates)
**Issues Resolved**: 4

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Browser Token Storage | `src/api/client.ts` | 31 | Short-lived JWT access tokens and cached user profile data were stored in `sessionStorage`, increasing exposure if browser storage were read. | Medium | Fixed | Moved the JWT access token strictly into in-memory JavaScript state (`inMemoryAccessToken`) and removed cached user profile storage from `AuthContext.tsx`, proactively refreshing via `POST /api/auth/token/refresh/` on page reload. |
| Admin Self-Lockout | `backend/warehouse/serializers.py` | 692 | While self-deactivation was blocked, an Admin updating their own profile could change their own role away from `Admin` and lose administrative access. | Medium | Fixed | Added a validation guard in `AdminUpdateUserSerializer.validate()` rejecting attempts by an Admin to remove their own `Admin` role. |
| Production HTTP & API Exposure | `backend/warehouse_backend/settings.py` | 172 | Production (`DJANGO_DEBUG=False`) lacked HTTPS redirect/cookie flags, `STATIC_ROOT`, `CSRF_TRUSTED_ORIGINS`, and kept the HTML Browsable API renderer active. | Low | Fixed | Restricted `REST_FRAMEWORK` renderers to `JSONRenderer` when `DEBUG=False`, configured `STATIC_ROOT` and `CSRF_TRUSTED_ORIGINS`, and enabled HTTPS/HSTS/secure-cookie headers when `DJANGO_DEBUG=False`. |
| Unreferenced Demo Credentials & Git Ignore Gaps | `src/data/mockAuthData.ts`, `.gitignore` | 1 | Dead mock file contained placeholder demo passwords, and root `.gitignore` did not explicitly ignore `credentials.json`, key files, or SQLite files. | Low | Fixed | Deleted unused mock files (`mockAuthData.ts`, `palletData.ts`, `userManagementData.ts`) and expanded `.gitignore` and `backend/.gitignore` to exclude `credentials.json`, key/secret files, SQLite DBs, and Playwright outputs. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Secret Management | `backend/warehouse_backend/settings.py` | `DJANGO_SECRET_KEY` is loaded from environment variables (`ImproperlyConfigured` when `DEBUG=False` without a key) and never committed to git. |
| Password Storage | `backend/warehouse/serializers.py` | Passwords are created/updated exclusively via `create_user` and `set_password` (Django PBKDF2 hashing) and omitted from all read serializers. |
| Role-Based Permissions | `backend/warehouse/permissions.py`, `backend/warehouse/views.py` | Every protected endpoint enforces `[IsAuthenticated]` plus explicit role checks (`IsAdminRole`, `IsAuditorOrAdmin`, `IsTechnicianOrAdmin`, `IsWarehouseStaff`). |
| Database Queries & Atomicity | `backend/warehouse/views.py`, `backend/warehouse/serializers.py` | Uses Django ORM parameterized queries and `transaction.atomic()` with `select_for_update()` row locking on pallet load/unload. |
| CORS Policy | `backend/warehouse_backend/settings.py` | Explicit `CORS_ALLOWED_ORIGINS` allowlist parsed from `DJANGO_CORS_ALLOWED_ORIGINS` with no wildcard (`*`). |
| Dependency Security | `package.json`, `bun.lock` | `bun audit` checked 261 packages and reported 0 vulnerabilities. |

## PoC Verification

### 1. In-Memory Access Token Handling (`src/api/client.ts`)

#### Summary
| Field | Value |
|---|---|
| Issue Type | Sensitive Token Storage in Web Storage |
| Impact | Medium |
| Affected File | `src/api/client.ts:31` |
| Test Scenario | Sign in via `authService.login()`, inspect `window.sessionStorage`, then trigger `apiRequest('/auth/me/')` after simulated memory reset (page reload). |

#### How It Was Fixed
The JWT access token is stored only in module-scoped JS memory (`inMemoryAccessToken`), never written to `localStorage` or `sessionStorage`. On reload, `apiRequest` checks if an authenticated call lacks `inMemoryAccessToken` while a refresh token exists, and silently exchanges the refresh token for a new in-memory access token before dispatching the request.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `setStoredTokens(access, refresh)` runs after `POST /api/auth/login/`. | `access` stays in `inMemoryAccessToken`; `sessionStorage` holds no access token. |
| 2 | `buildRequestHeaders()` calls `getStoredAccessToken()`. | Reads strictly from `inMemoryAccessToken`. |
| 3 | On page reload, `apiRequest()` sees `!inMemoryAccessToken && getStoredRefreshToken()`. | Calls `refreshAccessToken()` first, repopulates `inMemoryAccessToken`, then fetches `GET /api/auth/me/`. |

#### Conclusion
**Fix Verified** — Short-lived JWT access tokens are never persisted in `localStorage` or `sessionStorage`, while browser refresh persistence remains intact.

### 2. Admin Self-Role-Demotion Prevention (`backend/warehouse/serializers.py`)

#### Summary
| Field | Value |
|---|---|
| Issue Type | Self-Administration Lockout via Role Update |
| Impact | Medium |
| Affected File | `backend/warehouse/serializers.py:692` |
| Test Scenario | Authenticated `Admin` sends `PATCH /api/users/<own_id>/` with `{"role": "Technician"}`. |

#### How It Was Fixed
`AdminUpdateUserSerializer.validate()` checks whether `request.user.pk == self.instance.pk` and rejects any payload attempting to set `is_active=False` or change `role` away from `Admin`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `PATCH /api/users/<own_id>/` enters `UserDetailUpdateView.patch()` (`IsAuthenticated`, `IsAdminRole`). | Request reaches `AdminUpdateUserSerializer`. |
| 2 | `validate()` evaluates `request.user.pk == self.instance.pk` and `'role' in attrs and attrs['role'] != UserRole.ADMIN`. | Raises `ValidationError({'role': 'You cannot remove your own Admin role.'})`. |
| 3 | DRF returns `400 Bad Request` before `update()` runs. | **Handled Safely** — Admin user retains `Admin` role in DB. |

#### Conclusion
**Fix Verified** — Admin accounts cannot accidentally deactivate themselves or demote their own administrative privileges.
