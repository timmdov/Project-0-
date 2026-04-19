"""Test master endpoints: list, detail, profile update"""
import pytest

class TestMasters:
    """Master API tests"""

    def test_list_masters(self, base_url, api_client):
        """Test GET /api/masters"""
        resp = api_client.get(f"{base_url}/api/masters")
        assert resp.status_code == 200
        
        masters = resp.json()
        assert isinstance(masters, list)
        assert len(masters) >= 3, "Should have at least 3 seeded masters"
        
        # Check first is verified (sorted by verified, rating)
        first = masters[0]
        assert first["role"] == "master"
        assert "rating" in first
        assert "specialties" in first

    def test_search_masters(self, base_url, api_client):
        """Test search masters by name/specialty"""
        resp = api_client.get(f"{base_url}/api/masters", params={"search": "Mətbəx"})
        assert resp.status_code == 200
        
        masters = resp.json()
        assert len(masters) > 0, "Should find masters with Mətbəx specialty"

    def test_filter_masters_by_city(self, base_url, api_client):
        """Test filter masters by city"""
        resp = api_client.get(f"{base_url}/api/masters", params={"city": "Bakı"})
        assert resp.status_code == 200
        
        masters = resp.json()
        assert len(masters) > 0
        for m in masters:
            assert m["city"] == "Bakı"

    def test_get_master_by_id(self, base_url, api_client):
        """Test GET /api/masters/{id}"""
        # Get first master
        list_resp = api_client.get(f"{base_url}/api/masters")
        masters = list_resp.json()
        assert len(masters) > 0
        
        master_id = masters[0]["id"]
        resp = api_client.get(f"{base_url}/api/masters/{master_id}")
        assert resp.status_code == 200
        
        master = resp.json()
        assert master["id"] == master_id
        assert master["role"] == "master"
        assert "bio" in master
        assert "portfolio" in master
        assert "password_hash" not in master

    def test_get_master_not_found(self, base_url, api_client):
        """Test GET non-existent master"""
        resp = api_client.get(f"{base_url}/api/masters/nonexistent-id")
        assert resp.status_code == 404

    def test_update_master_profile(self, base_url, api_client, master_token):
        """Test PUT /api/masters/me"""
        headers = {"Authorization": f"Bearer {master_token}"}
        payload = {
            "bio": "TEST_Updated bio for testing",
            "specialties": ["Mətbəx", "Qarderob", "TEST_Specialty"],
            "phone": "+994501111111"
        }
        resp = api_client.put(f"{base_url}/api/masters/me", json=payload, headers=headers)
        assert resp.status_code == 200, f"Failed: {resp.text}"
        
        master = resp.json()
        assert master["bio"] == payload["bio"]
        assert "TEST_Specialty" in master["specialties"]
        assert master["phone"] == "+994501111111"
        
        # Verify persistence via GET /me
        me_resp = api_client.get(f"{base_url}/api/auth/me", headers=headers)
        assert me_resp.json()["bio"] == payload["bio"]

    def test_update_master_portfolio(self, base_url, api_client, master_token):
        """Test updating portfolio with image URLs"""
        headers = {"Authorization": f"Bearer {master_token}"}
        payload = {
            "portfolio": [
                "https://example.com/img1.jpg",
                "https://example.com/img2.jpg",
                "https://example.com/img3.jpg"
            ]
        }
        resp = api_client.put(f"{base_url}/api/masters/me", json=payload, headers=headers)
        assert resp.status_code == 200
        
        master = resp.json()
        assert len(master["portfolio"]) == 3
        assert "https://example.com/img1.jpg" in master["portfolio"]

    def test_update_master_as_customer_fails(self, base_url, api_client, customer_token):
        """Test PUT /api/masters/me as customer (should fail)"""
        headers = {"Authorization": f"Bearer {customer_token}"}
        payload = {"bio": "Should not work"}
        resp = api_client.put(f"{base_url}/api/masters/me", json=payload, headers=headers)
        assert resp.status_code == 403, "Customer should not be able to update master profile"
