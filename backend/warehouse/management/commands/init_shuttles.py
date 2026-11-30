from django.core.management.base import BaseCommand
from django.db import transaction

from warehouse.management.commands.init_warehouse import INITIAL_SHUTTLES
from warehouse.models import Shuttle


class Command(BaseCommand):
    help = 'Safely initializes the warehouse shuttle fleet without creating duplicate records.'

    @transaction.atomic
    def handle(self, *args, **options):
        created_count = 0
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
                created_count += 1

        self.stdout.write(
            self.style.SUCCESS(
                f'Shuttle fleet verified: {Shuttle.objects.count()} units ready ({created_count} newly created).'
            )
        )
