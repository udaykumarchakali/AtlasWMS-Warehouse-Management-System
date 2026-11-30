from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models.signals import post_save
from django.dispatch import receiver


class UserRole(models.TextChoices):
    ADMIN = 'Admin', 'Admin'
    AUDITOR = 'Auditor', 'Auditor'
    TECHNICIAN = 'Technician', 'Technician'


class UserProfile(models.Model):
    """
    Stores WMS role and display name for each Django User without altering
    Django's built-in AUTH_USER_MODEL table layout.
    """

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='profile',
    )
    full_name = models.CharField(max_length=150, blank=True)
    role = models.CharField(
        max_length=20,
        choices=UserRole.choices,
        default=UserRole.TECHNICIAN,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['user__username']

    def __str__(self) -> str:
        return f'{self.user.username} ({self.role})'


@receiver(post_save, sender=settings.AUTH_USER_MODEL)
def ensure_user_profile(sender, instance, created, **kwargs):
    """Ensure every Django User has a linked UserProfile with a valid WMS role."""
    if created:
        default_role = UserRole.ADMIN if instance.is_superuser else UserRole.TECHNICIAN
        default_full_name = instance.get_full_name().strip() or instance.username
        UserProfile.objects.get_or_create(
            user=instance,
            defaults={
                'full_name': default_full_name,
                'role': default_role,
            },
        )


class LocationType(models.TextChoices):
    TRANSFER = 'TRANSFER', 'TRANSFER'
    STORAGE = 'STORAGE', 'STORAGE'


class WarehouseLocation(models.Model):
    """
    Represents one coordinate in the 5x5 warehouse grid (A1..E5).
    A1 is permanently reserved as the TRANSFER point; the remaining 24 bays are STORAGE.
    """

    GRID_COLUMNS = ('A', 'B', 'C', 'D', 'E')
    GRID_ROWS = (1, 2, 3, 4, 5)
    TRANSFER_LABEL = 'A1'

    label = models.CharField(max_length=4, unique=True, db_index=True)
    row = models.PositiveSmallIntegerField()
    column = models.CharField(max_length=1)
    location_type = models.CharField(
        max_length=10,
        choices=LocationType.choices,
        default=LocationType.STORAGE,
    )
    is_occupied = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['row', 'column']
        constraints = [
            models.UniqueConstraint(
                fields=['row', 'column'],
                name='unique_warehouse_row_column',
            )
        ]

    @property
    def occupancy_status(self) -> str:
        if self.location_type == LocationType.TRANSFER or self.label == self.TRANSFER_LABEL:
            return 'TRANSFER'
        return 'OCCUPIED' if self.has_pallet else 'FREE'

    @property
    def has_pallet(self) -> bool:
        try:
            return self.pallet is not None
        except Pallet.DoesNotExist:
            return self.is_occupied

    def clean(self):
        self.label = self.label.strip().upper()
        self.column = self.column.strip().upper()

        if self.column not in self.GRID_COLUMNS:
            raise ValidationError({'column': f"Column must be one of {', '.join(self.GRID_COLUMNS)}."})
        if self.row not in self.GRID_ROWS:
            raise ValidationError({'row': 'Row must be between 1 and 5.'})

        expected_label = f'{self.column}{self.row}'
        if self.label != expected_label:
            raise ValidationError({'label': f'Location label must match column+row ({expected_label}).'})

        if self.label == self.TRANSFER_LABEL:
            self.location_type = LocationType.TRANSFER
            if self.is_occupied:
                raise ValidationError(
                    {'is_occupied': 'Transfer point A1 cannot be marked as occupied storage.'}
                )
        elif self.location_type == LocationType.TRANSFER:
            raise ValidationError(
                {'location_type': 'Only location A1 can have location_type TRANSFER.'}
            )

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f'{self.label} ({self.occupancy_status})'


class PalletStatus(models.TextChoices):
    STORED = 'stored', 'Stored'
    STAGED = 'staged', 'Staged'
    HOLD = 'hold', 'Hold'


class Pallet(models.Model):
    """
    Represents a pallet stored in one of the 24 warehouse storage locations (excluding A1).
    """

    pallet_number = models.CharField(max_length=50, unique=True)
    barcode = models.CharField(max_length=64, unique=True)
    item_name = models.CharField(max_length=200)
    quantity = models.PositiveIntegerField()
    status = models.CharField(
        max_length=20,
        choices=PalletStatus.choices,
        default=PalletStatus.STORED,
    )
    location = models.OneToOneField(
        WarehouseLocation,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='pallet',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at', 'pallet_number']

    def clean(self):
        if self.quantity is None or self.quantity <= 0:
            raise ValidationError({'quantity': 'Quantity must be greater than zero.'})

        if self.location is not None:
            if (
                self.location.label == WarehouseLocation.TRANSFER_LABEL
                or self.location.location_type == LocationType.TRANSFER
            ):
                raise ValidationError(
                    {
                        'location': 'Transfer point A1 cannot be used as a permanent pallet storage location.'
                    }
                )

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        loc_label = self.location.label if self.location else 'Unassigned'
        return f'{self.pallet_number} @ {loc_label}'


class ShuttleState(models.TextChoices):
    ACTIVE = 'active', 'Active'
    IDLE = 'idle', 'Idle'
    CHARGING = 'charging', 'Charging'
    MAINTENANCE = 'maintenance', 'Maintenance'


class Shuttle(models.Model):
    """
    Represents an automated warehouse shuttle monitored in read-only mode.
    """

    shuttle_id = models.CharField(max_length=20, unique=True, db_index=True)
    name = models.CharField(max_length=100, blank=True)
    aisle_assignment = models.CharField(max_length=50, blank=True)
    current_location = models.CharField(max_length=32, blank=True)
    status = models.CharField(
        max_length=20,
        choices=ShuttleState.choices,
        default=ShuttleState.IDLE,
    )
    battery_percentage = models.PositiveSmallIntegerField(
        default=100,
        validators=[MinValueValidator(0), MaxValueValidator(100)],
    )
    cycles_today = models.PositiveIntegerField(default=0)
    last_diagnostic = models.CharField(max_length=64, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['shuttle_id']

    def clean(self):
        self.shuttle_id = self.shuttle_id.strip().upper()
        if self.battery_percentage < 0 or self.battery_percentage > 100:
            raise ValidationError(
                {'battery_percentage': 'Battery percentage must be between 0 and 100.'}
            )

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f'{self.shuttle_id} ({self.status}, {self.battery_percentage}%)'


class OccupancySnapshot(models.Model):
    """
    Records daily storage occupancy across the 24 permanent STORAGE locations
    (excluding transfer point A1) for the 7-day Auditor Dashboard history.
    """

    date = models.DateField(unique=True, db_index=True)
    total_storage_locations = models.PositiveSmallIntegerField(default=24)
    occupied_locations = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(0), MaxValueValidator(24)]
    )
    free_locations = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(0), MaxValueValidator(24)]
    )
    occupancy_percentage = models.DecimalField(max_digits=5, decimal_places=1)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['date']

    def clean(self):
        if self.total_storage_locations != 24:
            raise ValidationError(
                {'total_storage_locations': 'Total storage locations must equal 24 (excluding A1).'}
            )
        if self.occupied_locations + self.free_locations != self.total_storage_locations:
            raise ValidationError(
                'Occupied and free storage locations must sum to total storage locations (24).'
            )

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f'{self.date}: {self.occupied_locations}/{self.total_storage_locations} ({self.occupancy_percentage}%)'
