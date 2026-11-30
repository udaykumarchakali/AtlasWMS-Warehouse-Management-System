from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    CurrentUserProfileView,
    DashboardOccupancyHistoryView,
    DashboardStatsView,
    HealthCheckView,
    LoginView,
    LogoutView,
    PalletDetailView,
    PalletListSearchView,
    PalletLoadView,
    PalletUnloadView,
    ShuttleDetailView,
    ShuttleListView,
    UserDetailUpdateView,
    UserListCreateView,
    UserStatusUpdateView,
    WarehouseLocationDetailView,
    WarehouseLocationListView,
)

urlpatterns = [
    # Service health check
    path('health/', HealthCheckView.as_view(), name='health-check'),
    # Authentication endpoints
    path('auth/login/', LoginView.as_view(), name='auth-login'),
    path('auth/logout/', LogoutView.as_view(), name='auth-logout'),
    path('auth/token/refresh/', TokenRefreshView.as_view(), name='auth-token-refresh'),
    path('auth/me/', CurrentUserProfileView.as_view(), name='auth-me'),
    # Warehouse location endpoints (read-only)
    path('warehouse/locations/', WarehouseLocationListView.as_view(), name='warehouse-location-list'),
    path(
        'warehouse/locations/<str:label>/',
        WarehouseLocationDetailView.as_view(),
        name='warehouse-location-detail',
    ),
    # Pallet search, operations, and details
    path('pallets/', PalletListSearchView.as_view(), name='pallet-list'),
    path('pallets/load/', PalletLoadView.as_view(), name='pallet-load'),
    path('pallets/unload/', PalletUnloadView.as_view(), name='pallet-unload'),
    path('pallets/<str:identifier>/', PalletDetailView.as_view(), name='pallet-detail'),
    # Shuttle status endpoints (read-only)
    path('shuttles/', ShuttleListView.as_view(), name='shuttle-list'),
    path('shuttles/<str:shuttle_id>/', ShuttleDetailView.as_view(), name='shuttle-detail'),
    # Auditor dashboard endpoints (Admin and Auditor only)
    path('dashboard/stats/', DashboardStatsView.as_view(), name='dashboard-stats'),
    path(
        'dashboard/occupancy-history/',
        DashboardOccupancyHistoryView.as_view(),
        name='dashboard-occupancy-history',
    ),
    # Admin user management endpoints (Admin only)
    path('users/', UserListCreateView.as_view(), name='user-list-create'),
    path('users/<int:user_id>/', UserDetailUpdateView.as_view(), name='user-detail-update'),
    path('users/<int:user_id>/status/', UserStatusUpdateView.as_view(), name='user-status-update'),
]
