import pytest
import requests
import os

@pytest.fixture(scope="session")
def base_url():
    """Get backend URL from environment"""
    url = os.environ.get('EXPO_PUBLIC_BACKEND_URL')
    if not url:
        pytest.fail("EXPO_PUBLIC_BACKEND_URL not set in environment")
    return url.rstrip('/')

@pytest.fixture(scope="session")
def api_client():
    """Shared requests session"""
    session = requests.Session()
    session.headers.update({"Content-Type": "application/json"})
    return session

@pytest.fixture(scope="session")
def demo_credentials():
    """Demo account credentials"""
    return {
        "customer": {"email": "customer@mebelustasi.az", "password": "Demo123!"},
        "master": {"email": "elmar@mebelustasi.az", "password": "Demo123!"},
        "vendor_ikel": {"email": "ikel@mebelustasi.az", "password": "Demo123!"},
        "vendor_baku": {"email": "baku@mebelustasi.az", "password": "Demo123!"},
        "admin": {"email": "admin@mebelustasi.az", "password": "Admin123!"},
    }

@pytest.fixture(scope="session")
def customer_token(base_url, api_client, demo_credentials):
    """Get customer auth token"""
    resp = api_client.post(f"{base_url}/api/auth/login", json=demo_credentials["customer"])
    if resp.status_code != 200:
        pytest.skip(f"Customer login failed: {resp.text}")
    return resp.json()["token"]

@pytest.fixture(scope="session")
def master_token(base_url, api_client, demo_credentials):
    """Get master auth token"""
    resp = api_client.post(f"{base_url}/api/auth/login", json=demo_credentials["master"])
    if resp.status_code != 200:
        pytest.skip(f"Master login failed: {resp.text}")
    return resp.json()["token"]

@pytest.fixture(scope="session")
def vendor_ikel_token(base_url, api_client, demo_credentials):
    """Get İKEL MT vendor auth token"""
    resp = api_client.post(f"{base_url}/api/auth/login", json=demo_credentials["vendor_ikel"])
    if resp.status_code != 200:
        pytest.skip(f"Vendor login failed: {resp.text}")
    return resp.json()["token"]

@pytest.fixture(scope="session")
def vendor_baku_token(base_url, api_client, demo_credentials):
    """Get Bakı Hardware vendor auth token"""
    resp = api_client.post(f"{base_url}/api/auth/login", json=demo_credentials["vendor_baku"])
    if resp.status_code != 200:
        pytest.skip(f"Vendor login failed: {resp.text}")
    return resp.json()["token"]
