"""Test authentication endpoints: register, login, me"""
import pytest
import uuid

class TestAuth:
    """Authentication flow tests"""

    def test_register_customer(self, base_url, api_client):
        """Test customer registration"""
        email = f"TEST_customer_{uuid.uuid4().hex[:8]}@test.az"
        payload = {
            "name": "Test Customer",
            "email": email,
            "password": "Test123!",
            "role": "customer",
            "city": "Bakı"
        }
        resp = api_client.post(f"{base_url}/api/auth/register", json=payload)
        assert resp.status_code == 200, f"Registration failed: {resp.text}"
        
        data = resp.json()
        assert "token" in data, "Token missing in response"
        assert "user" in data, "User missing in response"
        assert data["user"]["email"] == email.lower()
        assert data["user"]["role"] == "customer"
        assert data["user"]["city"] == "Bakı"

    def test_register_master(self, base_url, api_client):
        """Test master registration"""
        email = f"TEST_master_{uuid.uuid4().hex[:8]}@test.az"
        payload = {
            "name": "Test Master",
            "email": email,
            "password": "Test123!",
            "role": "master",
            "city": "Sumqayıt",
            "phone": "+994501234567"
        }
        resp = api_client.post(f"{base_url}/api/auth/register", json=payload)
        assert resp.status_code == 200, f"Registration failed: {resp.text}"
        
        data = resp.json()
        assert data["user"]["role"] == "master"
        assert data["user"]["phone"] == "+994501234567"

    def test_register_vendor(self, base_url, api_client):
        """Test vendor registration"""
        email = f"TEST_vendor_{uuid.uuid4().hex[:8]}@test.az"
        payload = {
            "name": "Test Vendor Store",
            "email": email,
            "password": "Test123!",
            "role": "vendor",
            "city": "Bakı"
        }
        resp = api_client.post(f"{base_url}/api/auth/register", json=payload)
        assert resp.status_code == 200, f"Registration failed: {resp.text}"
        
        data = resp.json()
        assert data["user"]["role"] == "vendor"
        assert data["user"]["vendor_name"] == "Test Vendor Store"

    def test_register_duplicate_email(self, base_url, api_client):
        """Test duplicate email rejection"""
        payload = {
            "name": "Duplicate",
            "email": "customer@mebelustasi.az",
            "password": "Test123!",
            "role": "customer"
        }
        resp = api_client.post(f"{base_url}/api/auth/register", json=payload)
        assert resp.status_code == 400, "Should reject duplicate email"

    def test_login_customer(self, base_url, api_client, demo_credentials):
        """Test customer login"""
        resp = api_client.post(f"{base_url}/api/auth/login", json=demo_credentials["customer"])
        assert resp.status_code == 200, f"Login failed: {resp.text}"
        
        data = resp.json()
        assert "token" in data
        assert "user" in data
        assert data["user"]["email"] == demo_credentials["customer"]["email"]
        assert data["user"]["role"] == "customer"

    def test_login_master(self, base_url, api_client, demo_credentials):
        """Test master login"""
        resp = api_client.post(f"{base_url}/api/auth/login", json=demo_credentials["master"])
        assert resp.status_code == 200, f"Login failed: {resp.text}"
        
        data = resp.json()
        assert data["user"]["role"] == "master"
        assert data["user"]["verified"] == True

    def test_login_vendor(self, base_url, api_client, demo_credentials):
        """Test vendor login"""
        resp = api_client.post(f"{base_url}/api/auth/login", json=demo_credentials["vendor_ikel"])
        assert resp.status_code == 200, f"Login failed: {resp.text}"
        
        data = resp.json()
        assert data["user"]["role"] == "vendor"
        assert data["user"]["vendor_name"] == "İKEL MT"

    def test_login_invalid_credentials(self, base_url, api_client):
        """Test login with wrong password"""
        payload = {"email": "customer@mebelustasi.az", "password": "WrongPassword123!"}
        resp = api_client.post(f"{base_url}/api/auth/login", json=payload)
        assert resp.status_code == 401, "Should reject invalid credentials"

    def test_get_me_with_token(self, base_url, api_client, customer_token):
        """Test GET /api/auth/me with valid token"""
        headers = {"Authorization": f"Bearer {customer_token}"}
        resp = api_client.get(f"{base_url}/api/auth/me", headers=headers)
        assert resp.status_code == 200, f"GET /me failed: {resp.text}"
        
        data = resp.json()
        assert data["email"] == "customer@mebelustasi.az"
        assert data["role"] == "customer"
        assert "password_hash" not in data, "Password hash should not be exposed"

    def test_get_me_without_token(self, base_url, api_client):
        """Test GET /api/auth/me without token"""
        resp = api_client.get(f"{base_url}/api/auth/me")
        assert resp.status_code == 401, "Should require authentication"
