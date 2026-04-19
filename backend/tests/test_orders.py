"""Test order endpoints: multi-vendor checkout, list, status updates"""
import pytest

class TestOrders:
    """Order and checkout API tests"""

    def test_checkout_single_vendor(self, base_url, api_client, customer_token):
        """Test checkout with items from one vendor"""
        headers = {"Authorization": f"Bearer {customer_token}"}
        
        # Get İKEL MT products
        products_resp = api_client.get(f"{base_url}/api/products", params={"brand": "İKEL MT", "limit": 2})
        products = products_resp.json()
        assert len(products) >= 2
        
        payload = {
            "items": [
                {"product_id": products[0]["id"], "quantity": 2},
                {"product_id": products[1]["id"], "quantity": 1}
            ],
            "shipping_address": "TEST_28 May küçəsi 12",
            "shipping_city": "Bakı",
            "phone": "+994501234567",
            "notes": "TEST_Single vendor order"
        }
        
        resp = api_client.post(f"{base_url}/api/orders/checkout", json=payload, headers=headers)
        assert resp.status_code == 200, f"Checkout failed: {resp.text}"
        
        data = resp.json()
        assert "master_order_id" in data
        assert "orders" in data
        assert "message" in data
        assert len(data["orders"]) == 1, "Should create 1 order for single vendor"
        
        order = data["orders"][0]
        assert order["vendor_name"] == "İKEL MT"
        assert order["status"] == "pending"
        assert len(order["items"]) == 2
        assert order["shipping_address"] == payload["shipping_address"]

    def test_checkout_multi_vendor(self, base_url, api_client, customer_token):
        """Test multi-vendor checkout: items from 2 different vendors"""
        headers = {"Authorization": f"Bearer {customer_token}"}
        
        # Get products from İKEL MT
        ikel_resp = api_client.get(f"{base_url}/api/products", params={"brand": "İKEL MT", "limit": 1})
        ikel_products = ikel_resp.json()
        assert len(ikel_products) >= 1
        
        # Get products from other vendors (not İKEL MT)
        all_resp = api_client.get(f"{base_url}/api/products", params={"limit": 20})
        all_products = all_resp.json()
        other_products = [p for p in all_products if p["brand"].upper() not in ["İKEL MT", "IKEL MT"]]
        assert len(other_products) >= 1, "Should have products from other vendors"
        
        payload = {
            "items": [
                {"product_id": ikel_products[0]["id"], "quantity": 3},
                {"product_id": other_products[0]["id"], "quantity": 5}
            ],
            "shipping_address": "TEST_Nərimanov prospekti 45",
            "shipping_city": "Bakı",
            "phone": "+994501234567",
            "notes": "TEST_Multi-vendor order"
        }
        
        resp = api_client.post(f"{base_url}/api/orders/checkout", json=payload, headers=headers)
        assert resp.status_code == 200, f"Multi-vendor checkout failed: {resp.text}"
        
        data = resp.json()
        assert "master_order_id" in data
        assert "orders" in data
        assert len(data["orders"]) == 2, "Should create 2 orders for 2 vendors"
        
        # Verify both orders share same master_order_id
        master_id = data["master_order_id"]
        for order in data["orders"]:
            assert order["master_order_id"] == master_id
            assert order["status"] == "pending"
        
        # Verify different vendors
        vendor_names = [o["vendor_name"] for o in data["orders"]]
        assert len(set(vendor_names)) == 2, "Should have 2 different vendors"
        
        # Verify message mentions split count
        assert "2 mağaza" in data["message"] or "2" in data["message"]

    def test_checkout_stock_decrement(self, base_url, api_client, customer_token):
        """Test that checkout decrements product stock"""
        headers = {"Authorization": f"Bearer {customer_token}"}
        
        # Get a product with stock
        products_resp = api_client.get(f"{base_url}/api/products", params={"limit": 1})
        product = products_resp.json()[0]
        initial_stock = product["stock"]
        
        payload = {
            "items": [{"product_id": product["id"], "quantity": 2}],
            "shipping_address": "TEST_Address",
            "shipping_city": "Bakı",
            "phone": "+994501234567"
        }
        
        resp = api_client.post(f"{base_url}/api/orders/checkout", json=payload, headers=headers)
        assert resp.status_code == 200
        
        # Check stock was decremented
        updated_resp = api_client.get(f"{base_url}/api/products/{product['id']}")
        updated_product = updated_resp.json()
        assert updated_product["stock"] == initial_stock - 2, "Stock should be decremented"

    def test_checkout_insufficient_stock(self, base_url, api_client, customer_token):
        """Test checkout fails with insufficient stock"""
        headers = {"Authorization": f"Bearer {customer_token}"}
        
        # Get a product
        products_resp = api_client.get(f"{base_url}/api/products", params={"limit": 1})
        product = products_resp.json()[0]
        
        payload = {
            "items": [{"product_id": product["id"], "quantity": 999999}],
            "shipping_address": "TEST_Address",
            "shipping_city": "Bakı",
            "phone": "+994501234567"
        }
        
        resp = api_client.post(f"{base_url}/api/orders/checkout", json=payload, headers=headers)
        assert resp.status_code == 400, "Should reject order with insufficient stock"

    def test_checkout_empty_cart(self, base_url, api_client, customer_token):
        """Test checkout with empty cart"""
        headers = {"Authorization": f"Bearer {customer_token}"}
        payload = {
            "items": [],
            "shipping_address": "TEST_Address",
            "shipping_city": "Bakı",
            "phone": "+994501234567"
        }
        
        resp = api_client.post(f"{base_url}/api/orders/checkout", json=payload, headers=headers)
        assert resp.status_code == 400, "Should reject empty cart"

    def test_list_orders_as_customer(self, base_url, api_client, customer_token):
        """Test GET /api/orders as customer (sees own orders)"""
        headers = {"Authorization": f"Bearer {customer_token}"}
        resp = api_client.get(f"{base_url}/api/orders", headers=headers)
        assert resp.status_code == 200
        
        orders = resp.json()
        assert isinstance(orders, list)
        # All orders should belong to this customer
        for order in orders:
            assert order["customer_id"] is not None

    def test_list_orders_as_vendor(self, base_url, api_client, vendor_ikel_token):
        """Test GET /api/orders as vendor (sees incoming orders)"""
        headers = {"Authorization": f"Bearer {vendor_ikel_token}"}
        resp = api_client.get(f"{base_url}/api/orders", headers=headers)
        assert resp.status_code == 200
        
        orders = resp.json()
        assert isinstance(orders, list)
        # All orders should be for this vendor
        for order in orders:
            assert order["vendor_name"] == "İKEL MT"

    def test_get_order_by_id(self, base_url, api_client, customer_token):
        """Test GET /api/orders/{id}"""
        headers = {"Authorization": f"Bearer {customer_token}"}
        
        # Get orders list
        list_resp = api_client.get(f"{base_url}/api/orders", headers=headers)
        orders = list_resp.json()
        if len(orders) == 0:
            pytest.skip("No orders to test")
        
        order_id = orders[0]["id"]
        resp = api_client.get(f"{base_url}/api/orders/{order_id}", headers=headers)
        assert resp.status_code == 200
        
        order = resp.json()
        assert order["id"] == order_id

    def test_update_order_status_as_vendor(self, base_url, api_client, customer_token, vendor_ikel_token):
        """Test PATCH /api/orders/{id}/status as vendor"""
        customer_headers = {"Authorization": f"Bearer {customer_token}"}
        vendor_headers = {"Authorization": f"Bearer {vendor_ikel_token}"}
        
        # Create order first
        products_resp = api_client.get(f"{base_url}/api/products", params={"brand": "İKEL MT", "limit": 1})
        product = products_resp.json()[0]
        
        checkout_payload = {
            "items": [{"product_id": product["id"], "quantity": 1}],
            "shipping_address": "TEST_Status update test",
            "shipping_city": "Bakı",
            "phone": "+994501234567"
        }
        checkout_resp = api_client.post(f"{base_url}/api/orders/checkout", json=checkout_payload, headers=customer_headers)
        order_id = checkout_resp.json()["orders"][0]["id"]
        
        # Update status as vendor: pending -> confirmed
        update_resp = api_client.patch(
            f"{base_url}/api/orders/{order_id}/status",
            params={"status": "confirmed"},
            headers=vendor_headers
        )
        assert update_resp.status_code == 200, f"Status update failed: {update_resp.text}"
        
        data = update_resp.json()
        assert data["status"] == "confirmed"
        
        # Verify persistence
        get_resp = api_client.get(f"{base_url}/api/orders/{order_id}", headers=vendor_headers)
        assert get_resp.json()["status"] == "confirmed"

    def test_update_order_status_as_customer_fails(self, base_url, api_client, customer_token):
        """Test customer cannot update order status"""
        headers = {"Authorization": f"Bearer {customer_token}"}
        
        # Get an order
        list_resp = api_client.get(f"{base_url}/api/orders", headers=headers)
        orders = list_resp.json()
        if len(orders) == 0:
            pytest.skip("No orders to test")
        
        order_id = orders[0]["id"]
        resp = api_client.patch(
            f"{base_url}/api/orders/{order_id}/status",
            params={"status": "shipped"},
            headers=headers
        )
        assert resp.status_code == 403, "Customer should not be able to update order status"
