from datetime import timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from warehouse.models import (
    LocationType,
    OccupancySnapshot,
    Pallet,
    PalletStatus,
    Shuttle,
    ShuttleState,
    WarehouseLocation,
)

PAST_SIX_DAYS_OCCUPIED_COUNTS = (9, 11, 10, 14, 15, 12)

SAMPLE_PALLETS = [
    {
        'pallet_number': 'PLT-2026-001',
        'barcode': '8901425001014',
        'item_name': 'Industrial Servo Drive Assemblies',
        'quantity': 24,
        'status': PalletStatus.STORED,
        'location_label': 'B1',
    },
    {
        'pallet_number': 'PLT-2026-002',
        'barcode': '8901425001021',
        'item_name': 'Extruded Aluminum Rack Rails (2400mm)',
        'quantity': 48,
        'status': PalletStatus.STORED,
        'location_label': 'D1',
    },
    {
        'pallet_number': 'PLT-2026-003',
        'barcode': '8901425001038',
        'item_name': 'Precision Linear Bearing Housings',
        'quantity': 120,
        'status': PalletStatus.STORED,
        'location_label': 'A2',
    },
    {
        'pallet_number': 'PLT-2026-004',
        'barcode': '8901425001045',
        'item_name': 'Heavy-Duty Conveyor Roller Kits',
        'quantity': 60,
        'status': PalletStatus.STAGED,
        'location_label': 'B2',
    },
]

INITIAL_SHUTTLES = [
    {
        'shuttle_id': 'SH-01',
        'name': 'Shuttle Alpha-01',
        'aisle_assignment': 'Column A–B',
        'current_location': 'A1',
        'status': ShuttleState.ACTIVE,
        'battery_percentage': 86,
        'cycles_today': 142,
        'last_diagnostic': 'Today, 06:00',
    },
    {
        'shuttle_id': 'SH-02',
        'name': 'Shuttle Alpha-02',
        'aisle_assignment': 'Column B–C',
        'current_location': 'B3',
        'status': ShuttleState.IDLE,
        'battery_percentage': 92,
        'cycles_today': 118,
        'last_diagnostic': 'Today, 06:00',
    },
    {
        'shuttle_id': 'SH-03',
        'name': 'Shuttle Bravo-01',
        'aisle_assignment': 'Column C–D',
        'current_location': 'C2',
        'status': ShuttleState.ACTIVE,
        'battery_percentage': 74,
        'cycles_today': 164,
        'last_diagnostic': 'Today, 06:15',
    },
    {
        'shuttle_id': 'SH-04',
        'name': 'Shuttle Charlie-01',
        'aisle_assignment': 'Column D–E',
        'current_location': 'Dock-CHG-02',
        'status': ShuttleState.CHARGING,
        'battery_percentage': 28,
        'cycles_today': 95,
        'last_diagnostic': 'Today, 06:15',
    },
    {
        'shuttle_id': 'SH-05',
        'name': 'Shuttle Reserve-02',
        'aisle_assignment': 'Service Bay',
        'current_location': 'SVC-BAY-01',
        'status': ShuttleState.MAINTENANCE,
        'battery_percentage': 100,
        'cycles_today': 0,
        'last_diagnostic': 'Yesterday, 18:40',
    },
]


class Command(BaseCommand):
    help = 'Initializes the 5x5 warehouse grid (A1 transfer + 24 storage bays) and initial shuttle fleet.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--with-sample-pallets',
            action='store_true',
            help='Optionally seed sample pallets into non-A1 storage bays for API testing.',
        )

    @transaction.atomic
    def handle(self, *args, **options):
        created_count = 0

        for row in WarehouseLocation.GRID_ROWS:
            for column in WarehouseLocation.GRID_COLUMNS:
                label = f'{column}{row}'
                loc_type = (
                    LocationType.TRANSFER
                    if label == WarehouseLocation.TRANSFER_LABEL
                    else LocationType.STORAGE
                )
                location, created = WarehouseLocation.objects.get_or_create(
                    label=label,
                    defaults={
                        'row': row,
                        'column': column,
                        'location_type': loc_type,
                        'is_occupied': False,
                    },
                )
                if created:
                    created_count += 1
                elif location.label == WarehouseLocation.TRANSFER_LABEL and (
                    location.location_type != LocationType.TRANSFER or location.is_occupied
                ):
                    location.location_type = LocationType.TRANSFER
                    location.is_occupied = False
                    location.save()

        self.stdout.write(
            self.style.SUCCESS(
                f'Warehouse grid verified: 25 locations ready ({created_count} newly created).'
            )
        )

        shuttle_created_count = 0
        for item in INITIAL_SHUTTLES:
            _, created = Shuttle.objects.get_or_create(
                shuttle_id=item['shuttle_id'],
                defaults={
                    'name': item['name'],
                    'aisle_assignment': item['aisle_assignment'],
                    'current_location': item['current_location'],
                    'status': item['status'],
                    'battery_percentage': item['battery_percentage'],
                    'cycles_today': item['cycles_today'],
                    'last_diagnostic': item['last_diagnostic'],
                },
            )
            if created:
                shuttle_created_count += 1

        self.stdout.write(
            self.style.SUCCESS(
                f'Shuttle fleet verified: {Shuttle.objects.count()} units ready ({shuttle_created_count} newly created).'
            )
        )

        if options.get('with_sample_pallets'):
            seeded = 0
            for item in SAMPLE_PALLETS:
                location = WarehouseLocation.objects.get(label=item['location_label'])
                if location.has_pallet:
                    continue
                pallet, pallet_created = Pallet.objects.get_or_create(
                    pallet_number=item['pallet_number'],
                    defaults={
                        'barcode': item['barcode'],
                        'item_name': item['item_name'],
                        'quantity': item['quantity'],
                        'status': item['status'],
                        'location': location,
                    },
                )
                if pallet_created:
                    location.is_occupied = True
                    location.save()
                    seeded += 1
                elif pallet.location_id != location.id and not location.has_pallet:
                    pallet.location = location
                    pallet.save()
                    location.is_occupied = True
                    location.save()

            self.stdout.write(
                self.style.SUCCESS(f'Sample pallets verified ({seeded} newly seeded).')
            )

        today = timezone.localdate()
        history_created = 0
        for idx, offset in enumerate(range(6, 0, -1)):
            target_date = today - timedelta(days=offset)
            occupied = PAST_SIX_DAYS_OCCUPIED_COUNTS[idx]
            free = 24 - occupied
            pct = Decimal(str(round((occupied / 24) * 100, 1)))
            _, snap_created = OccupancySnapshot.objects.get_or_create(
                date=target_date,
                defaults={
                    'total_storage_locations': 24,
                    'occupied_locations': occupied,
                    'free_locations': free,
                    'occupancy_percentage': pct,
                },
            )
            if snap_created:
                history_created += 1

        storage_qs = WarehouseLocation.objects.filter(
            location_type=LocationType.STORAGE
        ).exclude(label=WarehouseLocation.TRANSFER_LABEL)
        total_storage = storage_qs.count() or 24
        occupied_today = storage_qs.filter(
            pallet__isnull=False
        ).count()
        free_today = max(0, total_storage - occupied_today)
        pct_today = Decimal(str(round((occupied_today / total_storage) * 100, 1)))
        OccupancySnapshot.objects.update_or_create(
            date=today,
            defaults={
                'total_storage_locations': total_storage,
                'occupied_locations': occupied_today,
                'free_locations': free_today,
                'occupancy_percentage': pct_today,
            },
        )

        self.stdout.write(
            self.style.SUCCESS(
                f'7-day occupancy history verified ({history_created} past snapshots seeded, today synced: {occupied_today}/{total_storage}).'
            )
        )
