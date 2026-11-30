from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.core.management import call_command
from django.test import RequestFactory
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from warehouse.models import LocationType, Pallet, PalletStatus, Shuttle, UserRole, WarehouseLocation
from warehouse.permissions import (
    IsAdminRole,
    IsAuditorOrAdmin,
    IsTechnicianOrAdmin,
    IsWarehouseStaff,
)

User = get_user_model()


class AuthenticationAndRolePermissionTests(APITestCase):
    def setUp(self):
        call_command('create_demo_users')
        self.factory = RequestFactory()
        self.login_url = reverse('auth-login')
        self.refresh_url = reverse('auth-token-refresh')
        self.me_url = reverse('auth-me')
        self.health_url = reverse('health-check')

    def _login(self, username: str, password: str):
        return self.client.post(
            self.login_url,
            {'username': username, 'password': password},
            format='json',
        )

    def test_health_check_endpoint_returns_ok(self):
        response = self.client.get(self.health_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'ok')
        self.assertEqual(response.data['database'], 'connected')

    def test_demo_users_command_is_idempotent_and_hashes_passwords(self):
        call_command('create_demo_users')
        self.assertEqual(User.objects.count(), 3)

        admin = User.objects.get(username='admin')
        self.assertNotEqual(admin.password, 'admin123')
        self.assertTrue(admin.check_password('admin123'))
        self.assertEqual(admin.profile.role, UserRole.ADMIN)

    def test_login_returns_jwt_tokens_and_profile_for_each_role(self):
        cases = [
            ('admin', 'admin123', UserRole.ADMIN, 'System Administrator'),
            ('auditor', 'auditor123', UserRole.AUDITOR, 'Inventory Auditor'),
            ('technician', 'technician123', UserRole.TECHNICIAN, 'Shuttle Technician'),
        ]

        for username, password, expected_role, expected_name in cases:
            response = self._login(username, password)
            self.assertEqual(response.status_code, status.HTTP_200_OK)
            self.assertIn('access', response.data)
            self.assertIn('refresh', response.data)
            self.assertEqual(response.data['user']['username'], username)
            self.assertEqual(response.data['user']['full_name'], expected_name)
            self.assertEqual(response.data['user']['role'], expected_role)
            self.assertNotIn('password', response.data['user'])

    def test_invalid_credentials_return_401(self):
        response = self._login('admin', 'wrong-password')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_profile_endpoint_requires_authentication(self):
        response = self.client.get(self.me_url)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_profile_endpoint_and_token_refresh(self):
        login_res = self._login('auditor', 'auditor123')
        access = login_res.data['access']
        refresh = login_res.data['refresh']

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access}')
        profile_res = self.client.get(self.me_url)
        self.assertEqual(profile_res.status_code, status.HTTP_200_OK)
        self.assertEqual(profile_res.data['username'], 'auditor')
        self.assertEqual(profile_res.data['full_name'], 'Inventory Auditor')
        self.assertEqual(profile_res.data['role'], UserRole.AUDITOR)
        self.assertIn('view_dashboard', profile_res.data['permissions'])
        self.assertNotIn('load_pallet', profile_res.data['permissions'])

        self.client.credentials()
        refresh_res = self.client.post(
            self.refresh_url,
            {'refresh': refresh},
            format='json',
        )
        self.assertEqual(refresh_res.status_code, status.HTTP_200_OK)
        self.assertIn('access', refresh_res.data)

    def test_role_permission_classes_enforce_rbac(self):
        admin_user = User.objects.get(username='admin')
        auditor_user = User.objects.get(username='auditor')
        tech_user = User.objects.get(username='technician')

        def make_request(user, method='get'):
            req = getattr(self.factory, method)('/api/test/')
            req.user = user
            return req

        self.assertTrue(IsAdminRole().has_permission(make_request(admin_user), None))
        self.assertFalse(IsAdminRole().has_permission(make_request(auditor_user), None))
        self.assertFalse(IsAdminRole().has_permission(make_request(tech_user), None))

        self.assertTrue(IsAuditorOrAdmin().has_permission(make_request(admin_user), None))
        self.assertTrue(IsAuditorOrAdmin().has_permission(make_request(auditor_user), None))
        self.assertFalse(IsAuditorOrAdmin().has_permission(make_request(tech_user), None))

        self.assertTrue(IsTechnicianOrAdmin().has_permission(make_request(admin_user), None))
        self.assertFalse(IsTechnicianOrAdmin().has_permission(make_request(auditor_user), None))
        self.assertTrue(IsTechnicianOrAdmin().has_permission(make_request(tech_user), None))

        self.assertTrue(IsWarehouseStaff().has_permission(make_request(admin_user), None))
        self.assertTrue(IsWarehouseStaff().has_permission(make_request(auditor_user), None))
        self.assertTrue(IsWarehouseStaff().has_permission(make_request(tech_user), None))


class WarehouseLocationAPITests(APITestCase):
    def setUp(self):
        call_command('create_demo_users')
        call_command('init_warehouse')
        self.login_url = reverse('auth-login')
        self.locations_url = reverse('warehouse-location-list')

        # Place one test pallet in B2 so both occupied and free bays are tested
        b2 = WarehouseLocation.objects.get(label='B2')
        Pallet.objects.create(
            pallet_number='PLT-2026-100',
            barcode='8901425009991',
            item_name='Industrial Servo Drive Assemblies',
            quantity=24,
            status=PalletStatus.STORED,
            location=b2,
        )
        b2.is_occupied = True
        b2.save()

    def _authenticate_as(self, username: str, password: str):
        res = self.client.post(
            self.login_url,
            {'username': username, 'password': password},
            format='json',
        )
        token = res.data['access']
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

    def test_init_warehouse_creates_25_unique_locations_and_a1_blocks_pallets(self):
        call_command('init_warehouse')
        self.assertEqual(WarehouseLocation.objects.count(), 25)
        a1 = WarehouseLocation.objects.get(label='A1')
        self.assertEqual(a1.location_type, LocationType.TRANSFER)

        with self.assertRaises(ValidationError):
            Pallet.objects.create(
                pallet_number='PLT-INVALID-A1',
                barcode='9999999999999',
                item_name='Invalid Transfer Storage',
                quantity=10,
                location=a1,
            )

    def test_locations_endpoints_require_authentication(self):
        list_res = self.client.get(self.locations_url)
        detail_res = self.client.get(
            reverse('warehouse-location-detail', kwargs={'label': 'A1'})
        )
        self.assertEqual(list_res.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(detail_res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_all_three_roles_can_list_all_25_locations(self):
        for username, password in (
            ('admin', 'admin123'),
            ('auditor', 'auditor123'),
            ('technician', 'technician123'),
        ):
            self._authenticate_as(username, password)
            response = self.client.get(self.locations_url)
            self.assertEqual(response.status_code, status.HTTP_200_OK)
            self.assertEqual(len(response.data), 25)

            transfer_items = [
                loc for loc in response.data if loc['location_type'] == 'TRANSFER'
            ]
            storage_items = [
                loc for loc in response.data if loc['location_type'] == 'STORAGE'
            ]
            self.assertEqual(len(transfer_items), 1)
            self.assertEqual(transfer_items[0]['label'], 'A1')
            self.assertEqual(transfer_items[0]['occupancy_status'], 'TRANSFER')
            self.assertEqual(len(storage_items), 24)

    def test_location_detail_returns_transfer_occupied_free_and_404(self):
        self._authenticate_as('auditor', 'auditor123')

        a1_res = self.client.get(
            reverse('warehouse-location-detail', kwargs={'label': 'a1'})
        )
        self.assertEqual(a1_res.status_code, status.HTTP_200_OK)
        self.assertEqual(a1_res.data['label'], 'A1')
        self.assertEqual(a1_res.data['location_type'], 'TRANSFER')
        self.assertEqual(a1_res.data['occupancy_status'], 'TRANSFER')
        self.assertIsNone(a1_res.data['pallet'])

        b2_res = self.client.get(
            reverse('warehouse-location-detail', kwargs={'label': 'B2'})
        )
        self.assertEqual(b2_res.status_code, status.HTTP_200_OK)
        self.assertEqual(b2_res.data['occupancy_status'], 'OCCUPIED')
        self.assertIsNotNone(b2_res.data['pallet'])
        self.assertEqual(b2_res.data['pallet']['pallet_number'], 'PLT-2026-100')
        self.assertEqual(b2_res.data['pallet']['barcode'], '8901425009991')
        self.assertEqual(
            b2_res.data['pallet']['item_name'],
            'Industrial Servo Drive Assemblies',
        )
        self.assertEqual(b2_res.data['pallet']['quantity'], 24)

        c3_res = self.client.get(
            reverse('warehouse-location-detail', kwargs={'label': 'C3'})
        )
        self.assertEqual(c3_res.status_code, status.HTTP_200_OK)
        self.assertEqual(c3_res.data['occupancy_status'], 'FREE')
        self.assertFalse(c3_res.data['is_occupied'])
        self.assertIsNone(c3_res.data['pallet'])

        missing_res = self.client.get(
            reverse('warehouse-location-detail', kwargs={'label': 'Z9'})
        )
        self.assertEqual(missing_res.status_code, status.HTTP_404_NOT_FOUND)


class PalletLoadingAPITests(APITestCase):
    def setUp(self):
        call_command('create_demo_users')
        call_command('init_warehouse')
        self.login_url = reverse('auth-login')
        self.load_url = reverse('pallet-load')

        # Pre-occupy B2 to verify occupied-bay rejection and duplicate checks
        b2 = WarehouseLocation.objects.get(label='B2')
        Pallet.objects.create(
            pallet_number='PLT-2026-100',
            barcode='8901425009991',
            item_name='Existing Servo Drive Assemblies',
            quantity=24,
            status=PalletStatus.STORED,
            location=b2,
        )
        b2.is_occupied = True
        b2.save()

    def _authenticate_as(self, username: str, password: str):
        res = self.client.post(
            self.login_url,
            {'username': username, 'password': password},
            format='json',
        )
        token = res.data['access']
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

    def test_load_requires_authentication(self):
        res = self.client.post(
            self.load_url,
            {
                'pallet_number': 'PLT-2026-201',
                'barcode': '8901425002011',
                'item_name': 'Linear Actuators',
                'quantity': 12,
                'storage_location': 'C3',
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_auditor_cannot_load_pallet(self):
        self._authenticate_as('auditor', 'auditor123')
        res = self.client.post(
            self.load_url,
            {
                'pallet_number': 'PLT-2026-201',
                'barcode': '8901425002011',
                'item_name': 'Linear Actuators',
                'quantity': 12,
                'storage_location': 'C3',
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_and_technician_can_load_pallets_and_update_location(self):
        self._authenticate_as('admin', 'admin123')
        admin_res = self.client.post(
            self.load_url,
            {
                'pallet_number': 'PLT-2026-201',
                'barcode': '8901425002011',
                'item_name': 'High-Torque Stepper Motor Kits',
                'quantity': 36,
                'storage_location': 'c3',
            },
            format='json',
        )
        self.assertEqual(admin_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(admin_res.data['pallet']['storage_location'], 'C3')
        self.assertEqual(admin_res.data['location']['occupancy_status'], 'OCCUPIED')
        self.assertTrue(WarehouseLocation.objects.get(label='C3').is_occupied)

        self._authenticate_as('technician', 'technician123')
        tech_res = self.client.post(
            self.load_url,
            {
                'pallet_number': 'PLT-2026-202',
                'barcode': '8901425002028',
                'item_name': 'Optical Barcode Modules',
                'quantity': 50,
                'storage_location': 'D4',
            },
            format='json',
        )
        self.assertEqual(tech_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(tech_res.data['pallet']['storage_location'], 'D4')
        self.assertTrue(WarehouseLocation.objects.get(label='D4').is_occupied)

    def test_rejects_occupied_location_a1_and_nonexistent_location(self):
        self._authenticate_as('technician', 'technician123')

        occupied_res = self.client.post(
            self.load_url,
            {
                'pallet_number': 'PLT-2026-205',
                'barcode': '8901425002059',
                'item_name': 'Roller Kits',
                'quantity': 10,
                'storage_location': 'B2',
            },
            format='json',
        )
        self.assertEqual(occupied_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('storage_location', occupied_res.data)

        a1_res = self.client.post(
            self.load_url,
            {
                'pallet_number': 'PLT-2026-206',
                'barcode': '8901425002066',
                'item_name': 'Roller Kits',
                'quantity': 10,
                'storage_location': 'A1',
            },
            format='json',
        )
        self.assertEqual(a1_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('storage_location', a1_res.data)

        missing_res = self.client.post(
            self.load_url,
            {
                'pallet_number': 'PLT-2026-207',
                'barcode': '8901425002073',
                'item_name': 'Roller Kits',
                'quantity': 10,
                'storage_location': 'Z9',
            },
            format='json',
        )
        self.assertEqual(missing_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('storage_location', missing_res.data)

    def test_rejects_duplicate_pallet_number_barcode_and_invalid_quantity(self):
        self._authenticate_as('admin', 'admin123')

        dup_pallet_res = self.client.post(
            self.load_url,
            {
                'pallet_number': 'plt-2026-100',
                'barcode': '8901425003001',
                'item_name': 'Unique Item',
                'quantity': 15,
                'storage_location': 'E5',
            },
            format='json',
        )
        self.assertEqual(dup_pallet_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('pallet_number', dup_pallet_res.data)

        dup_barcode_res = self.client.post(
            self.load_url,
            {
                'pallet_number': 'PLT-2026-300',
                'barcode': '8901425009991',
                'item_name': 'Unique Item',
                'quantity': 15,
                'storage_location': 'E5',
            },
            format='json',
        )
        self.assertEqual(dup_barcode_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('barcode', dup_barcode_res.data)

        for bad_qty in (0, -4, 'not-a-number'):
            qty_res = self.client.post(
                self.load_url,
                {
                    'pallet_number': 'PLT-2026-301',
                    'barcode': '8901425003018',
                    'item_name': 'Unique Item',
                    'quantity': bad_qty,
                    'storage_location': 'E5',
                },
                format='json',
            )
            self.assertEqual(qty_res.status_code, status.HTTP_400_BAD_REQUEST)
            self.assertIn('quantity', qty_res.data)

        missing_fields_res = self.client.post(self.load_url, {}, format='json')
        self.assertEqual(missing_fields_res.status_code, status.HTTP_400_BAD_REQUEST)
        for field in ('pallet_number', 'barcode', 'item_name', 'quantity', 'storage_location'):
            self.assertIn(field, missing_fields_res.data)


class PalletUnloadingAPITests(APITestCase):
    def setUp(self):
        call_command('create_demo_users')
        call_command('init_warehouse')
        self.login_url = reverse('auth-login')
        self.unload_url = reverse('pallet-unload')

        b2 = WarehouseLocation.objects.get(label='B2')
        self.pallet_b2 = Pallet.objects.create(
            pallet_number='PLT-2026-401',
            barcode='8901425004015',
            item_name='Heavy-Duty Conveyor Roller Kits',
            quantity=60,
            status=PalletStatus.STORED,
            location=b2,
        )
        b2.is_occupied = True
        b2.save()

        c3 = WarehouseLocation.objects.get(label='C3')
        self.pallet_c3 = Pallet.objects.create(
            pallet_number='PLT-2026-402',
            barcode='8901425004022',
            item_name='Optical Barcode Scanner Modules',
            quantity=90,
            status=PalletStatus.STORED,
            location=c3,
        )
        c3.is_occupied = True
        c3.save()

    def _authenticate_as(self, username: str, password: str):
        res = self.client.post(
            self.login_url,
            {'username': username, 'password': password},
            format='json',
        )
        token = res.data['access']
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

    def test_unload_requires_authentication(self):
        res = self.client.post(
            self.unload_url,
            {'storage_location': 'B2'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_auditor_cannot_unload_pallet(self):
        self._authenticate_as('auditor', 'auditor123')
        res = self.client.post(
            self.unload_url,
            {'storage_location': 'B2'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)
        self.assertTrue(Pallet.objects.filter(pk=self.pallet_b2.pk).exists())
        self.assertTrue(WarehouseLocation.objects.get(label='B2').is_occupied)

    def test_admin_and_technician_unload_frees_location_and_removes_pallet(self):
        self._authenticate_as('technician', 'technician123')
        tech_res = self.client.post(
            self.unload_url,
            {'storage_location': 'b2'},
            format='json',
        )
        self.assertEqual(tech_res.status_code, status.HTTP_200_OK)
        self.assertEqual(tech_res.data['unloaded_pallet']['pallet_number'], 'PLT-2026-401')
        self.assertEqual(tech_res.data['location']['label'], 'B2')
        self.assertEqual(tech_res.data['location']['occupancy_status'], 'FREE')
        self.assertIsNone(tech_res.data['location']['pallet'])

        self.assertFalse(Pallet.objects.filter(pk=self.pallet_b2.pk).exists())
        self.assertFalse(WarehouseLocation.objects.get(label='B2').is_occupied)

        # Other occupied location C3 must remain untouched
        self.assertTrue(Pallet.objects.filter(pk=self.pallet_c3.pk).exists())
        self.assertTrue(WarehouseLocation.objects.get(label='C3').is_occupied)

        # Admin unloads C3
        self._authenticate_as('admin', 'admin123')
        admin_res = self.client.post(
            self.unload_url,
            {'storage_location': 'C3'},
            format='json',
        )
        self.assertEqual(admin_res.status_code, status.HTTP_200_OK)
        self.assertEqual(admin_res.data['location']['occupancy_status'], 'FREE')
        self.assertFalse(Pallet.objects.filter(pk=self.pallet_c3.pk).exists())

        # Location detail API now reports C3 as FREE
        detail_res = self.client.get(
            reverse('warehouse-location-detail', kwargs={'label': 'C3'})
        )
        self.assertEqual(detail_res.status_code, status.HTTP_200_OK)
        self.assertEqual(detail_res.data['occupancy_status'], 'FREE')
        self.assertIsNone(detail_res.data['pallet'])

    def test_rejects_free_location_a1_nonexistent_and_missing_field(self):
        self._authenticate_as('admin', 'admin123')

        free_res = self.client.post(
            self.unload_url,
            {'storage_location': 'D4'},
            format='json',
        )
        self.assertEqual(free_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('storage_location', free_res.data)

        a1_res = self.client.post(
            self.unload_url,
            {'storage_location': 'A1'},
            format='json',
        )
        self.assertEqual(a1_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('storage_location', a1_res.data)

        missing_res = self.client.post(
            self.unload_url,
            {'storage_location': 'Z9'},
            format='json',
        )
        self.assertEqual(missing_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('storage_location', missing_res.data)

        blank_res = self.client.post(self.unload_url, {}, format='json')
        self.assertEqual(blank_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('storage_location', blank_res.data)


class PalletSearchAndDetailAPITests(APITestCase):
    def setUp(self):
        call_command('create_demo_users')
        call_command('init_warehouse')
        self.login_url = reverse('auth-login')
        self.pallets_url = reverse('pallet-list')
        self.unload_url = reverse('pallet-unload')

        b2 = WarehouseLocation.objects.get(label='B2')
        self.pallet_b2 = Pallet.objects.create(
            pallet_number='PLT-2026-501',
            barcode='8901425005012',
            item_name='Industrial Servo Drive Assemblies',
            quantity=24,
            status=PalletStatus.STORED,
            location=b2,
        )
        b2.is_occupied = True
        b2.save()

        c4 = WarehouseLocation.objects.get(label='C4')
        self.pallet_c4 = Pallet.objects.create(
            pallet_number='PLT-2026-502',
            barcode='8901425005029',
            item_name='Pneumatic Valve Manifold Units',
            quantity=40,
            status=PalletStatus.HOLD,
            location=c4,
        )
        c4.is_occupied = True
        c4.save()

    def _authenticate_as(self, username: str, password: str):
        res = self.client.post(
            self.login_url,
            {'username': username, 'password': password},
            format='json',
        )
        token = res.data['access']
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

    def test_search_and_detail_require_authentication(self):
        search_res = self.client.get(self.pallets_url)
        detail_res = self.client.get(
            reverse('pallet-detail', kwargs={'identifier': self.pallet_b2.pk})
        )
        self.assertEqual(search_res.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(detail_res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_all_three_roles_can_search_and_view_pallet_details(self):
        for username, password in (
            ('admin', 'admin123'),
            ('auditor', 'auditor123'),
            ('technician', 'technician123'),
        ):
            self._authenticate_as(username, password)
            list_res = self.client.get(self.pallets_url)
            self.assertEqual(list_res.status_code, status.HTTP_200_OK)
            self.assertEqual(list_res.data['count'], 2)
            self.assertEqual(len(list_res.data['results']), 2)

            detail_res = self.client.get(
                reverse('pallet-detail', kwargs={'identifier': self.pallet_b2.pk})
            )
            self.assertEqual(detail_res.status_code, status.HTTP_200_OK)
            self.assertEqual(detail_res.data['pallet_number'], 'PLT-2026-501')
            self.assertEqual(detail_res.data['barcode'], '8901425005012')
            self.assertEqual(
                detail_res.data['item_name'], 'Industrial Servo Drive Assemblies'
            )
            self.assertEqual(detail_res.data['quantity'], 24)
            self.assertEqual(detail_res.data['storage_location'], 'B2')
            self.assertIn('created_at', detail_res.data)
            self.assertIn('updated_at', detail_res.data)

    def test_partial_search_by_pallet_number_barcode_and_item_name(self):
        self._authenticate_as('auditor', 'auditor123')

        # Partial pallet number
        res_num = self.client.get(self.pallets_url, {'search': '501'})
        self.assertEqual(res_num.status_code, status.HTTP_200_OK)
        self.assertEqual(res_num.data['count'], 1)
        self.assertEqual(res_num.data['results'][0]['pallet_number'], 'PLT-2026-501')

        # Partial barcode
        res_barcode = self.client.get(self.pallets_url, {'search': '05029'})
        self.assertEqual(res_barcode.status_code, status.HTTP_200_OK)
        self.assertEqual(res_barcode.data['count'], 1)
        self.assertEqual(res_barcode.data['results'][0]['pallet_number'], 'PLT-2026-502')

        # Partial case-insensitive item name
        res_item = self.client.get(self.pallets_url, {'search': 'servo drive'})
        self.assertEqual(res_item.status_code, status.HTTP_200_OK)
        self.assertEqual(res_item.data['count'], 1)
        self.assertEqual(res_item.data['results'][0]['storage_location'], 'B2')

        # Non-existent query returns clear empty result
        res_empty = self.client.get(self.pallets_url, {'search': 'NO-SUCH-PALLET'})
        self.assertEqual(res_empty.status_code, status.HTTP_200_OK)
        self.assertEqual(res_empty.data['count'], 0)
        self.assertEqual(res_empty.data['results'], [])
        self.assertIn('message', res_empty.data)

    def test_location_filter_and_detail_lookup_by_pallet_number(self):
        self._authenticate_as('technician', 'technician123')

        loc_res = self.client.get(self.pallets_url, {'storage_location': 'c4'})
        self.assertEqual(loc_res.status_code, status.HTTP_200_OK)
        self.assertEqual(loc_res.data['count'], 1)
        self.assertEqual(loc_res.data['results'][0]['pallet_number'], 'PLT-2026-502')

        by_num_res = self.client.get(
            reverse('pallet-detail', kwargs={'identifier': 'plt-2026-502'})
        )
        self.assertEqual(by_num_res.status_code, status.HTTP_200_OK)
        self.assertEqual(by_num_res.data['storage_location'], 'C4')

        missing_res = self.client.get(
            reverse('pallet-detail', kwargs={'identifier': 'PLT-9999-999'})
        )
        self.assertEqual(missing_res.status_code, status.HTTP_404_NOT_FOUND)

    def test_unloaded_pallet_is_excluded_from_search_and_details(self):
        self._authenticate_as('technician', 'technician123')
        unload_res = self.client.post(
            self.unload_url,
            {'storage_location': 'B2'},
            format='json',
        )
        self.assertEqual(unload_res.status_code, status.HTTP_200_OK)

        search_res = self.client.get(self.pallets_url, {'search': 'PLT-2026-501'})
        self.assertEqual(search_res.status_code, status.HTTP_200_OK)
        self.assertEqual(search_res.data['count'], 0)
        self.assertEqual(search_res.data['results'], [])

        detail_res = self.client.get(
            reverse('pallet-detail', kwargs={'identifier': self.pallet_b2.pk})
        )
        self.assertEqual(detail_res.status_code, status.HTTP_404_NOT_FOUND)


class ShuttleAPITests(APITestCase):
    def setUp(self):
        call_command('create_demo_users')
        call_command('init_warehouse')
        self.login_url = reverse('auth-login')
        self.shuttles_url = reverse('shuttle-list')

    def _authenticate_as(self, username: str, password: str):
        res = self.client.post(
            self.login_url,
            {'username': username, 'password': password},
            format='json',
        )
        token = res.data['access']
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

    def test_shuttles_endpoint_requires_authentication(self):
        list_res = self.client.get(self.shuttles_url)
        detail_res = self.client.get(
            reverse('shuttle-detail', kwargs={'shuttle_id': 'SH-01'})
        )
        self.assertEqual(list_res.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(detail_res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_init_warehouse_does_not_duplicate_shuttles(self):
        initial_count = Shuttle.objects.count()
        self.assertGreater(initial_count, 0)
        call_command('init_warehouse')
        self.assertEqual(Shuttle.objects.count(), initial_count)

    def test_all_three_roles_can_retrieve_shuttle_information(self):
        for username, password in (
            ('admin', 'admin123'),
            ('auditor', 'auditor123'),
            ('technician', 'technician123'),
        ):
            self._authenticate_as(username, password)
            res = self.client.get(self.shuttles_url)
            self.assertEqual(res.status_code, status.HTTP_200_OK)
            self.assertGreater(res.data['count'], 0)

            first = res.data['results'][0]
            self.assertIn('shuttle_id', first)
            self.assertIn('status', first)
            self.assertIn('battery_percentage', first)

            detail_res = self.client.get(
                reverse('shuttle-detail', kwargs={'shuttle_id': first['shuttle_id']})
            )
            self.assertEqual(detail_res.status_code, status.HTTP_200_OK)
            self.assertEqual(detail_res.data['shuttle_id'], first['shuttle_id'])

    def test_shuttle_api_is_strictly_read_only(self):
        self._authenticate_as('admin', 'admin123')
        detail_url = reverse('shuttle-detail', kwargs={'shuttle_id': 'SH-01'})

        self.assertEqual(
            self.client.post(self.shuttles_url, {'shuttle_id': 'SH-99'}, format='json').status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )
        self.assertEqual(
            self.client.patch(detail_url, {'battery_percentage': 10}, format='json').status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )
        self.assertEqual(
            self.client.put(detail_url, {'status': 'idle'}, format='json').status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )
        self.assertEqual(
            self.client.delete(detail_url).status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

    def test_empty_shuttle_records_returns_clear_response(self):
        Shuttle.objects.all().delete()
        self._authenticate_as('auditor', 'auditor123')

        res = self.client.get(self.shuttles_url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['count'], 0)
        self.assertEqual(res.data['results'], [])
        self.assertIn('message', res.data)


class AdminUserManagementAPITests(APITestCase):
    def setUp(self):
        call_command('create_demo_users')
        self.login_url = reverse('auth-login')
        self.users_url = reverse('user-list-create')
        self.admin_user = User.objects.get(username='admin')
        self.auditor_user = User.objects.get(username='auditor')
        self.tech_user = User.objects.get(username='technician')

    def _authenticate_as(self, username: str, password: str):
        res = self.client.post(
            self.login_url,
            {'username': username, 'password': password},
            format='json',
        )
        token = res.data['access']
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
        return res.data['access']

    def test_user_management_endpoints_require_authentication(self):
        detail_url = reverse('user-detail-update', kwargs={'user_id': self.tech_user.pk})
        status_url = reverse('user-status-update', kwargs={'user_id': self.tech_user.pk})

        self.assertEqual(
            self.client.get(self.users_url).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(
            self.client.post(self.users_url, {}, format='json').status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(
            self.client.get(detail_url).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(
            self.client.put(detail_url, {}, format='json').status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(
            self.client.patch(status_url, {'is_active': False}, format='json').status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    def test_auditor_and_technician_are_denied_all_user_management_routes(self):
        detail_url = reverse('user-detail-update', kwargs={'user_id': self.tech_user.pk})
        status_url = reverse('user-status-update', kwargs={'user_id': self.tech_user.pk})

        for username, password in (
            ('auditor', 'auditor123'),
            ('technician', 'technician123'),
        ):
            self._authenticate_as(username, password)
            self.assertEqual(
                self.client.get(self.users_url).status_code,
                status.HTTP_403_FORBIDDEN,
            )
            self.assertEqual(
                self.client.post(
                    self.users_url,
                    {
                        'username': 'newuser1',
                        'full_name': 'Unauthorized Create',
                        'password': 'password99',
                        'role': 'Technician',
                    },
                    format='json',
                ).status_code,
                status.HTTP_403_FORBIDDEN,
            )
            self.assertEqual(
                self.client.get(detail_url).status_code,
                status.HTTP_403_FORBIDDEN,
            )
            self.assertEqual(
                self.client.put(
                    detail_url,
                    {
                        'username': 'technician',
                        'full_name': 'Tampered Name',
                        'role': 'Admin',
                    },
                    format='json',
                ).status_code,
                status.HTTP_403_FORBIDDEN,
            )
            self.assertEqual(
                self.client.patch(
                    status_url,
                    {'is_active': False},
                    format='json',
                ).status_code,
                status.HTTP_403_FORBIDDEN,
            )

    def test_admin_can_list_users_without_exposing_passwords(self):
        self._authenticate_as('admin', 'admin123')
        res = self.client.get(self.users_url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['count'], 3)
        self.assertEqual(len(res.data['results']), 3)

        for entry in res.data['results']:
            self.assertIn('id', entry)
            self.assertIn('user_id', entry)
            self.assertIn('username', entry)
            self.assertIn('full_name', entry)
            self.assertIn('role', entry)
            self.assertIn('is_active', entry)
            self.assertIn('status', entry)
            self.assertNotIn('password', entry)

    def test_admin_can_create_user_with_hashed_password_and_login(self):
        self._authenticate_as('admin', 'admin123')
        create_res = self.client.post(
            self.users_url,
            {
                'username': 'operator_01',
                'full_name': 'Alex Rivera',
                'password': 'OperatorPass99',
                'role': 'Technician',
            },
            format='json',
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        created_payload = create_res.data['user']
        self.assertEqual(created_payload['username'], 'operator_01')
        self.assertEqual(created_payload['full_name'], 'Alex Rivera')
        self.assertEqual(created_payload['role'], UserRole.TECHNICIAN)
        self.assertTrue(created_payload['is_active'])
        self.assertEqual(created_payload['status'], 'active')
        self.assertNotIn('password', created_payload)

        created_user = User.objects.get(username='operator_01')
        self.assertNotEqual(created_user.password, 'OperatorPass99')
        self.assertTrue(created_user.check_password('OperatorPass99'))
        self.assertEqual(created_user.profile.role, UserRole.TECHNICIAN)

        # Newly created user can log in via existing JWT login endpoint
        self.client.credentials()
        login_res = self.client.post(
            self.login_url,
            {'username': 'operator_01', 'password': 'OperatorPass99'},
            format='json',
        )
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)
        self.assertEqual(login_res.data['user']['role'], UserRole.TECHNICIAN)

    def test_create_user_validates_duplicate_username_role_and_password(self):
        self._authenticate_as('admin', 'admin123')

        dup_res = self.client.post(
            self.users_url,
            {
                'username': 'ADMIN',
                'full_name': 'Duplicate Admin',
                'password': 'StrongPassword1',
                'role': 'Admin',
            },
            format='json',
        )
        self.assertEqual(dup_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('username', dup_res.data)

        bad_role_res = self.client.post(
            self.users_url,
            {
                'username': 'valid_user',
                'full_name': 'Valid User',
                'password': 'StrongPassword1',
                'role': 'Manager',
            },
            format='json',
        )
        self.assertEqual(bad_role_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('role', bad_role_res.data)

        short_pw_res = self.client.post(
            self.users_url,
            {
                'username': 'valid_user',
                'full_name': 'Valid User',
                'password': '123',
                'role': 'Auditor',
            },
            format='json',
        )
        self.assertEqual(short_pw_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('password', short_pw_res.data)

    def test_admin_can_update_user_details_and_role(self):
        self._authenticate_as('admin', 'admin123')
        detail_url = reverse('user-detail-update', kwargs={'user_id': self.tech_user.pk})

        put_res = self.client.put(
            detail_url,
            {
                'username': 'tech_lead',
                'full_name': 'Senior Shuttle Technician',
                'role': 'Auditor',
            },
            format='json',
        )
        self.assertEqual(put_res.status_code, status.HTTP_200_OK)
        self.assertEqual(put_res.data['user']['username'], 'tech_lead')
        self.assertEqual(put_res.data['user']['full_name'], 'Senior Shuttle Technician')
        self.assertEqual(put_res.data['user']['role'], UserRole.AUDITOR)
        self.assertNotIn('password', put_res.data['user'])

        self.tech_user.refresh_from_db()
        self.assertEqual(self.tech_user.username, 'tech_lead')
        self.assertEqual(self.tech_user.profile.role, UserRole.AUDITOR)

        # Updating username to an already existing username must fail
        collision_res = self.client.patch(
            detail_url,
            {'username': 'auditor'},
            format='json',
        )
        self.assertEqual(collision_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('username', collision_res.data)

    def test_admin_can_deactivate_and_activate_other_users_and_blocks_jwt(self):
        # Obtain token for technician before deactivation
        tech_token = self._authenticate_as('technician', 'technician123')

        self._authenticate_as('admin', 'admin123')
        status_url = reverse('user-status-update', kwargs={'user_id': self.tech_user.pk})

        deactivate_res = self.client.patch(
            status_url,
            {'is_active': False},
            format='json',
        )
        self.assertEqual(deactivate_res.status_code, status.HTTP_200_OK)
        self.assertFalse(deactivate_res.data['user']['is_active'])
        self.assertEqual(deactivate_res.data['user']['status'], 'inactive')

        # Deactivated user can neither log in nor use previous JWT token
        self.client.credentials()
        blocked_login = self.client.post(
            self.login_url,
            {'username': 'technician', 'password': 'technician123'},
            format='json',
        )
        self.assertEqual(blocked_login.status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {tech_token}')
        blocked_me = self.client.get(reverse('auth-me'))
        self.assertEqual(blocked_me.status_code, status.HTTP_401_UNAUTHORIZED)

        # Admin reactivates technician using string status='active'
        self._authenticate_as('admin', 'admin123')
        reactivate_res = self.client.patch(
            status_url,
            {'status': 'active'},
            format='json',
        )
        self.assertEqual(reactivate_res.status_code, status.HTTP_200_OK)
        self.assertTrue(reactivate_res.data['user']['is_active'])
        self.assertEqual(reactivate_res.data['user']['status'], 'active')

    def test_admin_cannot_deactivate_own_account(self):
        self._authenticate_as('admin', 'admin123')
        status_url = reverse('user-status-update', kwargs={'user_id': self.admin_user.pk})
        detail_url = reverse('user-detail-update', kwargs={'user_id': self.admin_user.pk})

        self_status_res = self.client.patch(
            status_url,
            {'is_active': False},
            format='json',
        )
        self.assertEqual(self_status_res.status_code, status.HTTP_400_BAD_REQUEST)

        self_put_res = self.client.patch(
            detail_url,
            {'status': 'inactive'},
            format='json',
        )
        self.assertEqual(self_put_res.status_code, status.HTTP_400_BAD_REQUEST)

        self.admin_user.refresh_from_db()
        self.assertTrue(self.admin_user.is_active)

    def test_admin_cannot_demote_own_role(self):
        self._authenticate_as('admin', 'admin123')
        detail_url = reverse('user-detail-update', kwargs={'user_id': self.admin_user.pk})

        demote_res = self.client.patch(
            detail_url,
            {'role': 'Technician'},
            format='json',
        )
        self.assertEqual(demote_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('role', demote_res.data)

        self.admin_user.refresh_from_db()
        self.assertEqual(self.admin_user.profile.role, UserRole.ADMIN)


class AuditorDashboardAPITests(APITestCase):
    def setUp(self):
        call_command('create_demo_users')
        call_command('init_warehouse')
        self.login_url = reverse('auth-login')
        self.stats_url = reverse('dashboard-stats')
        self.history_url = reverse('dashboard-occupancy-history')

        for label, p_num, barcode in (
            ('B2', 'PLT-DASH-001', '8901425008011'),
            ('C3', 'PLT-DASH-002', '8901425008028'),
            ('D4', 'PLT-DASH-003', '8901425008035'),
        ):
            loc = WarehouseLocation.objects.get(label=label)
            Pallet.objects.create(
                pallet_number=p_num,
                barcode=barcode,
                item_name=f'Item {label}',
                quantity=10,
                status=PalletStatus.STORED,
                location=loc,
            )
            loc.is_occupied = True
            loc.save()

    def _authenticate_as(self, username: str, password: str):
        res = self.client.post(
            self.login_url,
            {'username': username, 'password': password},
            format='json',
        )
        token = res.data['access']
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

    def test_dashboard_endpoints_require_authentication(self):
        self.assertEqual(
            self.client.get(self.stats_url).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(
            self.client.get(self.history_url).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    def test_technician_is_denied_dashboard_access(self):
        self._authenticate_as('technician', 'technician123')
        self.assertEqual(
            self.client.get(self.stats_url).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.get(self.history_url).status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_admin_and_auditor_receive_accurate_24_bay_stats_and_7_day_history(self):
        for username, password in (('admin', 'admin123'), ('auditor', 'auditor123')):
            self._authenticate_as(username, password)
            res = self.client.get(self.stats_url)
            self.assertEqual(res.status_code, status.HTTP_200_OK)
            self.assertEqual(res.data['total_storage_locations'], 24)
            self.assertEqual(res.data['occupied_locations'], 3)
            self.assertEqual(res.data['free_locations'], 21)
            self.assertEqual(
                res.data['occupied_locations'] + res.data['free_locations'],
                res.data['total_storage_locations'],
            )
            self.assertEqual(res.data['occupancy_percentage'], 12.5)

            history = res.data['occupancy_history']
            self.assertEqual(len(history), 7)
            self.assertTrue(history[-1]['is_today'])
            self.assertEqual(history[-1]['occupied_locations'], 3)
            distinct_past_counts = {
                item['occupied_locations'] for item in history[:-1]
            }
            self.assertGreater(len(distinct_past_counts), 1)

            hist_res = self.client.get(self.history_url)
            self.assertEqual(hist_res.status_code, status.HTTP_200_OK)
            self.assertEqual(hist_res.data['count'], 7)
