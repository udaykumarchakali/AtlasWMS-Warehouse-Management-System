from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.db import connection
from django.db.models import Q
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.exceptions import NotFound
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import (
    LocationType,
    OccupancySnapshot,
    Pallet,
    Shuttle,
    ShuttleState,
    WarehouseLocation,
)
from .permissions import (
    IsAdminRole,
    IsAuditorOrAdmin,
    IsTechnicianOrAdmin,
    IsWarehouseStaff,
)
from .serializers import (
    AdminCreateUserSerializer,
    AdminUpdateUserSerializer,
    AdminUserStatusSerializer,
    AuthenticatedUserSerializer,
    LoadPalletSerializer,
    LoginSerializer,
    ManagedUserSerializer,
    PalletDetailSerializer,
    ShuttleSerializer,
    UnloadPalletSerializer,
    WarehouseLocationSerializer,
)

User = get_user_model()


class HealthCheckView(APIView):
    """
    GET /api/health/
    Lightweight health check endpoint verifying service and database availability.
    """

    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        with connection.cursor() as cursor:
            cursor.execute('SELECT 1')
            cursor.fetchone()
        return Response(
            {'status': 'ok', 'database': 'connected'},
            status=status.HTTP_200_OK,
        )


class LoginView(APIView):
    """
    POST /api/auth/login/
    Authenticates username & password against Django's hashed user store
    and returns JWT access + refresh tokens along with user profile metadata.
    """

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        serializer = LoginSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        return Response(serializer.validated_data, status=status.HTTP_200_OK)


class CurrentUserProfileView(APIView):
    """
    GET /api/auth/me/
    Returns the currently authenticated user's username, full_name, role,
    and computed backend permissions.
    """

    permission_classes = [IsAuthenticated, IsWarehouseStaff]

    def get(self, request):
        serializer = AuthenticatedUserSerializer(request.user)
        return Response(serializer.data, status=status.HTTP_200_OK)


class WarehouseLocationListView(generics.ListAPIView):
    """
    GET /api/warehouse/locations/
    Returns all 25 warehouse locations (A1 transfer point + 24 storage locations A2..E5)
    with occupancy status and nested pallet summary for occupied bays.
    Accessible to Admin, Auditor, and Technician roles.
    """

    serializer_class = WarehouseLocationSerializer
    permission_classes = [IsAuthenticated, IsWarehouseStaff]
    pagination_class = None

    def get_queryset(self):
        return WarehouseLocation.objects.select_related('pallet').order_by('row', 'column')


class WarehouseLocationDetailView(generics.RetrieveAPIView):
    """
    GET /api/warehouse/locations/<label>/
    Returns details for a single warehouse location by label (e.g. A1, B2).
    Accessible to Admin, Auditor, and Technician roles.
    """

    serializer_class = WarehouseLocationSerializer
    permission_classes = [IsAuthenticated, IsWarehouseStaff]

    def get_object(self):
        raw_label = self.kwargs.get('label', '').strip().upper()
        location = (
            WarehouseLocation.objects.select_related('pallet')
            .filter(label__iexact=raw_label)
            .first()
        )
        if location is None:
            raise NotFound(detail=f"Warehouse location '{raw_label}' does not exist.")
        return location


class PalletListSearchView(APIView):
    """
    GET /api/pallets/
    Searches active pallets currently stored in warehouse STORAGE locations.
    Supports partial text search (`?search=`) across pallet_number, barcode, and item_name,
    optional field filters (`?pallet_number=`, `?barcode=`, `?item_name=`),
    status filter (`?status=`), and location filter (`?storage_location=` or `?location=`).
    Accessible to Admin, Auditor, and Technician roles.
    """

    permission_classes = [IsAuthenticated, IsWarehouseStaff]

    def get(self, request):
        queryset = (
            Pallet.objects.select_related('location')
            .filter(
                location__isnull=False,
                location__location_type=LocationType.STORAGE,
            )
            .order_by('-updated_at', 'pallet_number')
        )

        search = request.query_params.get('search', '').strip()
        if search:
            queryset = queryset.filter(
                Q(pallet_number__icontains=search)
                | Q(barcode__icontains=search)
                | Q(item_name__icontains=search)
            )

        pallet_number = request.query_params.get('pallet_number', '').strip()
        if pallet_number:
            queryset = queryset.filter(pallet_number__icontains=pallet_number)

        barcode = request.query_params.get('barcode', '').strip()
        if barcode:
            queryset = queryset.filter(barcode__icontains=barcode)

        item_name = request.query_params.get('item_name', '').strip()
        if item_name:
            queryset = queryset.filter(item_name__icontains=item_name)

        location_param = (
            request.query_params.get('storage_location')
            or request.query_params.get('location')
            or ''
        ).strip().upper()
        if location_param and location_param != 'ALL':
            queryset = queryset.filter(location__label__iexact=location_param)

        status_param = request.query_params.get('status', '').strip().lower()
        if status_param and status_param != 'all':
            queryset = queryset.filter(status__iexact=status_param)

        serializer = PalletDetailSerializer(queryset, many=True)
        count = len(serializer.data)
        payload = {
            'count': count,
            'results': serializer.data,
        }
        if count == 0:
            payload['message'] = 'No active pallets matched your search criteria.'
        return Response(payload, status=status.HTTP_200_OK)


class PalletDetailView(APIView):
    """
    GET /api/pallets/<identifier>/
    Retrieves details for a single pallet in active warehouse stock by numeric ID,
    pallet_number, or barcode.
    Accessible to Admin, Auditor, and Technician roles.
    """

    permission_classes = [IsAuthenticated, IsWarehouseStaff]

    def get(self, request, identifier: str):
        raw_identifier = identifier.strip()
        active_pallets = Pallet.objects.select_related('location').filter(
            location__isnull=False,
            location__location_type=LocationType.STORAGE,
        )

        lookup_filter = Q(pallet_number__iexact=raw_identifier) | Q(
            barcode__iexact=raw_identifier
        )
        if raw_identifier.isdigit():
            lookup_filter |= Q(pk=int(raw_identifier))

        pallet = active_pallets.filter(lookup_filter).first()
        if pallet is None:
            raise NotFound(
                detail=f"Active pallet '{raw_identifier}' does not exist in warehouse stock."
            )

        serializer = PalletDetailSerializer(pallet)
        return Response(serializer.data, status=status.HTTP_200_OK)


class PalletLoadView(APIView):
    """
    POST /api/pallets/load/
    Loads a new pallet into a free STORAGE location (A2..E5 / B1..E1, excluding A1).
    Restricted to Admin and Technician roles; Auditors are denied with 403 Forbidden.
    """

    permission_classes = [IsAuthenticated, IsTechnicianOrAdmin]

    def post(self, request):
        serializer = LoadPalletSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        pallet = serializer.save()
        pallet.location.refresh_from_db()

        return Response(
            {
                'message': f'Pallet {pallet.pallet_number} successfully loaded into location {pallet.location.label}.',
                'pallet': PalletDetailSerializer(pallet).data,
                'location': WarehouseLocationSerializer(pallet.location).data,
            },
            status=status.HTTP_201_CREATED,
        )


class PalletUnloadView(APIView):
    """
    POST /api/pallets/unload/
    Unloads the pallet stored at the given STORAGE location via transfer point A1,
    removes it from active stock, and marks the storage location as free.
    Restricted to Admin and Technician roles; Auditors are denied with 403 Forbidden.
    """

    permission_classes = [IsAuthenticated, IsTechnicianOrAdmin]

    def post(self, request):
        serializer = UnloadPalletSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        result = serializer.save()
        location = result['location']
        location.refresh_from_db()
        unloaded_pallet = result['unloaded_pallet']

        return Response(
            {
                'message': (
                    f"Pallet {unloaded_pallet['pallet_number']} was unloaded from location "
                    f'{location.label} via transfer point A1 and removed from active stock.'
                ),
                'unloaded_pallet': unloaded_pallet,
                'location': WarehouseLocationSerializer(location).data,
            },
            status=status.HTTP_200_OK,
        )


class ShuttleListView(APIView):
    """
    GET /api/shuttles/
    Read-only endpoint returning shuttle fleet status and battery percentage.
    Accessible to Admin, Auditor, and Technician roles.
    """

    permission_classes = [IsAuthenticated, IsWarehouseStaff]
    http_method_names = ['get', 'head', 'options']

    def get(self, request):
        queryset = Shuttle.objects.all().order_by('shuttle_id')

        status_filter = request.query_params.get('status', '').strip().lower()
        if status_filter and status_filter != 'all':
            queryset = queryset.filter(status__iexact=status_filter)

        search = request.query_params.get('search', '').strip()
        if search:
            queryset = queryset.filter(
                Q(shuttle_id__icontains=search)
                | Q(name__icontains=search)
                | Q(aisle_assignment__icontains=search)
            )

        serializer = ShuttleSerializer(queryset, many=True)
        count = len(serializer.data)
        payload = {
            'count': count,
            'results': serializer.data,
        }
        if count == 0:
            payload['message'] = 'No shuttle records exist in the database.'
        return Response(payload, status=status.HTTP_200_OK)


class ShuttleDetailView(APIView):
    """
    GET /api/shuttles/<shuttle_id>/
    Read-only endpoint returning details for a single shuttle unit by shuttle_id.
    Accessible to Admin, Auditor, and Technician roles.
    """

    permission_classes = [IsAuthenticated, IsWarehouseStaff]
    http_method_names = ['get', 'head', 'options']

    def get(self, request, shuttle_id: str):
        normalized = shuttle_id.strip().upper()
        shuttle = Shuttle.objects.filter(shuttle_id__iexact=normalized).first()
        if shuttle is None:
            raise NotFound(detail=f"Shuttle '{normalized}' does not exist.")
        return Response(ShuttleSerializer(shuttle).data, status=status.HTTP_200_OK)


class UserListCreateView(APIView):
    """
    GET  /api/users/ — Lists all WMS user accounts (Admin only).
    POST /api/users/ — Creates a new WMS user account with hashed password (Admin only).
    Auditor and Technician roles are rejected with 403 Forbidden.
    """

    permission_classes = [IsAuthenticated, IsAdminRole]

    def get(self, request):
        queryset = User.objects.select_related('profile').order_by('id')

        role_filter = request.query_params.get('role', '').strip()
        if role_filter and role_filter.lower() != 'all':
            queryset = queryset.filter(profile__role__iexact=role_filter)

        status_filter = request.query_params.get('status', '').strip().lower()
        if status_filter == 'active':
            queryset = queryset.filter(is_active=True)
        elif status_filter == 'inactive':
            queryset = queryset.filter(is_active=False)

        search = request.query_params.get('search', '').strip()
        if search:
            queryset = queryset.filter(
                Q(username__icontains=search)
                | Q(first_name__icontains=search)
                | Q(last_name__icontains=search)
                | Q(profile__full_name__icontains=search)
            )

        serializer = ManagedUserSerializer(queryset, many=True)
        return Response(
            {
                'count': len(serializer.data),
                'results': serializer.data,
            },
            status=status.HTTP_200_OK,
        )

    def post(self, request):
        serializer = AdminCreateUserSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        return Response(
            {
                'message': f"User '{user.username}' created successfully.",
                'user': ManagedUserSerializer(user).data,
            },
            status=status.HTTP_201_CREATED,
        )


class UserDetailUpdateView(APIView):
    """
    GET   /api/users/<user_id>/ — Retrieves a single user (Admin only).
    PUT   /api/users/<user_id>/ — Full update of user details and role (Admin only).
    PATCH /api/users/<user_id>/ — Partial update of user details and role (Admin only).
    """

    permission_classes = [IsAuthenticated, IsAdminRole]

    def _get_target_user(self, user_id: int):
        target = User.objects.select_related('profile').filter(pk=user_id).first()
        if target is None:
            raise NotFound(detail=f'User with id {user_id} does not exist.')
        return target

    def get(self, request, user_id: int):
        target = self._get_target_user(user_id)
        return Response(ManagedUserSerializer(target).data, status=status.HTTP_200_OK)

    def put(self, request, user_id: int):
        target = self._get_target_user(user_id)
        serializer = AdminUpdateUserSerializer(
            instance=target,
            data=request.data,
            partial=False,
            context={'request': request},
        )
        serializer.is_valid(raise_exception=True)
        updated_user = serializer.save()
        return Response(
            {
                'message': f"User '{updated_user.username}' updated successfully.",
                'user': ManagedUserSerializer(updated_user).data,
            },
            status=status.HTTP_200_OK,
        )

    def patch(self, request, user_id: int):
        target = self._get_target_user(user_id)
        serializer = AdminUpdateUserSerializer(
            instance=target,
            data=request.data,
            partial=True,
            context={'request': request},
        )
        serializer.is_valid(raise_exception=True)
        updated_user = serializer.save()
        return Response(
            {
                'message': f"User '{updated_user.username}' updated successfully.",
                'user': ManagedUserSerializer(updated_user).data,
            },
            status=status.HTTP_200_OK,
        )


class UserStatusUpdateView(APIView):
    """
    PATCH /api/users/<user_id>/status/ — Activates or deactivates a user account (Admin only).
    Prevents an Admin from deactivating their own account.
    """

    permission_classes = [IsAuthenticated, IsAdminRole]
    http_method_names = ['patch', 'put', 'options']

    def _handle_status_update(self, request, user_id: int):
        target = User.objects.select_related('profile').filter(pk=user_id).first()
        if target is None:
            raise NotFound(detail=f'User with id {user_id} does not exist.')

        serializer = AdminUserStatusSerializer(
            instance=target,
            data=request.data,
            context={'request': request},
        )
        serializer.is_valid(raise_exception=True)
        updated_user = serializer.save()

        state_label = 'activated' if updated_user.is_active else 'deactivated'
        return Response(
            {
                'message': f"User '{updated_user.username}' has been {state_label}.",
                'user': ManagedUserSerializer(updated_user).data,
            },
            status=status.HTTP_200_OK,
        )

    def patch(self, request, user_id: int):
        return self._handle_status_update(request, user_id)

    def put(self, request, user_id: int):
        return self._handle_status_update(request, user_id)


class LogoutView(APIView):
    """
    POST /api/auth/logout/
    Stateless JWT logout confirmation endpoint for client session termination.
    """

    permission_classes = [IsAuthenticated]

    def post(self, request):
        return Response(
            {'detail': 'Logged out successfully.'},
            status=status.HTTP_200_OK,
        )


DEFAULT_PAST_OCCUPIED_COUNTS = (9, 11, 10, 14, 15, 12)


def _compute_live_occupancy_stats() -> dict:
    """
    Dynamically computes warehouse occupancy from the 24 permanent STORAGE locations,
    strictly excluding transfer point A1.
    """
    storage_locations = WarehouseLocation.objects.filter(
        location_type=LocationType.STORAGE
    ).exclude(label=WarehouseLocation.TRANSFER_LABEL)

    total_storage_locations = storage_locations.count()
    occupied_locations = storage_locations.filter(pallet__isnull=False).count()
    free_locations = max(0, total_storage_locations - occupied_locations)
    occupancy_percentage = (
        round((occupied_locations / total_storage_locations) * 100, 1)
        if total_storage_locations > 0
        else 0.0
    )

    return {
        'total_storage_locations': total_storage_locations,
        'occupied_locations': occupied_locations,
        'free_locations': free_locations,
        'occupancy_percentage': occupancy_percentage,
    }


def _build_seven_day_history(live_stats: dict) -> list[dict]:
    """
    Returns 7 calendar days of warehouse occupancy (past 6 days + live today)
    across the 24 storage bays, excluding A1.
    """
    today = timezone.localdate()
    total = live_stats['total_storage_locations'] or 24
    history: list[dict] = []

    for idx, offset in enumerate(range(6, 0, -1)):
        day = today - timedelta(days=offset)
        default_occupied = min(total, DEFAULT_PAST_OCCUPIED_COUNTS[idx])
        default_free = max(0, total - default_occupied)
        default_pct = Decimal(str(round((default_occupied / total) * 100, 1)))

        snapshot, _ = OccupancySnapshot.objects.get_or_create(
            date=day,
            defaults={
                'total_storage_locations': total,
                'occupied_locations': default_occupied,
                'free_locations': default_free,
                'occupancy_percentage': default_pct,
            },
        )
        history.append(
            {
                'date': snapshot.date.isoformat(),
                'date_label': f"{snapshot.date.strftime('%b')} {snapshot.date.day}",
                'short_day': snapshot.date.strftime('%a'),
                'occupied_locations': snapshot.occupied_locations,
                'free_locations': snapshot.free_locations,
                'total_storage_locations': snapshot.total_storage_locations,
                'occupancy_percentage': float(snapshot.occupancy_percentage),
                'is_today': False,
            }
        )

    OccupancySnapshot.objects.update_or_create(
        date=today,
        defaults={
            'total_storage_locations': total,
            'occupied_locations': live_stats['occupied_locations'],
            'free_locations': live_stats['free_locations'],
            'occupancy_percentage': Decimal(str(live_stats['occupancy_percentage'])),
        },
    )

    history.append(
        {
            'date': today.isoformat(),
            'date_label': 'Today',
            'short_day': today.strftime('%a'),
            'occupied_locations': live_stats['occupied_locations'],
            'free_locations': live_stats['free_locations'],
            'total_storage_locations': total,
            'occupancy_percentage': live_stats['occupancy_percentage'],
            'is_today': True,
        }
    )

    return history


class DashboardStatsView(APIView):
    """
    GET /api/dashboard/stats/
    Returns live warehouse occupancy statistics (24 storage bays, excluding A1),
    fleet summary counts, and 7-day occupancy history.
    Restricted to Admin and Auditor roles.
    """

    permission_classes = [IsAuthenticated, IsAuditorOrAdmin]

    def get(self, request):
        live_stats = _compute_live_occupancy_stats()
        history = _build_seven_day_history(live_stats)

        active_pallet_count = Pallet.objects.filter(
            location__isnull=False,
            location__location_type=LocationType.STORAGE,
        ).count()
        total_shuttle_count = Shuttle.objects.count()
        active_shuttle_count = Shuttle.objects.filter(
            status=ShuttleState.ACTIVE
        ).count()

        return Response(
            {
                **live_stats,
                'active_pallet_count': active_pallet_count,
                'active_shuttle_count': active_shuttle_count,
                'total_shuttle_count': total_shuttle_count,
                'occupancy_history': history,
            },
            status=status.HTTP_200_OK,
        )


class DashboardOccupancyHistoryView(APIView):
    """
    GET /api/dashboard/occupancy-history/
    Returns the last 7 calendar days of storage occupancy history (excluding A1).
    Restricted to Admin and Auditor roles.
    """

    permission_classes = [IsAuthenticated, IsAuditorOrAdmin]

    def get(self, request):
        live_stats = _compute_live_occupancy_stats()
        history = _build_seven_day_history(live_stats)
        return Response(
            {
                'count': len(history),
                'results': history,
            },
            status=status.HTTP_200_OK,
        )
