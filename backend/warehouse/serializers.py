import re

from django.contrib.auth import authenticate, get_user_model
from django.db import IntegrityError, transaction
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.tokens import RefreshToken

from .models import (
    LocationType,
    Pallet,
    PalletStatus,
    Shuttle,
    UserProfile,
    UserRole,
    WarehouseLocation,
)
from .permissions import get_user_permissions, get_user_role

User = get_user_model()
USERNAME_PATTERN = re.compile(r'^[A-Za-z0-9_.-]+$')
ROLE_LOOKUP = {choice.lower(): choice for choice in UserRole.values}


class AuthenticatedUserSerializer(serializers.Serializer):
    """
    Serializes the authenticated user's profile strictly from backend user/profile records.
    Never exposes password hashes or demo credentials.
    """

    id = serializers.IntegerField(read_only=True)
    username = serializers.CharField(read_only=True)
    full_name = serializers.SerializerMethodField()
    role = serializers.SerializerMethodField()
    is_active = serializers.BooleanField(read_only=True)
    permissions = serializers.SerializerMethodField()

    def get_full_name(self, obj) -> str:
        profile = getattr(obj, 'profile', None)
        if profile and profile.full_name:
            return profile.full_name
        full_name = obj.get_full_name().strip()
        return full_name or obj.username

    def get_role(self, obj) -> str | None:
        return get_user_role(obj)

    def get_permissions(self, obj) -> list[str]:
        return get_user_permissions(obj)


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField(required=True, allow_blank=False, trim_whitespace=True)
    password = serializers.CharField(required=True, allow_blank=False, write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        username = attrs.get('username', '').strip()
        password = attrs.get('password', '')

        if not username or not password:
            raise serializers.ValidationError('Username and password are required.')

        user = authenticate(
            request=self.context.get('request'),
            username=username,
            password=password,
        )

        if user is None:
            raise AuthenticationFailed(
                'Invalid username or password.',
                code='invalid_credentials',
            )

        if not user.is_active:
            raise AuthenticationFailed(
                'This user account is deactivated.',
                code='account_inactive',
            )

        role = get_user_role(user)
        if not role:
            raise AuthenticationFailed(
                'User does not have an assigned warehouse role.',
                code='role_missing',
            )

        refresh = RefreshToken.for_user(user)
        refresh['role'] = role
        refresh['username'] = user.username

        return {
            'access': str(refresh.access_token),
            'refresh': str(refresh),
            'user': AuthenticatedUserSerializer(user).data,
        }


class PalletSummarySerializer(serializers.ModelSerializer):
    """Read-only pallet summary nested inside occupied WarehouseLocation responses."""

    class Meta:
        model = Pallet
        fields = (
            'id',
            'pallet_number',
            'barcode',
            'item_name',
            'quantity',
            'status',
            'updated_at',
        )
        read_only_fields = fields


class PalletDetailSerializer(serializers.ModelSerializer):
    """Full pallet representation including its assigned storage_location label."""

    storage_location = serializers.SerializerMethodField()

    class Meta:
        model = Pallet
        fields = (
            'id',
            'pallet_number',
            'barcode',
            'item_name',
            'quantity',
            'status',
            'storage_location',
            'created_at',
            'updated_at',
        )
        read_only_fields = fields

    def get_storage_location(self, obj: Pallet) -> str | None:
        return obj.location.label if obj.location else None


class WarehouseLocationSerializer(serializers.ModelSerializer):
    """
    Serializes a 5x5 warehouse location (A1..E5), exposing location coordinates,
    TRANSFER vs STORAGE type, occupancy status, and nested pallet details when occupied.
    """

    occupancy_status = serializers.SerializerMethodField()
    is_occupied = serializers.SerializerMethodField()
    is_storage_location = serializers.SerializerMethodField()
    pallet = serializers.SerializerMethodField()

    class Meta:
        model = WarehouseLocation
        fields = (
            'id',
            'label',
            'row',
            'column',
            'location_type',
            'is_storage_location',
            'is_occupied',
            'occupancy_status',
            'pallet',
        )
        read_only_fields = fields

    def _get_pallet_instance(self, obj: WarehouseLocation) -> Pallet | None:
        if obj.location_type == LocationType.TRANSFER or obj.label == WarehouseLocation.TRANSFER_LABEL:
            return None
        try:
            return obj.pallet
        except Pallet.DoesNotExist:
            return None

    def get_is_storage_location(self, obj: WarehouseLocation) -> bool:
        return (
            obj.location_type == LocationType.STORAGE
            and obj.label != WarehouseLocation.TRANSFER_LABEL
        )

    def get_is_occupied(self, obj: WarehouseLocation) -> bool:
        if not self.get_is_storage_location(obj):
            return False
        return self._get_pallet_instance(obj) is not None or obj.is_occupied

    def get_occupancy_status(self, obj: WarehouseLocation) -> str:
        if not self.get_is_storage_location(obj):
            return 'TRANSFER'
        return 'OCCUPIED' if self.get_is_occupied(obj) else 'FREE'

    def get_pallet(self, obj: WarehouseLocation):
        pallet = self._get_pallet_instance(obj)
        if pallet is None:
            return None
        return PalletSummarySerializer(pallet).data


class LoadPalletSerializer(serializers.Serializer):
    """
    Validates and atomically executes loading a pallet into a free STORAGE location.
    Enforces uniqueness (pallet_number, barcode), positive integer quantity,
    A1 transfer-point protection, and row-level locking against concurrent loads.
    """

    pallet_number = serializers.CharField(
        required=True,
        allow_blank=False,
        max_length=50,
        trim_whitespace=True,
    )
    barcode = serializers.CharField(
        required=True,
        allow_blank=False,
        max_length=64,
        trim_whitespace=True,
    )
    item_name = serializers.CharField(
        required=True,
        allow_blank=False,
        max_length=200,
        trim_whitespace=True,
    )
    quantity = serializers.IntegerField(
        required=True,
        min_value=1,
        error_messages={
            'min_value': 'Quantity must be a positive integer greater than zero.',
            'invalid': 'Quantity must be a valid positive integer.',
        },
    )
    storage_location = serializers.CharField(
        required=True,
        allow_blank=False,
        max_length=4,
        trim_whitespace=True,
    )

    def validate_quantity(self, value: int) -> int:
        if isinstance(self.initial_data.get('quantity'), bool):
            raise serializers.ValidationError(
                'Quantity must be a valid positive integer.'
            )
        return value

    def validate_storage_location(self, value: str) -> str:
        normalized = value.strip().upper()
        if normalized == WarehouseLocation.TRANSFER_LABEL:
            raise serializers.ValidationError(
                'Transfer point A1 cannot be used as a permanent pallet storage location.'
            )
        return normalized

    def create(self, validated_data):
        pallet_number = validated_data['pallet_number'].strip()
        barcode = validated_data['barcode'].strip()
        item_name = validated_data['item_name'].strip()
        quantity = validated_data['quantity']
        location_label = validated_data['storage_location'].strip().upper()

        try:
            with transaction.atomic():
                location = (
                    WarehouseLocation.objects.select_for_update()
                    .select_related('pallet')
                    .filter(label__iexact=location_label)
                    .first()
                )

                if location is None:
                    raise serializers.ValidationError(
                        {
                            'storage_location': f"Storage location '{location_label}' does not exist."
                        }
                    )

                if (
                    location.label == WarehouseLocation.TRANSFER_LABEL
                    or location.location_type == LocationType.TRANSFER
                ):
                    raise serializers.ValidationError(
                        {
                            'storage_location': 'Transfer point A1 cannot be used as a permanent pallet storage location.'
                        }
                    )

                if location.is_occupied or location.has_pallet:
                    raise serializers.ValidationError(
                        {
                            'storage_location': f"Storage location '{location.label}' is already occupied."
                        }
                    )

                if Pallet.objects.filter(pallet_number__iexact=pallet_number).exists():
                    raise serializers.ValidationError(
                        {
                            'pallet_number': f"Pallet number '{pallet_number}' already exists."
                        }
                    )

                if Pallet.objects.filter(barcode__iexact=barcode).exists():
                    raise serializers.ValidationError(
                        {
                            'barcode': f"Barcode '{barcode}' is already assigned to another pallet."
                        }
                    )

                pallet = Pallet.objects.create(
                    pallet_number=pallet_number,
                    barcode=barcode,
                    item_name=item_name,
                    quantity=quantity,
                    status=PalletStatus.STORED,
                    location=location,
                )

                location.is_occupied = True
                location.save(update_fields=['is_occupied', 'updated_at'])

                return pallet
        except IntegrityError as exc:
            raise serializers.ValidationError(
                {
                    'detail': 'Unable to load pallet due to a concurrent update or duplicate identifier.'
                }
            ) from exc


class UnloadPalletSerializer(serializers.Serializer):
    """
    Validates and atomically unloads the active pallet from a STORAGE location.
    Protects A1 transfer point, removes the pallet from active stock, and marks
    the storage location as FREE inside a single atomic transaction.
    """

    storage_location = serializers.CharField(
        required=True,
        allow_blank=False,
        max_length=4,
        trim_whitespace=True,
    )

    def validate_storage_location(self, value: str) -> str:
        normalized = value.strip().upper()
        if normalized == WarehouseLocation.TRANSFER_LABEL:
            raise serializers.ValidationError(
                'Transfer point A1 is not a permanent storage location and cannot be unloaded.'
            )
        return normalized

    def save(self, **kwargs):
        location_label = self.validated_data['storage_location'].strip().upper()

        with transaction.atomic():
            location = (
                WarehouseLocation.objects.select_for_update()
                .select_related('pallet')
                .filter(label__iexact=location_label)
                .first()
            )

            if location is None:
                raise serializers.ValidationError(
                    {
                        'storage_location': f"Storage location '{location_label}' does not exist."
                    }
                )

            if (
                location.label == WarehouseLocation.TRANSFER_LABEL
                or location.location_type == LocationType.TRANSFER
            ):
                raise serializers.ValidationError(
                    {
                        'storage_location': 'Transfer point A1 is not a permanent storage location and cannot be unloaded.'
                    }
                )

            try:
                pallet = location.pallet
            except Pallet.DoesNotExist:
                pallet = None

            if pallet is None or pallet.location_id != location.id:
                raise serializers.ValidationError(
                    {
                        'storage_location': f"Storage location '{location.label}' is already free and contains no pallet to unload."
                    }
                )

            unloaded_pallet_data = PalletDetailSerializer(pallet).data

            pallet.delete()

            location.is_occupied = False
            location.save(update_fields=['is_occupied', 'updated_at'])

            return {
                'unloaded_pallet': unloaded_pallet_data,
                'location': location,
            }


class ShuttleSerializer(serializers.ModelSerializer):
    """
    Read-only serializer for warehouse shuttles exposing shuttle_id, status,
    battery_percentage, and operational metadata.
    """

    class Meta:
        model = Shuttle
        fields = (
            'id',
            'shuttle_id',
            'name',
            'aisle_assignment',
            'current_location',
            'status',
            'battery_percentage',
            'cycles_today',
            'last_diagnostic',
            'updated_at',
        )
        read_only_fields = fields


def _normalize_role(raw_role: str) -> str:
    cleaned = (raw_role or '').strip()
    canonical = ROLE_LOOKUP.get(cleaned.lower())
    if not canonical:
        valid_roles = ', '.join(UserRole.values)
        raise serializers.ValidationError(
            f"Invalid role '{raw_role}'. Must be one of: {valid_roles}."
        )
    return canonical


def _validate_username_format(raw_username: str) -> str:
    username = (raw_username or '').strip()
    if len(username) < 3:
        raise serializers.ValidationError(
            'Username must be at least 3 characters long.'
        )
    if not USERNAME_PATTERN.match(username):
        raise serializers.ValidationError(
            'Username may only contain letters, numbers, underscores (_), hyphens (-), and dots (.).'
        )
    return username


def _validate_password_value(raw_password: str) -> str:
    if not raw_password or not raw_password.strip():
        raise serializers.ValidationError('Password cannot be blank.')
    if len(raw_password) < 6:
        raise serializers.ValidationError('Password must be at least 6 characters long.')
    return raw_password


def _split_full_name(full_name: str) -> tuple[str, str]:
    cleaned = ' '.join(full_name.strip().split())
    first_name, _, last_name = cleaned.partition(' ')
    return first_name[:150], last_name[:150]


class ManagedUserSerializer(serializers.ModelSerializer):
    """
    Read-only representation of a managed WMS user for Admin User Management APIs.
    Never exposes password or password hash fields.
    """

    user_id = serializers.SerializerMethodField()
    full_name = serializers.SerializerMethodField()
    role = serializers.SerializerMethodField()
    status = serializers.SerializerMethodField()
    created_at = serializers.DateTimeField(source='date_joined', read_only=True)
    updated_at = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            'id',
            'user_id',
            'username',
            'full_name',
            'role',
            'is_active',
            'status',
            'created_at',
            'updated_at',
        )
        read_only_fields = fields

    def get_user_id(self, obj) -> str:
        return f'USR-{obj.id:03d}'

    def get_full_name(self, obj) -> str:
        profile = getattr(obj, 'profile', None)
        if profile and profile.full_name:
            return profile.full_name
        full_name = obj.get_full_name().strip()
        return full_name or obj.username

    def get_role(self, obj) -> str:
        role = get_user_role(obj)
        return role or UserRole.TECHNICIAN

    def get_status(self, obj) -> str:
        return 'active' if obj.is_active else 'inactive'

    def get_updated_at(self, obj) -> str | None:
        profile = getattr(obj, 'profile', None)
        if profile and profile.updated_at:
            return profile.updated_at.isoformat()
        return obj.date_joined.isoformat() if obj.date_joined else None


class AdminCreateUserSerializer(serializers.Serializer):
    """
    Validates and creates a new WMS user account with hashed password and assigned role.
    """

    username = serializers.CharField(
        required=True,
        allow_blank=False,
        max_length=150,
        trim_whitespace=True,
    )
    full_name = serializers.CharField(
        required=True,
        allow_blank=False,
        max_length=150,
        trim_whitespace=True,
    )
    password = serializers.CharField(
        required=True,
        allow_blank=False,
        write_only=True,
        trim_whitespace=False,
    )
    role = serializers.CharField(
        required=True,
        allow_blank=False,
        trim_whitespace=True,
    )
    is_active = serializers.BooleanField(required=False, default=True)
    status = serializers.ChoiceField(
        choices=('active', 'inactive'),
        required=False,
    )

    def validate_username(self, value: str) -> str:
        username = _validate_username_format(value)
        if User.objects.filter(username__iexact=username).exists():
            raise serializers.ValidationError(
                f"A user with username '{username}' already exists."
            )
        return username

    def validate_full_name(self, value: str) -> str:
        cleaned = ' '.join(value.strip().split())
        if not cleaned:
            raise serializers.ValidationError('Full name is required.')
        return cleaned

    def validate_password(self, value: str) -> str:
        return _validate_password_value(value)

    def validate_role(self, value: str) -> str:
        return _normalize_role(value)

    def validate(self, attrs):
        raw_is_active = self.initial_data.get('is_active')
        if 'is_active' in self.initial_data and isinstance(raw_is_active, str):
            raise serializers.ValidationError(
                {'is_active': 'is_active must be a JSON boolean (true or false).'}
            )

        status_value = attrs.pop('status', None)
        if status_value is not None:
            derived_active = status_value == 'active'
            if 'is_active' in self.initial_data and attrs['is_active'] != derived_active:
                raise serializers.ValidationError(
                    {'status': 'status and is_active cannot contradict each other.'}
                )
            attrs['is_active'] = derived_active
        return attrs

    def create(self, validated_data):
        username = validated_data['username']
        full_name = validated_data['full_name']
        password = validated_data['password']
        role = validated_data['role']
        is_active = validated_data.get('is_active', True)
        first_name, last_name = _split_full_name(full_name)

        try:
            with transaction.atomic():
                user = User.objects.create_user(
                    username=username,
                    password=password,
                    first_name=first_name,
                    last_name=last_name,
                    is_active=is_active,
                    is_staff=(role == UserRole.ADMIN),
                )
                UserProfile.objects.update_or_create(
                    user=user,
                    defaults={
                        'full_name': full_name,
                        'role': role,
                    },
                )
                return User.objects.select_related('profile').get(pk=user.pk)
        except IntegrityError as exc:
            raise serializers.ValidationError(
                {'username': f"A user with username '{username}' already exists."}
            ) from exc


class AdminUpdateUserSerializer(serializers.Serializer):
    """
    Validates and updates an existing WMS user's details, role, optional password,
    and optional status while blocking self-deactivation.
    """

    username = serializers.CharField(
        required=True,
        allow_blank=False,
        max_length=150,
        trim_whitespace=True,
    )
    full_name = serializers.CharField(
        required=True,
        allow_blank=False,
        max_length=150,
        trim_whitespace=True,
    )
    role = serializers.CharField(
        required=True,
        allow_blank=False,
        trim_whitespace=True,
    )
    password = serializers.CharField(
        required=False,
        allow_blank=False,
        write_only=True,
        trim_whitespace=False,
    )
    is_active = serializers.BooleanField(required=False)
    status = serializers.ChoiceField(
        choices=('active', 'inactive'),
        required=False,
    )

    def validate_username(self, value: str) -> str:
        username = _validate_username_format(value)
        queryset = User.objects.filter(username__iexact=username)
        if self.instance is not None:
            queryset = queryset.exclude(pk=self.instance.pk)
        if queryset.exists():
            raise serializers.ValidationError(
                f"A user with username '{username}' already exists."
            )
        return username

    def validate_full_name(self, value: str) -> str:
        cleaned = ' '.join(value.strip().split())
        if not cleaned:
            raise serializers.ValidationError('Full name is required.')
        return cleaned

    def validate_role(self, value: str) -> str:
        return _normalize_role(value)

    def validate_password(self, value: str) -> str:
        return _validate_password_value(value)

    def validate(self, attrs):
        raw_is_active = self.initial_data.get('is_active')
        if 'is_active' in self.initial_data and isinstance(raw_is_active, str):
            raise serializers.ValidationError(
                {'is_active': 'is_active must be a JSON boolean (true or false).'}
            )

        status_value = attrs.pop('status', None)
        if status_value is not None:
            derived_active = status_value == 'active'
            if 'is_active' in attrs and attrs['is_active'] != derived_active:
                raise serializers.ValidationError(
                    {'status': 'status and is_active cannot contradict each other.'}
                )
            attrs['is_active'] = derived_active

        request = self.context.get('request')
        if (
            self.instance is not None
            and request is not None
            and request.user.pk == self.instance.pk
        ):
            if attrs.get('is_active') is False:
                raise serializers.ValidationError(
                    {'detail': 'You cannot deactivate your own admin account.'}
                )
            if 'role' in attrs and attrs['role'] != UserRole.ADMIN:
                raise serializers.ValidationError(
                    {'role': 'You cannot remove your own Admin role.'}
                )
        return attrs

    def update(self, instance, validated_data):
        with transaction.atomic():
            if 'username' in validated_data:
                instance.username = validated_data['username']

            full_name = validated_data.get('full_name')
            if full_name is not None:
                first_name, last_name = _split_full_name(full_name)
                instance.first_name = first_name
                instance.last_name = last_name

            if 'password' in validated_data:
                instance.set_password(validated_data['password'])

            if 'is_active' in validated_data:
                instance.is_active = validated_data['is_active']

            new_role = validated_data.get('role')
            if new_role is not None:
                instance.is_staff = new_role == UserRole.ADMIN
                if new_role != UserRole.ADMIN:
                    instance.is_superuser = False

            instance.save()

            profile, _ = UserProfile.objects.get_or_create(
                user=instance,
                defaults={
                    'full_name': full_name or instance.get_full_name().strip() or instance.username,
                    'role': new_role or get_user_role(instance) or UserRole.TECHNICIAN,
                },
            )
            if full_name is not None:
                profile.full_name = full_name
            if new_role is not None:
                profile.role = new_role
            profile.save()

            return User.objects.select_related('profile').get(pk=instance.pk)


class AdminUserStatusSerializer(serializers.Serializer):
    """
    Validates activation/deactivation requests via either `is_active` (bool)
    or `status` ('active' | 'inactive') and prevents self-deactivation.
    """

    is_active = serializers.BooleanField(required=False)
    status = serializers.ChoiceField(
        choices=('active', 'inactive'),
        required=False,
    )

    def validate(self, attrs):
        raw_is_active = self.initial_data.get('is_active')
        if 'is_active' in self.initial_data and isinstance(raw_is_active, str):
            raise serializers.ValidationError(
                {'is_active': 'is_active must be a JSON boolean (true or false).'}
            )

        has_is_active = 'is_active' in attrs
        has_status = 'status' in attrs

        if not has_is_active and not has_status:
            raise serializers.ValidationError(
                {'detail': "Provide either 'is_active' (true/false) or 'status' ('active'/'inactive')."}
            )

        if has_status:
            derived_active = attrs['status'] == 'active'
            if has_is_active and attrs['is_active'] != derived_active:
                raise serializers.ValidationError(
                    {'status': 'status and is_active cannot contradict each other.'}
                )
            target_active = derived_active
        else:
            target_active = attrs['is_active']

        request = self.context.get('request')
        if (
            self.instance is not None
            and request is not None
            and request.user.pk == self.instance.pk
            and target_active is False
        ):
            raise serializers.ValidationError(
                {'detail': 'You cannot deactivate your own admin account.'}
            )

        return {'is_active': target_active}

    def update(self, instance, validated_data):
        instance.is_active = validated_data['is_active']
        instance.save(update_fields=['is_active'])
        return User.objects.select_related('profile').get(pk=instance.pk)
