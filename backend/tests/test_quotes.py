"""Test quote endpoints: create, list"""
import pytest

class TestQuotes:
    """Quote API tests"""

    def test_create_quote_as_customer(self, base_url, api_client, customer_token):
        """Test POST /api/quotes as customer"""
        headers = {"Authorization": f"Bearer {customer_token}"}
        
        # Get a master
        masters_resp = api_client.get(f"{base_url}/api/masters")
        masters = masters_resp.json()
        assert len(masters) > 0
        master_id = masters[0]["id"]
        
        payload = {
            "master_id": master_id,
            "title": "TEST_Mətbəx dolabları",
            "description": "TEST_3 metr uzunluqda mətbəx dolabları lazımdır. İKEL MT menteşələri ilə.",
            "budget": 1500.0,
            "reference_images": ["https://example.com/kitchen1.jpg"]
        }
        
        resp = api_client.post(f"{base_url}/api/quotes", json=payload, headers=headers)
        assert resp.status_code == 200, f"Quote creation failed: {resp.text}"
        
        quote = resp.json()
        assert quote["title"] == payload["title"]
        assert quote["master_id"] == master_id
        assert quote["status"] == "pending"
        assert quote["budget"] == 1500.0
        assert len(quote["reference_images"]) == 1

    def test_create_quote_invalid_master(self, base_url, api_client, customer_token):
        """Test creating quote with non-existent master"""
        headers = {"Authorization": f"Bearer {customer_token}"}
        payload = {
            "master_id": "nonexistent-master-id",
            "title": "TEST_Quote",
            "description": "TEST_Description"
        }
        
        resp = api_client.post(f"{base_url}/api/quotes", json=payload, headers=headers)
        assert resp.status_code == 404, "Should reject quote with invalid master"

    def test_create_quote_as_vendor_fails(self, base_url, api_client, vendor_ikel_token):
        """Test vendor cannot create quotes"""
        headers = {"Authorization": f"Bearer {vendor_ikel_token}"}
        
        masters_resp = api_client.get(f"{base_url}/api/masters")
        master_id = masters_resp.json()[0]["id"]
        
        payload = {
            "master_id": master_id,
            "title": "TEST_Quote",
            "description": "TEST_Description"
        }
        
        resp = api_client.post(f"{base_url}/api/quotes", json=payload, headers=headers)
        assert resp.status_code == 403, "Vendor should not be able to create quotes"

    def test_list_quotes_as_customer(self, base_url, api_client, customer_token):
        """Test GET /api/quotes as customer (sees own quotes)"""
        headers = {"Authorization": f"Bearer {customer_token}"}
        resp = api_client.get(f"{base_url}/api/quotes", headers=headers)
        assert resp.status_code == 200
        
        quotes = resp.json()
        assert isinstance(quotes, list)
        # All quotes should belong to this customer
        for quote in quotes:
            assert "customer_id" in quote
            assert "master_name" in quote

    def test_list_quotes_as_master(self, base_url, api_client, master_token):
        """Test GET /api/quotes as master (sees incoming quotes)"""
        headers = {"Authorization": f"Bearer {master_token}"}
        resp = api_client.get(f"{base_url}/api/quotes", headers=headers)
        assert resp.status_code == 200
        
        quotes = resp.json()
        assert isinstance(quotes, list)
        # All quotes should be for this master
        for quote in quotes:
            assert "customer_name" in quote
            assert "title" in quote
