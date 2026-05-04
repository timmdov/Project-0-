"""
Mobilio Phase 4 backend tests:
  1) Vendor Product CRUD (/api/vendor/products)
  2) Master Ranking & Badges (/api/masters/{id}/ranking)
  3) Light regression on prior endpoints
"""
import os
import sys
import json
import uuid
from typing import Optional
import requests

BASE = "https://mebel-marketplace-1.preview.emergentagent.com/api"
PASSWORD = "Demo123!"

USERS = {
    "supplier_ikel": "ikel@mebelustasi.az",
    "supplier_mdf": "mdf@mebelustasi.az",
    "customer": "customer@mebelustasi.az",
    "master_elmar": "elmar@mebelustasi.az",
}

results = []  # list of (group, name, ok, detail)

def record(group, name, ok, detail=""):
    icon = "✅" if ok else "❌"
    print(f"{icon} [{group}] {name}{(' — ' + detail) if detail else ''}")
    results.append((group, name, ok, detail))


def login(email: str, password: str = PASSWORD) -> Optional[str]:
    r = requests.post(f"{BASE}/auth/login", json={"email": email, "password": password})
    if r.status_code != 200:
        print(f"!! login failed for {email}: {r.status_code} {r.text}")
        return None
    return r.json().get("token")


def H(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


# ----------------- 1) VENDOR PRODUCTS -----------------
def test_vendor_products():
    g = "VendorProducts"

    ikel = login(USERS["supplier_ikel"])
    mdf = login(USERS["supplier_mdf"])
    cust = login(USERS["customer"])
    if not (ikel and mdf and cust):
        record(g, "auth.login", False, "could not login required users")
        return None

    # GET /vendor/products as ikel
    r = requests.get(f"{BASE}/vendor/products", headers=H(ikel))
    record(g, "GET /vendor/products as ikel = 200 list",
           r.status_code == 200 and isinstance(r.json(), list),
           f"status={r.status_code}, type={type(r.json()).__name__ if r.status_code==200 else 'NA'}")
    initial_list = r.json() if r.status_code == 200 else []
    # All belong to ikel?
    if isinstance(initial_list, list):
        # Get ikel id
        me = requests.get(f"{BASE}/auth/me", headers=H(ikel)).json()
        ikel_id = me["id"]
        leak = [p for p in initial_list if p.get("vendor_id") and p["vendor_id"] != ikel_id]
        record(g, "GET only own products (no cross-vendor leak)", len(leak) == 0,
               f"leaked={len(leak)}")

    # POST creates product with sale price (Blum CLIP top)
    body1 = {
        "name": "Blum CLIP top",
        "brand": "Blum",
        "category": "Menteşə",
        "unit_price": 12,
        "sale_price": 9,
        "stock_level": 50,
    }
    r = requests.post(f"{BASE}/vendor/products", json=body1, headers=H(ikel))
    ok = r.status_code == 200
    pid1 = None
    if ok:
        d = r.json()
        pid1 = d.get("id")
        me = requests.get(f"{BASE}/auth/me", headers=H(ikel)).json()
        good = (
            d.get("vendor_id") == me["id"]
            and d.get("discount_pct") == 25
            and d.get("name") == "Blum CLIP top"
        )
        record(g, "POST with sale_price=9, unit_price=12 → discount_pct=25",
               good,
               f"vendor_id={d.get('vendor_id')}, discount_pct={d.get('discount_pct')}, id={pid1}")
    else:
        record(g, "POST create product (sale)", False, f"status={r.status_code} body={r.text[:200]}")

    # POST without sale_price -> discount_pct null
    body2 = {
        "name": "Plain hinge X",
        "brand": "Generic",
        "category": "Menteşə",
        "unit_price": 15,
        "stock_level": 10,
    }
    r = requests.post(f"{BASE}/vendor/products", json=body2, headers=H(ikel))
    pid2 = None
    if r.status_code == 200:
        d = r.json()
        pid2 = d.get("id")
        record(g, "POST without sale_price → discount_pct is None",
               d.get("discount_pct") is None,
               f"discount_pct={d.get('discount_pct')}")
    else:
        record(g, "POST without sale_price", False, f"status={r.status_code} body={r.text[:200]}")

    # POST with sale_price >= unit_price (sale=15, unit=10) -> discount_pct null (not negative)
    body3 = {
        "name": "Bad sale item",
        "brand": "Generic",
        "category": "Menteşə",
        "unit_price": 10,
        "sale_price": 15,
        "stock_level": 5,
    }
    r = requests.post(f"{BASE}/vendor/products", json=body3, headers=H(ikel))
    pid3 = None
    if r.status_code == 200:
        d = r.json()
        pid3 = d.get("id")
        record(g, "POST with sale>=unit → discount_pct is None (not negative)",
               d.get("discount_pct") is None,
               f"discount_pct={d.get('discount_pct')}")
    else:
        record(g, "POST sale>=unit", False, f"status={r.status_code} body={r.text[:200]}")

    # PUT update name + sale_price; recalculated discount
    if pid1:
        upd = {
            "name": "Blum CLIP top BLUMOTION",
            "brand": "Blum",
            "category": "Menteşə",
            "unit_price": 20,
            "sale_price": 10,  # 50%
            "stock_level": 50,
        }
        r = requests.put(f"{BASE}/vendor/products/{pid1}", json=upd, headers=H(ikel))
        if r.status_code == 200:
            d = r.json()
            record(g, "PUT updates name + recalculates discount_pct=50",
                   d.get("name") == "Blum CLIP top BLUMOTION" and d.get("discount_pct") == 50,
                   f"name={d.get('name')}, discount_pct={d.get('discount_pct')}")
        else:
            record(g, "PUT update product", False, f"status={r.status_code} body={r.text[:200]}")

    # DELETE owned
    if pid2:
        r = requests.delete(f"{BASE}/vendor/products/{pid2}", headers=H(ikel))
        record(g, "DELETE own product → 200 ok",
               r.status_code == 200 and r.json().get("ok") is True,
               f"status={r.status_code}")

    # DELETE cross-vendor (mdf creates one, ikel tries to delete)
    mdf_body = {
        "name": "MDF 18mm sheet",
        "brand": "Azər MDF",
        "category": "MDF",
        "unit_price": 35,
        "stock_level": 100,
    }
    r = requests.post(f"{BASE}/vendor/products", json=mdf_body, headers=H(mdf))
    mdf_pid = r.json().get("id") if r.status_code == 200 else None
    if mdf_pid:
        r = requests.delete(f"{BASE}/vendor/products/{mdf_pid}", headers=H(ikel))
        record(g, "DELETE other vendor's product → 404",
               r.status_code == 404,
               f"status={r.status_code} body={r.text[:120]}")
        # cleanup
        requests.delete(f"{BASE}/vendor/products/{mdf_pid}", headers=H(mdf))
    else:
        record(g, "DELETE cross-vendor setup (mdf POST)", False, "could not create mdf product")

    # As customer: any of these → 403
    r = requests.get(f"{BASE}/vendor/products", headers=H(cust))
    record(g, "GET as customer → 403", r.status_code == 403, f"status={r.status_code}")
    r = requests.post(f"{BASE}/vendor/products", json=body1, headers=H(cust))
    record(g, "POST as customer → 403", r.status_code == 403, f"status={r.status_code}")
    if pid1:
        r = requests.put(f"{BASE}/vendor/products/{pid1}", json=body1, headers=H(cust))
        record(g, "PUT as customer → 403", r.status_code == 403, f"status={r.status_code}")
        r = requests.delete(f"{BASE}/vendor/products/{pid1}", headers=H(cust))
        record(g, "DELETE as customer → 403", r.status_code == 403, f"status={r.status_code}")

    # Without auth: 401
    r = requests.get(f"{BASE}/vendor/products")
    record(g, "GET without auth → 401", r.status_code == 401, f"status={r.status_code}")
    r = requests.post(f"{BASE}/vendor/products", json=body1)
    record(g, "POST without auth → 401", r.status_code == 401, f"status={r.status_code}")

    # Cleanup remaining ikel products
    for pid in (pid1, pid3):
        if pid:
            requests.delete(f"{BASE}/vendor/products/{pid}", headers=H(ikel))


# ----------------- 2) MASTER RANKING -----------------
def test_master_ranking():
    g = "MasterRanking"

    # Get masters list
    r = requests.get(f"{BASE}/masters")
    if r.status_code != 200 or not r.json():
        record(g, "GET /masters", False, f"status={r.status_code}")
        return
    masters = r.json()
    record(g, "GET /masters returns list", True, f"count={len(masters)}")

    # Pick first master
    m = masters[0]
    mid = m["id"]
    r = requests.get(f"{BASE}/masters/{mid}/ranking")
    ok = r.status_code == 200
    if ok:
        d = r.json()
        tier_ok = d.get("tier") in ["Bürünc", "Gümüş", "Qızıl", "Platin"]
        rating_ok = isinstance(d.get("rating"), (int, float))
        rev_ok = isinstance(d.get("reviews_count"), int)
        proj_ok = isinstance(d.get("projects_done"), int)
        badges_ok = isinstance(d.get("badges"), list)
        perks_ok = isinstance(d.get("perks"), list) and all(isinstance(x, str) for x in d.get("perks", []))
        # badge schema
        badge_keys_ok = True
        if d.get("badges"):
            for b in d["badges"]:
                if not all(k in b for k in ("id", "label", "color", "icon")):
                    badge_keys_ok = False
                    break
        record(g, "GET ranking 200 with required fields (tier/rating/reviews_count/projects_done/badges/perks)",
               tier_ok and rating_ok and rev_ok and proj_ok and badges_ok and perks_ok and badge_keys_ok,
               f"tier={d.get('tier')}, rating={d.get('rating')}, badges={len(d.get('badges',[]))}, perks={len(d.get('perks',[]))}, badge_schema_ok={badge_keys_ok}")
        # No auth required
        record(g, "Endpoint works without auth", True, "no auth header sent above")
    else:
        record(g, "GET ranking 200", False, f"status={r.status_code} body={r.text[:200]}")

    # Non-existent id → 404
    r = requests.get(f"{BASE}/masters/{uuid.uuid4()}/ranking")
    record(g, "GET ranking with random uuid → 404",
           r.status_code == 404, f"status={r.status_code}")

    # Customer id → 404 (only master/designer/factory)
    cust_token = login(USERS["customer"])
    me = requests.get(f"{BASE}/auth/me", headers=H(cust_token)).json()
    cust_id = me["id"]
    r = requests.get(f"{BASE}/masters/{cust_id}/ranking")
    record(g, "GET ranking with customer id → 404",
           r.status_code == 404, f"status={r.status_code}")


# ----------------- 3) REGRESSION -----------------
def test_regression():
    g = "Regression"

    # POST /api/auth/login
    r = requests.post(f"{BASE}/auth/login", json={"email": USERS["customer"], "password": PASSWORD})
    record(g, "POST /auth/login", r.status_code == 200 and "token" in r.json(),
           f"status={r.status_code}")
    cust = r.json().get("token") if r.status_code == 200 else None

    # GET /loyalty/me
    if cust:
        r = requests.get(f"{BASE}/loyalty/me", headers=H(cust))
        record(g, "GET /loyalty/me",
               r.status_code == 200 and "points" in r.json() and "referral_code" in r.json(),
               f"status={r.status_code}")

    # GET /notifications
    if cust:
        r = requests.get(f"{BASE}/notifications", headers=H(cust))
        record(g, "GET /notifications",
               r.status_code == 200 and "items" in r.json(),
               f"status={r.status_code}")

    # GET /help/faq
    r = requests.get(f"{BASE}/help/faq")
    record(g, "GET /help/faq",
           r.status_code == 200 and "items" in r.json() and "categories" in r.json(),
           f"status={r.status_code}, items={len(r.json().get('items', []))}")

    # GET /blum/templates
    r = requests.get(f"{BASE}/blum/templates")
    record(g, "GET /blum/templates",
           r.status_code == 200 and isinstance(r.json(), list) and len(r.json()) == 6,
           f"status={r.status_code}, count={len(r.json()) if r.status_code==200 else 0}")

    # POST /configurator/cabinet basic call
    elmar = login(USERS["master_elmar"])
    body = {
        "name": "Test Cabinet",
        "width_mm": 900,
        "height_mm": 850,
        "depth_mm": 580,
        "doors_count": 2,
        "drawers_count": 0,
        "shelves_count": 1,
        "soft_close": True,
    }
    r = requests.post(f"{BASE}/configurator/cabinet", json=body, headers=H(elmar))
    if r.status_code == 200:
        d = r.json()
        ok = all(k in d for k in ("panels", "hardware", "summary", "svg", "dimensions"))
        record(g, "POST /configurator/cabinet basic call",
               ok, f"keys={list(d.keys())[:6]}")
    else:
        record(g, "POST /configurator/cabinet", False, f"status={r.status_code} body={r.text[:200]}")


def main():
    print(f"Testing against {BASE}\n")
    test_vendor_products()
    print()
    test_master_ranking()
    print()
    test_regression()
    print()

    total = len(results)
    passed = sum(1 for _, _, ok, _ in results if ok)
    failed_items = [(g, n, d) for g, n, ok, d in results if not ok]
    print(f"\n=== {passed}/{total} passed ===")
    if failed_items:
        print("\nFailures:")
        for g, n, d in failed_items:
            print(f"  ❌ [{g}] {n} — {d}")
    return 0 if not failed_items else 1


if __name__ == "__main__":
    sys.exit(main())
