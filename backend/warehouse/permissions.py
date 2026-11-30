from rest_framework.permissions import BasePermission, SAFE_METHODS

from .models import UserRole

ROLE_PERMISSIONS: dict[str, tuple[str, ...]] = {
    UserRole.ADMIN: (
        'view_dashboard',
        'view_warehouse_map',
        'view_pallets',
        'load_pallet',
        'unload_pallet',
        'view_shuttle_status',
        'manage_users',
        'view_settings',
        'manage_settings',
    ),
    UserRole.AUDITOR: (
        'view_dashboard',
        'view_warehouse_map',
        'view_pallets',
        'view_shuttle_status',
        'view_settings',
    ),
    UserRole.TECHNICIAN: (
        'view_warehouse_map',
        'view_pallets',
        'load_pallet',
        'unload_pallet',
        'view_shuttle_status',
        'view_settings',
    ),
}


def get_user_role(user) -> str | None:
    """
    Resolve the user's role strictly from the authenticated backend database record.
    Superusers without an explicit profile default to Admin.
    """
    if not user or not user.is_authenticated:
        return None

    profile = getattr(user, 'profile', None)
    if profile and profile.role in ROLE_PERMISSIONS:
        return profile.role

    if user.is_superuser:
        return UserRole.ADMIN

    return None


def get_user_permissions(user) -> list[str]:
    role = get_user_role(user)
    if not role:
        return []
    return list(ROLE_PERMISSIONS.get(role, ()))


class RoleBasedPermission(BasePermission):
    """
    Reusable DRF permission base class enforcing backend role membership.
    Always pair with IsAuthenticated (or rely on DEFAULT_PERMISSION_CLASSES)
    so unauthenticated requests return 401 and unauthorized roles return 403.
    """

    allowed_roles: tuple[str, ...] = ()
    message = 'You do not have permission to perform this action.'

    def has_permission(self, request, view) -> bool:
        user = request.user
        if not user or not user.is_authenticated or not user.is_active:
            return False
        role = get_user_role(user)
        return role in self.allowed_roles


class IsAdminRole(RoleBasedPermission):
    """Allows access only to Admin users (full system & user management access)."""

    allowed_roles = (UserRole.ADMIN,)
    message = 'Admin role is required for this resource.'


class IsAuditorOrAdmin(RoleBasedPermission):
    """Allows access to Admin and Auditor users (Auditor Dashboard); blocks Technicians."""

    allowed_roles = (UserRole.ADMIN, UserRole.AUDITOR)
    message = 'Auditor or Admin role is required to access dashboard analytics.'


class IsTechnicianOrAdmin(RoleBasedPermission):
    """Allows access to Admin and Technician users (pallet loading/unloading); blocks Auditors."""

    allowed_roles = (UserRole.ADMIN, UserRole.TECHNICIAN)
    message = 'Technician or Admin role is required for pallet load/unload operations.'


class IsWarehouseStaff(RoleBasedPermission):
    """Allows read/operational access to all authenticated WMS roles (Admin, Auditor, Technician)."""

    allowed_roles = (UserRole.ADMIN, UserRole.AUDITOR, UserRole.TECHNICIAN)
    message = 'An active Warehouse Management System role is required.'


class IsWarehouseReadOnlyOrOperator(BasePermission):
    """
    Allows GET/HEAD/OPTIONS to Admin, Auditor, and Technician,
    and restricts write operations (POST/PUT/PATCH/DELETE) to Admin and Technician.
    """

    message = 'Auditors have read-only access and cannot modify warehouse inventory.'

    def has_permission(self, request, view) -> bool:
        user = request.user
        if not user or not user.is_authenticated or not user.is_active:
            return False

        role = get_user_role(user)
        if request.method in SAFE_METHODS:
            return role in (UserRole.ADMIN, UserRole.AUDITOR, UserRole.TECHNICIAN)
        return role in (UserRole.ADMIN, UserRole.TECHNICIAN)
