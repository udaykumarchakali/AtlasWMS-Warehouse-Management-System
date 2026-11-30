from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction

from warehouse.models import UserProfile, UserRole

User = get_user_model()

DEMO_USERS = [
    {
        'username': 'admin',
        'password': 'admin123',
        'full_name': 'System Administrator',
        'role': UserRole.ADMIN,
        'is_staff': True,
        'is_superuser': True,
    },
    {
        'username': 'auditor',
        'password': 'auditor123',
        'full_name': 'Inventory Auditor',
        'role': UserRole.AUDITOR,
        'is_staff': False,
        'is_superuser': False,
    },
    {
        'username': 'technician',
        'password': 'technician123',
        'full_name': 'Shuttle Technician',
        'role': UserRole.TECHNICIAN,
        'is_staff': False,
        'is_superuser': False,
    },
]


class Command(BaseCommand):
    help = 'Creates or updates the demo Admin, Auditor, and Technician accounts safely.'

    @transaction.atomic
    def handle(self, *args, **options):
        for account in DEMO_USERS:
            first_name, _, last_name = account['full_name'].partition(' ')

            user, created = User.objects.get_or_create(
                username=account['username'],
                defaults={
                    'first_name': first_name,
                    'last_name': last_name,
                    'is_active': True,
                    'is_staff': account['is_staff'],
                    'is_superuser': account['is_superuser'],
                },
            )

            user.first_name = first_name
            user.last_name = last_name
            user.is_active = True
            user.is_staff = account['is_staff']
            user.is_superuser = account['is_superuser']
            user.set_password(account['password'])
            user.save()

            UserProfile.objects.update_or_create(
                user=user,
                defaults={
                    'full_name': account['full_name'],
                    'role': account['role'],
                },
            )

            action = 'Created' if created else 'Updated'
            self.stdout.write(
                self.style.SUCCESS(
                    f"{action} demo user '{user.username}' with role '{account['role']}'."
                )
            )
