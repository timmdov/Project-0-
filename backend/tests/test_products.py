"""Test product endpoints: list, filters, CRUD, categories, pinning"""
import pytest
import uuid

class TestProducts:
    """Product API tests"""

    def test_list_products(self, base_url, api_client):
        """Test GET /api/products"""
        resp = api_client.get(f"{base_url}/api/products")
        assert resp.status_code == 200, f"Failed: {resp.text}"
        
        products = resp.json()
        assert isinstance(products, list)
        assert len(products) > 0, "Should have seeded products"
        
        # Check first product is pinned (İKEL MT)
        first = products[0]
        assert first["pinned"] == True, "First product should be pinned"
        assert first["brand"].upper() in ["İKEL MT", "IKEL MT"], "First should be İKEL MT"

    def test_filter_by_brand_ikel(self, base_url, api_client):
        """Test brand filter returns İKEL MT products first"""
        resp = api_client.get(f"{base_url}/api/products", params={"brand": "İKEL MT"})
        assert resp.status_code == 200
        
        products = resp.json()
        assert len(products) > 0, "Should have İKEL MT products"
        for p in products:
            assert p["brand"].upper() in ["İKEL MT", "IKEL MT"]
            assert p["pinned"] == True, "All İKEL MT products should be pinned"

    def test_filter_by_category(self, base_url, api_client):
        """Test category filter"""
        resp = api_client.get(f"{base_url}/api/products", params={"category": "Menteşələr"})
        assert resp.status_code == 200
        
        products = resp.json()
        assert len(products) > 0
        for p in products:
            assert p["category"] == "Menteşələr"

    def test_filter_by_price_range(self, base_url, api_client):
        """Test min/max price filters"""
        resp = api_client.get(f"{base_url}/api/products", params={"min_price": 5.0, "max_price": 20.0})
        assert resp.status_code == 200
        
        products = resp.json()
        for p in products:
            assert 5.0 <= p["unit_price"] <= 20.0

    def test_search_products(self, base_url, api_client):
        """Test search by name/brand/sku"""
        resp = api_client.get(f"{base_url}/api/products", params={"search": "menteş"})
        assert resp.status_code == 200
        
        products = resp.json()
        assert len(products) > 0, "Should find products matching 'menteş'"

    def test_get_categories(self, base_url, api_client):
        """Test GET /api/products/categories"""
        resp = api_client.get(f"{base_url}/api/products/categories")
        assert resp.status_code == 200
        
        data = resp.json()
        assert "categories" in data
        assert "brands" in data
        assert isinstance(data["categories"], list)
        assert isinstance(data["brands"], list)
        assert "İKEL MT" in data["brands"] or "IKEL MT" in data["brands"]

    def test_get_product_by_id(self, base_url, api_client):
        """Test GET /api/products/{id}"""
        # Get first product
        list_resp = api_client.get(f"{base_url}/api/products", params={"limit": 1})
        products = list_resp.json()
        assert len(products) > 0
        
        product_id = products[0]["id"]
        resp = api_client.get(f"{base_url}/api/products/{product_id}")
        assert resp.status_code == 200
        
        product = resp.json()
        assert product["id"] == product_id
        assert "name" in product
        assert "vendor_name" in product

    def test_get_product_not_found(self, base_url, api_client):
        """Test GET non-existent product"""
        resp = api_client.get(f"{base_url}/api/products/nonexistent-id")
        assert resp.status_code == 404

    def test_create_product_as_vendor(self, base_url, api_client, vendor_ikel_token):
        """Test POST /api/products as vendor"""
        headers = {"Authorization": f"Bearer {vendor_ikel_token}"}
        payload = {
            "name": f"TEST_Product_{uuid.uuid4().hex[:6]}",
            "category": "Test Category",
            "brand": "İKEL MT",
            "sku": f"TEST-{uuid.uuid4().hex[:6]}",
            "unit_price": 15.50,
            "stock": 100,
            "description": "Test product"
        }
        resp = api_client.post(f"{base_url}/api/products", json=payload, headers=headers)
        assert resp.status_code == 200, f"Failed: {resp.text}"
        
        product = resp.json()
        assert product["name"] == payload["name"]
        assert product["brand"] == "İKEL MT"
        assert product["pinned"] == True, "İKEL MT products should be auto-pinned"
        
        # Verify persistence
        get_resp = api_client.get(f"{base_url}/api/products/{product['id']}")
        assert get_resp.status_code == 200

    def test_create_product_as_customer_fails(self, base_url, api_client, customer_token):
        """Test POST /api/products as customer (should fail)"""
        headers = {"Authorization": f"Bearer {customer_token}"}
        payload = {
            "name": "Test",
            "category": "Test",
            "brand": "Test",
            "sku": "TEST-001",
            "unit_price": 10.0,
            "stock": 10
        }
        resp = api_client.post(f"{base_url}/api/products", json=payload, headers=headers)
        assert resp.status_code == 403, "Customer should not be able to create products"

    def test_update_product_as_owner(self, base_url, api_client, vendor_ikel_token):
        """Test PUT /api/products/{id} as product owner"""
        headers = {"Authorization": f"Bearer {vendor_ikel_token}"}
        
        # Create product first
        create_payload = {
            "name": f"TEST_ToUpdate_{uuid.uuid4().hex[:6]}",
            "category": "Test",
            "brand": "İKEL MT",
            "sku": f"TEST-{uuid.uuid4().hex[:6]}",
            "unit_price": 20.0,
            "stock": 50
        }
        create_resp = api_client.post(f"{base_url}/api/products", json=create_payload, headers=headers)
        assert create_resp.status_code == 200
        product_id = create_resp.json()["id"]
        
        # Update it
        update_payload = {"unit_price": 25.0, "stock": 75}
        update_resp = api_client.put(f"{base_url}/api/products/{product_id}", json=update_payload, headers=headers)
        assert update_resp.status_code == 200
        
        updated = update_resp.json()
        assert updated["unit_price"] == 25.0
        assert updated["stock"] == 75
        
        # Verify persistence
        get_resp = api_client.get(f"{base_url}/api/products/{product_id}")
        assert get_resp.json()["unit_price"] == 25.0

    def test_update_product_wrong_vendor_fails(self, base_url, api_client, vendor_ikel_token, vendor_baku_token):
        """Test PUT /api/products/{id} by different vendor (should fail)"""
        ikel_headers = {"Authorization": f"Bearer {vendor_ikel_token}"}
        baku_headers = {"Authorization": f"Bearer {vendor_baku_token}"}
        
        # Create product as İKEL
        create_payload = {
            "name": f"TEST_IkelOnly_{uuid.uuid4().hex[:6]}",
            "category": "Test",
            "brand": "İKEL MT",
            "sku": f"TEST-{uuid.uuid4().hex[:6]}",
            "unit_price": 30.0,
            "stock": 10
        }
        create_resp = api_client.post(f"{base_url}/api/products", json=create_payload, headers=ikel_headers)
        product_id = create_resp.json()["id"]
        
        # Try to update as Bakı Hardware
        update_resp = api_client.put(f"{base_url}/api/products/{product_id}", json={"stock": 999}, headers=baku_headers)
        assert update_resp.status_code == 403, "Different vendor should not be able to update"

    def test_delete_product_as_owner(self, base_url, api_client, vendor_ikel_token):
        """Test DELETE /api/products/{id} as owner"""
        headers = {"Authorization": f"Bearer {vendor_ikel_token}"}
        
        # Create product
        create_payload = {
            "name": f"TEST_ToDelete_{uuid.uuid4().hex[:6]}",
            "category": "Test",
            "brand": "İKEL MT",
            "sku": f"TEST-{uuid.uuid4().hex[:6]}",
            "unit_price": 10.0,
            "stock": 5
        }
        create_resp = api_client.post(f"{base_url}/api/products", json=create_payload, headers=headers)
        product_id = create_resp.json()["id"]
        
        # Delete it
        delete_resp = api_client.delete(f"{base_url}/api/products/{product_id}", headers=headers)
        assert delete_resp.status_code == 200
        
        # Verify deletion
        get_resp = api_client.get(f"{base_url}/api/products/{product_id}")
        assert get_resp.status_code == 404

    def test_delete_product_wrong_vendor_fails(self, base_url, api_client, vendor_ikel_token, vendor_baku_token):
        """Test DELETE by different vendor (should fail)"""
        ikel_headers = {"Authorization": f"Bearer {vendor_ikel_token}"}
        baku_headers = {"Authorization": f"Bearer {vendor_baku_token}"}
        
        # Create as İKEL
        create_payload = {
            "name": f"TEST_NoDelete_{uuid.uuid4().hex[:6]}",
            "category": "Test",
            "brand": "İKEL MT",
            "sku": f"TEST-{uuid.uuid4().hex[:6]}",
            "unit_price": 10.0,
            "stock": 5
        }
        create_resp = api_client.post(f"{base_url}/api/products", json=create_payload, headers=ikel_headers)
        product_id = create_resp.json()["id"]
        
        # Try to delete as Bakı
        delete_resp = api_client.delete(f"{base_url}/api/products/{product_id}", headers=baku_headers)
        assert delete_resp.status_code == 403
