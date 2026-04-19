"""
Test suite for Mebel Hub Azerbaijan Stage 1 expansion
Tests new roles: supplier (with subtypes), sex, factory, designer, technician
Tests legacy vendor→supplier migration
Tests directory endpoints and profile updates
"""
import pytest
import requests
import os
import time

BASE_URL = os.environ.get('EXPO_PUBLIC_BACKEND_URL', 'https://mebel-marketplace-1.preview.emergentagent.com').rstrip('/')

@pytest.fixture
def api_client():
    """Shared requests session"""
    session = requests.Session()
    session.headers.update({"Content-Type": "application/json"})
    return session

@pytest.fixture
def unique_email():
    """Generate unique email for each test run"""
    timestamp = int(time.time() * 1000)
    return lambda prefix: f"test_{prefix}_{timestamp}@test.az"


class TestNewRoleRegistration:
    """Test registration for all new roles with role-specific fields"""

    def test_register_supplier_with_mdf_laminate_type(self, api_client, unique_email):
        """Register supplier with supplier_type=mdf_laminate"""
        response = api_client.post(f"{BASE_URL}/api/auth/register", json={
            "name": "TEST_Azər MDF Test",
            "email": unique_email("mdf_supplier"),
            "password": "Test123!",
            "role": "supplier",
            "supplier_type": "mdf_laminate",
            "city": "Bakı"
        })
        assert response.status_code == 200, f"Failed: {response.text}"
        data = response.json()
        assert data["user"]["role"] == "supplier"
        assert data["user"]["supplier_type"] == "mdf_laminate"
        assert "token" in data
        print("✓ Supplier with mdf_laminate registered successfully")

    def test_register_sex_with_services(self, api_client, unique_email):
        """Register sex role with services=['cutting','edge_banding']"""
        response = api_client.post(f"{BASE_URL}/api/auth/register", json={
            "name": "TEST_CNC Kəsim Sex",
            "email": unique_email("sex"),
            "password": "Test123!",
            "role": "sex",
            "services": ["cutting", "edge_banding"],
            "city": "Bakı"
        })
        assert response.status_code == 200, f"Failed: {response.text}"
        data = response.json()
        assert data["user"]["role"] == "sex"
        assert "cutting" in data["user"]["services"]
        assert "edge_banding" in data["user"]["services"]
        print("✓ Sex role with services registered successfully")

    def test_register_factory_with_capacity(self, api_client, unique_email):
        """Register factory with capacity='large'"""
        response = api_client.post(f"{BASE_URL}/api/auth/register", json={
            "name": "TEST_Fabrik MMC",
            "email": unique_email("factory"),
            "password": "Test123!",
            "role": "factory",
            "capacity": "large",
            "city": "Sumqayıt"
        })
        assert response.status_code == 200, f"Failed: {response.text}"
        data = response.json()
        assert data["user"]["role"] == "factory"
        assert data["user"]["capacity"] == "large"
        print("✓ Factory with capacity registered successfully")

    def test_register_designer(self, api_client, unique_email):
        """Register designer role"""
        response = api_client.post(f"{BASE_URL}/api/auth/register", json={
            "name": "TEST_Dizayner",
            "email": unique_email("designer"),
            "password": "Test123!",
            "role": "designer",
            "city": "Bakı"
        })
        assert response.status_code == 200, f"Failed: {response.text}"
        data = response.json()
        assert data["user"]["role"] == "designer"
        print("✓ Designer registered successfully")

    def test_register_technician_with_machine_expertise(self, api_client, unique_email):
        """Register technician with machine_expertise=['CNC']"""
        response = api_client.post(f"{BASE_URL}/api/auth/register", json={
            "name": "TEST_Texnik",
            "email": unique_email("technician"),
            "password": "Test123!",
            "role": "technician",
            "machine_expertise": ["CNC", "Edge-banding"],
            "city": "Bakı"
        })
        assert response.status_code == 200, f"Failed: {response.text}"
        data = response.json()
        assert data["user"]["role"] == "technician"
        assert "CNC" in data["user"]["machine_expertise"]
        print("✓ Technician with machine_expertise registered successfully")


class TestLegacyVendorMigration:
    """Test legacy vendor role auto-migration to supplier"""

    def test_register_with_vendor_role_returns_supplier(self, api_client, unique_email):
        """POST /api/auth/register with role='vendor' should return role='supplier'"""
        response = api_client.post(f"{BASE_URL}/api/auth/register", json={
            "name": "TEST_Legacy Vendor",
            "email": unique_email("legacy_vendor"),
            "password": "Test123!",
            "role": "vendor",
            "city": "Bakı"
        })
        assert response.status_code == 200, f"Failed: {response.text}"
        data = response.json()
        assert data["user"]["role"] == "supplier", "Legacy vendor should be migrated to supplier"
        assert data["user"]["supplier_type"] == "accessories", "Default supplier_type should be accessories"
        print("✓ Legacy vendor→supplier migration working")


class TestDirectoryEndpoints:
    """Test GET /api/directory/{role} for all new roles"""

    def test_directory_supplier_returns_all_suppliers(self, api_client):
        """GET /api/directory/supplier returns all seed suppliers with supplier_type"""
        response = api_client.get(f"{BASE_URL}/api/directory/supplier")
        assert response.status_code == 200, f"Failed: {response.text}"
        data = response.json()
        assert len(data) >= 5, "Should have at least 5 seed suppliers"
        
        # Check İKEL MT
        ikel = next((s for s in data if "İKEL" in s.get("vendor_name", "")), None)
        assert ikel is not None, "İKEL MT not found"
        assert ikel["supplier_type"] == "accessories"
        
        # Check Azər MDF
        mdf = next((s for s in data if "MDF" in s.get("vendor_name", "")), None)
        assert mdf is not None, "Azər MDF not found"
        assert mdf["supplier_type"] == "mdf_laminate"
        
        # Check Qafqaz Ağac
        wood = next((s for s in data if "Ağac" in s.get("vendor_name", "")), None)
        assert wood is not None, "Qafqaz Ağac not found"
        assert wood["supplier_type"] == "wood_timber"
        
        print(f"✓ Directory supplier returned {len(data)} suppliers with supplier_type populated")

    def test_directory_sex_returns_cutting_shops(self, api_client):
        """GET /api/directory/sex returns sex/CNC shops with services and prices"""
        response = api_client.get(f"{BASE_URL}/api/directory/sex")
        assert response.status_code == 200, f"Failed: {response.text}"
        data = response.json()
        assert len(data) >= 2, "Should have at least 2 seed sex shops"
        
        # Check Sabunçu CNC
        sabunchu = next((s for s in data if "Sabunçu" in s["name"]), None)
        assert sabunchu is not None, "Sabunçu CNC not found"
        assert "cutting" in sabunchu["services"], "Should have cutting service"
        assert len(sabunchu["services"]) > 0, "Should have at least one service"
        assert sabunchu["price_cutting_per_m"] is not None
        
        # Check Binəqədi
        binaqadi = next((s for s in data if "Binəqədi" in s["name"]), None)
        assert binaqadi is not None, "Binəqədi not found"
        assert len(binaqadi["services"]) > 0
        
        print(f"✓ Directory sex returned {len(data)} shops with services/prices")

    def test_directory_factory_returns_factories(self, api_client):
        """GET /api/directory/factory returns factories with capacity and certifications"""
        response = api_client.get(f"{BASE_URL}/api/directory/factory")
        assert response.status_code == 200, f"Failed: {response.text}"
        data = response.json()
        assert len(data) >= 2, "Should have at least 2 seed factories"
        
        # Check AzNav
        aznav = next((f for f in data if "AzNav" in f.get("vendor_name", "")), None)
        assert aznav is not None, "AzNav not found"
        assert aznav["capacity"] == "large"
        assert aznav["verified"] is True
        assert "ISO 9001" in aznav["certifications"]
        
        # Check Olimp
        olimp = next((f for f in data if "Olimp" in f.get("vendor_name", "")), None)
        assert olimp is not None, "Olimp not found"
        assert olimp["capacity"] == "medium"
        
        print(f"✓ Directory factory returned {len(data)} factories with capacity/certifications")

    def test_directory_designer_returns_designers(self, api_client):
        """GET /api/directory/designer returns designers with specialties"""
        response = api_client.get(f"{BASE_URL}/api/directory/designer")
        assert response.status_code == 200, f"Failed: {response.text}"
        data = response.json()
        assert len(data) >= 1, "Should have at least 1 seed designer"
        
        # Check Aytən
        ayten = next((d for d in data if "Aytən" in d["name"]), None)
        assert ayten is not None, "Aytən not found"
        assert len(ayten["specialties"]) > 0
        assert ayten["verified"] is True
        
        print(f"✓ Directory designer returned {len(data)} designers with specialties")

    def test_directory_technician_returns_technicians(self, api_client):
        """GET /api/directory/technician returns technicians with machine_expertise and visit_fee"""
        response = api_client.get(f"{BASE_URL}/api/directory/technician")
        assert response.status_code == 200, f"Failed: {response.text}"
        data = response.json()
        assert len(data) >= 2, "Should have at least 2 seed technicians"
        
        # Check Vüqar
        vugar = next((t for t in data if "Vüqar" in t["name"]), None)
        assert vugar is not None, "Vüqar not found"
        assert len(vugar["machine_expertise"]) > 0
        assert vugar["visit_fee"] is not None and vugar["visit_fee"] > 0
        
        # Check Nicat
        nicat = next((t for t in data if "Nicat" in t["name"]), None)
        assert nicat is not None, "Nicat not found"
        assert nicat["visit_fee"] is not None and nicat["visit_fee"] > 0
        
        print(f"✓ Directory technician returned {len(data)} technicians with machine_expertise/visit_fee")

    def test_directory_supplier_filter_by_supplier_type(self, api_client):
        """GET /api/directory/supplier?supplier_type=mdf_laminate filter works"""
        response = api_client.get(f"{BASE_URL}/api/directory/supplier", params={"supplier_type": "mdf_laminate"})
        assert response.status_code == 200, f"Failed: {response.text}"
        data = response.json()
        assert len(data) >= 1, "Should have at least 1 mdf_laminate supplier"
        for s in data:
            assert s["supplier_type"] == "mdf_laminate"
        print(f"✓ Supplier filter by supplier_type working ({len(data)} results)")

    def test_directory_supplier_search_filter(self, api_client):
        """GET /api/directory/supplier?search=İKEL filter works"""
        response = api_client.get(f"{BASE_URL}/api/directory/supplier", params={"search": "İKEL"})
        assert response.status_code == 200, f"Failed: {response.text}"
        data = response.json()
        assert len(data) >= 1, "Should find İKEL"
        ikel = next((s for s in data if "İKEL" in s.get("vendor_name", "")), None)
        assert ikel is not None
        print("✓ Supplier search filter working")

    def test_directory_invalid_role_returns_400(self, api_client):
        """GET /api/directory/invalid_role returns 400"""
        response = api_client.get(f"{BASE_URL}/api/directory/invalid_role")
        assert response.status_code == 400, "Should return 400 for invalid role"
        print("✓ Invalid role returns 400")


class TestProfileUpdate:
    """Test PUT /api/me/profile for updating role-specific fields"""

    def test_supplier_can_update_supplier_type(self, api_client):
        """Supplier can update supplier_type via PUT /api/me/profile"""
        # Login as ikel (supplier)
        login_resp = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": "ikel@mebelustasi.az",
            "password": "Demo123!"
        })
        assert login_resp.status_code == 200
        token = login_resp.json()["token"]
        
        # Update supplier_type
        update_resp = api_client.put(
            f"{BASE_URL}/api/me/profile",
            json={"supplier_type": "mdf_laminate"},
            headers={"Authorization": f"Bearer {token}"}
        )
        assert update_resp.status_code == 200, f"Failed: {update_resp.text}"
        data = update_resp.json()
        assert data["supplier_type"] == "mdf_laminate"
        
        # Revert back
        api_client.put(
            f"{BASE_URL}/api/me/profile",
            json={"supplier_type": "accessories"},
            headers={"Authorization": f"Bearer {token}"}
        )
        print("✓ Supplier can update supplier_type")

    def test_sex_can_update_services_and_prices(self, api_client):
        """Sex role can update services and price fields"""
        # Login as sex
        login_resp = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": "cnc-sabunchu@mebelustasi.az",
            "password": "Demo123!"
        })
        assert login_resp.status_code == 200
        token = login_resp.json()["token"]
        
        # Update services and prices
        update_resp = api_client.put(
            f"{BASE_URL}/api/me/profile",
            json={
                "services": ["cutting", "drilling"],
                "price_cutting_per_m": 0.60,
                "price_drilling_per_hole": 0.15
            },
            headers={"Authorization": f"Bearer {token}"}
        )
        assert update_resp.status_code == 200, f"Failed: {update_resp.text}"
        data = update_resp.json()
        assert "cutting" in data["services"]
        assert "drilling" in data["services"]
        assert data["price_cutting_per_m"] == 0.60
        print("✓ Sex can update services and prices")

    def test_technician_can_update_machine_expertise_and_visit_fee(self, api_client):
        """Technician can update machine_expertise and visit_fee"""
        # Login as technician
        login_resp = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": "tech-vugar@mebelustasi.az",
            "password": "Demo123!"
        })
        assert login_resp.status_code == 200
        token = login_resp.json()["token"]
        
        # Update fields
        update_resp = api_client.put(
            f"{BASE_URL}/api/me/profile",
            json={
                "machine_expertise": ["CNC", "Drilling", "Laser"],
                "visit_fee": 60.0
            },
            headers={"Authorization": f"Bearer {token}"}
        )
        assert update_resp.status_code == 200, f"Failed: {update_resp.text}"
        data = update_resp.json()
        assert "Laser" in data["machine_expertise"]
        assert data["visit_fee"] == 60.0
        print("✓ Technician can update machine_expertise and visit_fee")

    def test_factory_can_update_capacity_and_certifications(self, api_client):
        """Factory can update capacity and certifications"""
        # Login as factory
        login_resp = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": "aznav-factory@mebelustasi.az",
            "password": "Demo123!"
        })
        assert login_resp.status_code == 200
        token = login_resp.json()["token"]
        
        # Update fields
        update_resp = api_client.put(
            f"{BASE_URL}/api/me/profile",
            json={
                "capacity": "large",
                "certifications": ["ISO 9001", "FSC", "CE"]
            },
            headers={"Authorization": f"Bearer {token}"}
        )
        assert update_resp.status_code == 200, f"Failed: {update_resp.text}"
        data = update_resp.json()
        assert data["capacity"] == "large"
        assert "CE" in data["certifications"]
        print("✓ Factory can update capacity and certifications")


class TestSupplierProductCRUD:
    """Test supplier role can now POST /api/products (previously only vendor)"""

    def test_supplier_can_create_product(self, api_client):
        """Login as supplier (ikel), POST /api/products should succeed"""
        # Login as ikel (supplier)
        login_resp = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": "ikel@mebelustasi.az",
            "password": "Demo123!"
        })
        assert login_resp.status_code == 200
        token = login_resp.json()["token"]
        
        # Create product
        create_resp = api_client.post(
            f"{BASE_URL}/api/products",
            json={
                "name": "TEST_Supplier Product",
                "category": "Test",
                "brand": "İKEL MT",
                "sku": "TEST-SUP-001",
                "unit_price": 10.0,
                "stock": 100
            },
            headers={"Authorization": f"Bearer {token}"}
        )
        assert create_resp.status_code == 200, f"Failed: {create_resp.text}"
        data = create_resp.json()
        assert data["name"] == "TEST_Supplier Product"
        assert data["vendor_name"] == "İKEL MT"
        print("✓ Supplier role can create products")


class TestSupplierOrdersAccess:
    """Test supplier can GET /api/orders and see their vendor_id orders"""

    def test_supplier_can_see_their_orders(self, api_client):
        """Login as supplier, GET /api/orders should return orders where vendor_id matches"""
        # Login as ikel (supplier)
        login_resp = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": "ikel@mebelustasi.az",
            "password": "Demo123!"
        })
        assert login_resp.status_code == 200
        token = login_resp.json()["token"]
        user_id = login_resp.json()["user"]["id"]
        
        # Get orders
        orders_resp = api_client.get(
            f"{BASE_URL}/api/orders",
            headers={"Authorization": f"Bearer {token}"}
        )
        assert orders_resp.status_code == 200, f"Failed: {orders_resp.text}"
        data = orders_resp.json()
        # All orders should have vendor_id matching user_id
        for order in data:
            assert order["vendor_id"] == user_id, "Supplier should only see their own orders"
        print(f"✓ Supplier can see their orders ({len(data)} orders)")


class TestRegressionMVPFlows:
    """Regression tests - ensure existing MVP flows still work"""

    def test_products_endpoint_still_works(self, api_client):
        """GET /api/products still works"""
        response = api_client.get(f"{BASE_URL}/api/products")
        assert response.status_code == 200
        data = response.json()
        assert len(data) > 0
        print(f"✓ Products endpoint working ({len(data)} products)")

    def test_masters_endpoint_still_works(self, api_client):
        """GET /api/masters still works"""
        response = api_client.get(f"{BASE_URL}/api/masters")
        assert response.status_code == 200
        data = response.json()
        assert len(data) >= 3
        print(f"✓ Masters endpoint working ({len(data)} masters)")

    def test_checkout_flow_still_works(self, api_client):
        """POST /api/orders/checkout still works end-to-end"""
        # Login as customer
        login_resp = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": "customer@mebelustasi.az",
            "password": "Demo123!"
        })
        assert login_resp.status_code == 200
        token = login_resp.json()["token"]
        
        # Get a product
        products_resp = api_client.get(f"{BASE_URL}/api/products", params={"limit": 1})
        products = products_resp.json()
        assert len(products) > 0
        product_id = products[0]["id"]
        
        # Checkout
        checkout_resp = api_client.post(
            f"{BASE_URL}/api/orders/checkout",
            json={
                "items": [{"product_id": product_id, "quantity": 1}],
                "shipping_address": "Test Address",
                "shipping_city": "Bakı",
                "phone": "+994501234567"
            },
            headers={"Authorization": f"Bearer {token}"}
        )
        assert checkout_resp.status_code == 200, f"Failed: {checkout_resp.text}"
        data = checkout_resp.json()
        assert "master_order_id" in data
        assert len(data["orders"]) > 0
        print("✓ Checkout flow working (regression test passed)")
