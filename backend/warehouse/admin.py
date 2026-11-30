from django.contrib import admin

from .models import OccupancySnapshot, Pallet, Shuttle, UserProfile, WarehouseLocation


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = ('user', 'full_name', 'role', 'updated_at')
    list_filter = ('role',)
    search_fields = ('user__username', 'full_name')
    readonly_fields = ('created_at', 'updated_at')


@admin.register(WarehouseLocation)
class WarehouseLocationAdmin(admin.ModelAdmin):
    list_display = ('label', 'row', 'column', 'location_type', 'is_occupied', 'updated_at')
    list_filter = ('location_type', 'is_occupied', 'row', 'column')
    search_fields = ('label',)
    ordering = ('row', 'column')


@admin.register(Pallet)
class PalletAdmin(admin.ModelAdmin):
    list_display = ('pallet_number', 'barcode', 'item_name', 'quantity', 'status', 'location', 'updated_at')
    list_filter = ('status',)
    search_fields = ('pallet_number', 'barcode', 'item_name', 'location__label')


@admin.register(Shuttle)
class ShuttleAdmin(admin.ModelAdmin):
    list_display = ('shuttle_id', 'name', 'status', 'battery_percentage', 'current_location', 'updated_at')
    list_filter = ('status',)
    search_fields = ('shuttle_id', 'name', 'aisle_assignment')
    ordering = ('shuttle_id',)


@admin.register(OccupancySnapshot)
class OccupancySnapshotAdmin(admin.ModelAdmin):
    list_display = (
        'date',
        'occupied_locations',
        'free_locations',
        'total_storage_locations',
        'occupancy_percentage',
        'updated_at',
    )
    ordering = ('-date',)
