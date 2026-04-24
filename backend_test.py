"""
End-to-end backend tests for Mebel Ustası API.
Tests the 5 new feature groups:
 1. Cutting Orders
 2. Projects / Tender
 3. Escrow QR release
 4. Delivery quotes + free shipping
 5. Mebelist AI chat
Also performs light auth smoke testing.

Runs against EXPO_PUBLIC_BACKEND_URL (kubernetes ingress), all routes prefixed /api.
"""

import os
import sys
import json
import time
import traceback
from typing import Any, Dict, Optional, Tuple

import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "https://mebel-marketplace-1.preview.emergentagent.com").rstrip("/")
API = BASE_URL + "/api"

DEMO_PW = "Demo123!"
ADMIN_PW = "Admin123!"

results: list = []


def record(section: str, name: str, ok: bool, detail: str = ""):
    results.append({"section": section, "name": name, "ok": ok, "detail": detail})
    status = "PASS" if ok else "FAIL"
    print(f"[{status}] {section} :: {name} — {detail}")


def login(email: str, password: str) -> Tuple[Optional[str], Optional[Dict[str, Any]], Optional[str]]:
    try:
        r = requests.post(f"{API}/auth/login", json={"email": email, "password": password}, timeout=30)
        if r.status_code != 200:
            return None, None, f"status {r.status_code}: {r.text[:200]}"
        data = r.json()
        return data["token"], data["user"], None
    except Exception as e:
        return None, None, f"exception: {e}"


def auth_headers(token: str) -> Dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


# ---------- 1. AUTH SMOKE ----------
def test_auth_smoke():
    print("\n=== 1. AUTH SMOKE ===")
    users_to_check = [
        ("customer@mebelustasi.az", DEMO_PW, "customer"),
        ("elmar@mebelustasi.az", DEMO_PW, "master"),
        ("cnc-sabunchu@mebelustasi.az", DEMO_PW, "sex"),
        ("mdf@mebelustasi.az", DEMO_PW, "supplier"),
        ("aytən-design@mebelustasi.az", DEMO_PW, "designer"),
        ("admin@mebelustasi.az", ADMIN_PW, "admin"),
    ]
    tokens = {}
    for email, pw, expected_role in users_to_check:
        tok, user, err = login(email, pw)
        if not tok:
            record("auth", f"login {email}", False, err or "no token")
            continue
        # /api/auth/me
        r = requests.get(f"{API}/auth/me", headers=auth_headers(tok), timeout=30)
        if r.status_code != 200:
            record("auth", f"me {email}", False, f"status {r.status_code}")
            continue
        me = r.json()
        if me.get("role") != expected_role:
            record("auth", f"role check {email}", False,
                   f"expected role '{expected_role}', got '{me.get('role')}'")
        else:
            record("auth", f"login+me {email}", True, f"role={expected_role}")
        tokens[expected_role] = {"token": tok, "user": me}
    return tokens


# ---------- 2. CUTTING ORDERS ----------
def test_cutting_orders(tokens):
    print("\n=== 2. CUTTING ORDERS ===")
    master_ctx = tokens.get("master")
    sex_ctx = tokens.get("sex")
    if not master_ctx or not sex_ctx:
        record("cutting", "prerequisites", False, "missing master or sex tokens")
        return

    # Lookup sex & supplier via directory
    r = requests.get(f"{API}/directory/sex", timeout=30)
    if r.status_code != 200 or not r.json():
        record("cutting", "GET /directory/sex", False, f"status {r.status_code}")
        return
    sex_id = sex_ctx["user"]["id"]
    record("cutting", "GET /directory/sex", True, f"found {len(r.json())}")

    r = requests.get(f"{API}/directory/supplier", params={"supplier_type": "mdf_laminate"}, timeout=30)
    if r.status_code != 200:
        record("cutting", "GET /directory/supplier?supplier_type=mdf_laminate", False, f"status {r.status_code}")
        return
    suppliers = r.json()
    if not suppliers:
        record("cutting", "GET /directory/supplier mdf_laminate", False, "empty list")
        return
    supplier_id = suppliers[0]["id"]
    record("cutting", "GET /directory/supplier mdf_laminate", True, f"{len(suppliers)} found")

    # Review-request body form (panels / w_mm / h_mm / qty / edging_mm) vs actual schema
    # Actual server uses pieces/length_mm/width_mm/quantity/edge_banding_sides/holes
    # First try the review-request-style body and report mismatch
    rr_body = {
        "sex_id": sex_id,
        "supplier_id": supplier_id,
        "panels": [
            {"name": "Yan", "w_mm": 600, "h_mm": 2000, "qty": 2, "edging_mm": 4200},
            {"name": "Üst", "w_mm": 600, "h_mm": 1200, "qty": 1, "edging_mm": 3600},
        ],
    }
    r = requests.post(f"{API}/cutting-orders/estimate", json=rr_body, headers=auth_headers(master_ctx["token"]), timeout=30)
    if r.status_code == 200:
        js = r.json()
        needed_keys = {"mdf_cost", "kesim_cost", "edging_cost", "total"}
        missing = needed_keys - set(js.keys())
        if missing:
            record("cutting", "estimate (RR spec)", False,
                   f"missing fields {missing}; got keys {list(js.keys())}")
        else:
            record("cutting", "estimate (RR spec)", True, str(js))
    else:
        record("cutting", "estimate with RR spec body", False,
               f"status {r.status_code}: {r.text[:200]} — SCHEMA MISMATCH "
               "(server expects 'pieces/length_mm/width_mm/quantity/edge_banding_sides/holes' "
               "but review-request uses 'panels/w_mm/h_mm/qty/edging_mm')")

    # Now fall back to actual server schema to continue flow
    actual_body = {
        "sex_id": sex_id,
        "material": "MDF 18mm",
        "pieces": [
            {"name": "Yan", "length_mm": 600, "width_mm": 2000, "quantity": 2, "edge_banding_sides": 2, "holes": 4},
            {"name": "Üst", "length_mm": 600, "width_mm": 1200, "quantity": 1, "edge_banding_sides": 1, "holes": 2},
        ],
        "notes": "Test",
    }
    r = requests.post(f"{API}/cutting-orders/estimate", json=actual_body, headers=auth_headers(master_ctx["token"]), timeout=30)
    if r.status_code != 200:
        record("cutting", "estimate (actual schema)", False, f"status {r.status_code}: {r.text[:200]}")
        return
    est = r.json()
    needed = {"cutting_cost", "edge_banding_cost", "drilling_cost", "total"}
    if not needed.issubset(est.keys()):
        record("cutting", "estimate fields (actual)", False, f"missing {needed - set(est.keys())}; got {list(est.keys())}")
    else:
        record("cutting", "estimate (actual schema)", True,
               f"cutting={est['cutting_cost']} eb={est['edge_banding_cost']} drill={est['drilling_cost']} total={est['total']}")

    # create
    r = requests.post(f"{API}/cutting-orders", json=actual_body, headers=auth_headers(master_ctx["token"]), timeout=30)
    if r.status_code != 200:
        record("cutting", "POST /cutting-orders", False, f"status {r.status_code}: {r.text[:200]}")
        return
    order = r.json()
    order_id = order.get("id")
    if "release_code" not in order:
        record("cutting", "release_code present", False,
               "cutting-order create does NOT return release_code (review-request expected it)")
    else:
        record("cutting", "release_code present", True, order["release_code"])
    if order.get("status") != "pending":
        record("cutting", "initial status=pending", False, f"got {order.get('status')}")
    else:
        record("cutting", "POST /cutting-orders status=pending", True, order_id)

    # List as master
    r = requests.get(f"{API}/cutting-orders", headers=auth_headers(master_ctx["token"]), timeout=30)
    if r.status_code != 200:
        record("cutting", "list as master", False, f"status {r.status_code}")
    else:
        ids = [c["id"] for c in r.json()]
        record("cutting", "list as master", order_id in ids,
               f"found {len(ids)}, includes new order: {order_id in ids}")

    # List as sex owner - should include
    r = requests.get(f"{API}/cutting-orders", headers=auth_headers(sex_ctx["token"]), timeout=30)
    if r.status_code != 200:
        record("cutting", "list as sex owner", False, f"status {r.status_code}")
    else:
        ids = [c["id"] for c in r.json()]
        record("cutting", "list as sex owner shows incoming", order_id in ids,
               f"{len(ids)} orders, includes {order_id}: {order_id in ids}")

    # PATCH status transitions as sex owner (review-request expects pending -> accepted -> in_progress -> ready)
    # Server supports only: pending, at_sex, ready, delivered (no 'accepted' or 'in_progress')
    transitions_rr = ["accepted", "in_progress", "ready"]
    for st in transitions_rr:
        r = requests.patch(f"{API}/cutting-orders/{order_id}/status", params={"status": st},
                           headers=auth_headers(sex_ctx["token"]), timeout=30)
        if r.status_code == 200:
            record("cutting", f"transition -> {st} (RR)", True, str(r.json()))
        else:
            record("cutting", f"transition -> {st} (RR)", False,
                   f"status {r.status_code}: {r.text[:200]} — server enum mismatch "
                   "(only pending/at_sex/ready/delivered allowed)")

    # Try actual-server transitions
    for st in ["at_sex", "ready"]:
        r = requests.patch(f"{API}/cutting-orders/{order_id}/status", params={"status": st},
                           headers=auth_headers(sex_ctx["token"]), timeout=30)
        ok = r.status_code == 200
        record("cutting", f"transition -> {st} (actual)", ok, f"status {r.status_code}")

    # non-owner (another master) should get 403
    # Use 'rashad' who is another master
    tok2, _, err = login("rashad@mebelustasi.az", DEMO_PW)
    if tok2:
        r = requests.patch(f"{API}/cutting-orders/{order_id}/status", params={"status": "ready"},
                           headers=auth_headers(tok2), timeout=30)
        record("cutting", "non-owner PATCH blocked", r.status_code == 403, f"status {r.status_code}")
    else:
        record("cutting", "non-owner PATCH blocked", False, f"could not login rashad: {err}")


# ---------- 3. PROJECTS / TENDER ----------
def test_projects(tokens):
    print("\n=== 3. PROJECTS / TENDER ===")
    customer_ctx = tokens.get("customer")
    master_ctx = tokens.get("master")
    designer_ctx = tokens.get("designer")
    if not (customer_ctx and master_ctx and designer_ctx):
        record("projects", "prereqs", False, "missing tokens")
        return

    # RR body with budget_min/max/deadline_days/city
    rr_body = {
        "title": "Mətbəx dizaynı və quraşdırma",
        "description": "3x4 m mətbəx, modern üslub, ada masası daxildir",
        "budget_min": 2000,
        "budget_max": 5000,
        "deadline_days": 30,
        "city": "Bakı",
    }
    r = requests.post(f"{API}/projects", json=rr_body, headers=auth_headers(customer_ctx["token"]), timeout=30)
    if r.status_code != 200:
        record("projects", "create (RR spec)", False,
               f"status {r.status_code}: {r.text[:200]} — "
               "server accepts {title,description,budget,reference_images,preferred_city} not RR's budget_min/max/deadline/city")
    else:
        proj_rr = r.json()
        record("projects", "create (RR spec)", True, f"id={proj_rr.get('id')}")

    # Actual server schema
    actual_body = {
        "title": "Qarderob layihəsi (test)",
        "description": "2.4m qarderob, 4 qapılı, ayna",
        "budget": 1500,
        "preferred_city": "Bakı",
    }
    r = requests.post(f"{API}/projects", json=actual_body, headers=auth_headers(customer_ctx["token"]), timeout=30)
    if r.status_code != 200:
        record("projects", "create (actual)", False, f"status {r.status_code}: {r.text[:200]}")
        return
    proj = r.json()
    project_id = proj["id"]
    if proj.get("status") != "open":
        record("projects", "status=open", False, f"got {proj.get('status')}")
    else:
        record("projects", "create (actual)", True, f"id={project_id} status=open")

    # master cannot create
    r = requests.post(f"{API}/projects", json=actual_body, headers=auth_headers(master_ctx["token"]), timeout=30)
    record("projects", "master blocked from creating", r.status_code == 403, f"status {r.status_code}")

    # GET /api/projects — RR expects this to be public
    r = requests.get(f"{API}/projects", timeout=30)
    if r.status_code == 401:
        record("projects", "GET /projects public", False,
               "requires auth (RR expected public open-projects list)")
    elif r.status_code == 200:
        record("projects", "GET /projects public", True, f"returned {len(r.json())}")
    else:
        record("projects", "GET /projects public", False, f"status {r.status_code}")

    # list as master — should see open projects
    r = requests.get(f"{API}/projects", headers=auth_headers(master_ctx["token"]), timeout=30)
    if r.status_code == 200:
        ids = [p["id"] for p in r.json()]
        record("projects", "list as master shows open", project_id in ids, f"count={len(ids)}")
    else:
        record("projects", "list as master", False, f"status {r.status_code}")

    # GET /api/projects/{id}
    r = requests.get(f"{API}/projects/{project_id}", headers=auth_headers(customer_ctx["token"]), timeout=30)
    record("projects", "GET /projects/{id}", r.status_code == 200, f"status {r.status_code}")

    # customer cannot bid
    r = requests.post(f"{API}/projects/{project_id}/proposals",
                      json={"price": 1200, "timeline_days": 14, "message": "Təklif"},
                      headers=auth_headers(customer_ctx["token"]), timeout=30)
    record("projects", "customer blocked from proposing", r.status_code == 403, f"status {r.status_code}")

    # Master proposal — RR uses 'note' field; actual server uses 'message'
    r = requests.post(f"{API}/projects/{project_id}/proposals",
                      json={"price": 1200, "timeline_days": 14, "note": "RR style note"},
                      headers=auth_headers(master_ctx["token"]), timeout=30)
    if r.status_code == 422:
        record("projects", "proposal with 'note' (RR)", False,
               "server requires 'message' not 'note' — schema mismatch")
    else:
        record("projects", "proposal with 'note' (RR)", r.status_code == 200,
               f"status {r.status_code}: {r.text[:200]}")

    # Actual master proposal
    r = requests.post(f"{API}/projects/{project_id}/proposals",
                      json={"price": 1200, "timeline_days": 14, "message": "Master təklifim"},
                      headers=auth_headers(master_ctx["token"]), timeout=30)
    if r.status_code != 200:
        record("projects", "master proposal (actual)", False, f"status {r.status_code}: {r.text[:200]}")
        return
    master_prop = r.json()
    master_prop_id = master_prop["id"]
    record("projects", "master proposal (actual)", True, f"id={master_prop_id}")

    # Designer proposal
    r = requests.post(f"{API}/projects/{project_id}/proposals",
                      json={"price": 1400, "timeline_days": 20, "message": "Designer təklifi"},
                      headers=auth_headers(designer_ctx["token"]), timeout=30)
    if r.status_code != 200:
        record("projects", "designer proposal", False, f"status {r.status_code}: {r.text[:200]}")
        return
    designer_prop_id = r.json()["id"]
    record("projects", "designer proposal", True, f"id={designer_prop_id}")

    # list proposals as customer
    r = requests.get(f"{API}/projects/{project_id}/proposals", headers=auth_headers(customer_ctx["token"]), timeout=30)
    if r.status_code == 200:
        record("projects", "list proposals (customer)", len(r.json()) >= 2, f"count={len(r.json())}")
    else:
        record("projects", "list proposals", False, f"status {r.status_code}")

    # non-owner (master) accept should be 403
    r = requests.post(f"{API}/projects/{project_id}/proposals/{master_prop_id}/accept",
                      headers=auth_headers(master_ctx["token"]), timeout=30)
    record("projects", "non-owner accept blocked", r.status_code in (403, 404), f"status {r.status_code}")

    # customer accept master proposal
    r = requests.post(f"{API}/projects/{project_id}/proposals/{master_prop_id}/accept",
                      headers=auth_headers(customer_ctx["token"]), timeout=30)
    if r.status_code != 200:
        record("projects", "accept proposal", False, f"status {r.status_code}: {r.text[:200]}")
        return
    record("projects", "accept proposal", True, "")

    # Verify project status — RR expects 'in_progress'; server sets 'accepted'
    r = requests.get(f"{API}/projects/{project_id}", headers=auth_headers(customer_ctx["token"]), timeout=30)
    if r.status_code == 200:
        pstatus = r.json().get("status")
        if pstatus == "in_progress":
            record("projects", "project status after accept (RR)", True, pstatus)
        elif pstatus == "accepted":
            record("projects", "project status after accept (RR)", False,
                   f"got 'accepted' — RR expected 'in_progress'")
        else:
            record("projects", "project status after accept", False, f"got {pstatus}")

    # Verify other proposal rejected
    r = requests.get(f"{API}/projects/{project_id}/proposals", headers=auth_headers(customer_ctx["token"]), timeout=30)
    if r.status_code == 200:
        by_id = {p["id"]: p for p in r.json()}
        master_st = by_id.get(master_prop_id, {}).get("status")
        des_st = by_id.get(designer_prop_id, {}).get("status")
        ok = master_st == "accepted" and des_st == "rejected"
        record("projects", "acceptance cascades", ok, f"master={master_st} designer={des_st}")


# ---------- 4. ESCROW QR RELEASE ----------
def test_escrow(tokens):
    print("\n=== 4. ESCROW QR RELEASE ===")
    customer_ctx = tokens.get("customer")
    if not customer_ctx:
        record("escrow", "prereqs", False, "missing customer token")
        return

    # Get a product
    r = requests.get(f"{API}/products", timeout=30)
    if r.status_code != 200 or not r.json():
        record("escrow", "GET /products", False, f"status {r.status_code}")
        return
    product = r.json()[0]
    record("escrow", "GET /products", True, f"picked {product['name']}")

    # Checkout
    body = {
        "items": [{"product_id": product["id"], "quantity": 1}],
        "shipping_address": "Nizami küç. 12",
        "shipping_city": "Bakı",
        "phone": "+994501112233",
        "notes": "Test sifarişi",
    }
    r = requests.post(f"{API}/orders/checkout", json=body, headers=auth_headers(customer_ctx["token"]), timeout=30)
    if r.status_code != 200:
        record("escrow", "checkout", False, f"status {r.status_code}: {r.text[:200]}")
        return
    data = r.json()
    if "orders" not in data or not data["orders"]:
        record("escrow", "checkout response shape", False, f"got {list(data.keys())}")
        return
    order = data["orders"][0]
    order_id = order["id"]
    release_code = order.get("release_code")
    record("escrow", "checkout", True, f"order_id={order_id}, release_code={release_code!r}")

    if not release_code:
        record("escrow", "release_code on order", False,
               "order returned without release_code — checkout does not generate it")
        # try fetching order
        r = requests.get(f"{API}/orders/{order_id}", headers=auth_headers(customer_ctx["token"]), timeout=30)
        if r.status_code == 200:
            release_code = r.json().get("release_code")
            record("escrow", "release_code in GET /orders/{id}", bool(release_code), f"code={release_code!r}")

    # wrong code -> 400
    r = requests.post(f"{API}/orders/{order_id}/release", json={"code": "WRONG123"},
                      headers=auth_headers(customer_ctx["token"]), timeout=30)
    record("escrow", "release with wrong code -> 400", r.status_code == 400,
           f"status {r.status_code}: {r.text[:120]}")

    # correct code
    if release_code:
        r = requests.post(f"{API}/orders/{order_id}/release", json={"code": release_code},
                          headers=auth_headers(customer_ctx["token"]), timeout=30)
        if r.status_code != 200:
            record("escrow", "release with correct code", False, f"status {r.status_code}: {r.text[:200]}")
        else:
            record("escrow", "release with correct code", True, str(r.json()))
            # verify order now delivered
            r = requests.get(f"{API}/orders/{order_id}", headers=auth_headers(customer_ctx["token"]), timeout=30)
            if r.status_code == 200:
                o = r.json()
                record("escrow", "status=delivered after release", o.get("status") == "delivered",
                       f"status={o.get('status')} escrow={o.get('escrow_status')}")
    else:
        record("escrow", "release with correct code", False, "no release_code available on order — cannot test")


# ---------- 5. DELIVERY QUOTES ----------
def test_delivery(tokens):
    print("\n=== 5. DELIVERY QUOTES ===")
    # Basic quote - RR body lacks items_total; server requires it
    rr_body = {"from_city": "Bakı", "to_city": "Gəncə", "weight_kg": 20}
    r = requests.post(f"{API}/delivery/quote", json=rr_body, timeout=30)
    if r.status_code == 422:
        record("delivery", "quote (RR body)", False,
               "server requires 'items_total' field which RR body does not specify — schema mismatch")
    elif r.status_code == 200:
        js = r.json()
        opts = js.get("options", [])
        record("delivery", "quote (RR body)", len(opts) >= 3, f"{len(opts)} options")
    else:
        record("delivery", "quote (RR body)", False, f"status {r.status_code}: {r.text[:200]}")

    # With items_total
    body = {"from_city": "Bakı", "to_city": "Gəncə", "weight_kg": 20, "items_total": 100.0}
    r = requests.post(f"{API}/delivery/quote", json=body, timeout=30)
    if r.status_code != 200:
        record("delivery", "quote (actual)", False, f"status {r.status_code}: {r.text[:200]}")
    else:
        js = r.json()
        opts = js.get("options", [])
        providers = {o.get("provider") for o in opts}
        wanted = {"Bolt", "Yango", "Planet Group"}
        ok_providers = wanted.issubset(providers)
        # Check each has price + eta
        ok_fields = all("price" in o and ("eta_min" in o or "eta" in o) for o in opts)
        record("delivery", "quote 3 providers", ok_providers,
               f"providers={providers}")
        record("delivery", "each option has price+eta", ok_fields, "")
        # RR expected keys 'bolt', 'yango', 'planet_group' (lowercase/snake) — note mismatch
        keys_lower = {p.lower().replace(" ", "_") for p in providers}
        rr_keys = {"bolt", "yango", "planet_group"}
        if rr_keys.issubset(keys_lower):
            record("delivery", "option keys match RR (bolt/yango/planet_group normalized)", True, "")
        else:
            record("delivery", "option keys RR-format", False,
                   f"RR expected 'bolt/yango/planet_group'; got provider names {providers}")

    # Free shipping PUT for supplier
    supplier_ctx = tokens.get("supplier")
    if supplier_ctx:
        # RR uses {threshold: 150}; server uses {free_shipping_threshold}
        r = requests.put(f"{API}/me/free-shipping", json={"threshold": 150},
                         headers=auth_headers(supplier_ctx["token"]), timeout=30)
        if r.status_code == 422:
            record("delivery", "PUT /me/free-shipping (RR body)", False,
                   "server expects 'free_shipping_threshold' not 'threshold' — schema mismatch")
        else:
            ok = r.status_code == 200
            record("delivery", "PUT /me/free-shipping (RR body)", ok, f"status {r.status_code}: {r.text[:120]}")
        # Actual schema
        r = requests.put(f"{API}/me/free-shipping", json={"free_shipping_threshold": 150},
                         headers=auth_headers(supplier_ctx["token"]), timeout=30)
        ok = r.status_code == 200
        record("delivery", "PUT /me/free-shipping (actual)", ok, f"status {r.status_code}: {r.text[:120]}")
        # verify via /auth/me
        r = requests.get(f"{API}/auth/me", headers=auth_headers(supplier_ctx["token"]), timeout=30)
        if r.status_code == 200:
            me = r.json()
            # free_shipping_threshold isn't in UserPublic schema but may be ignored; try directory-user
            # Actually check via direct db-like query — use directory-user endpoint
            r2 = requests.get(f"{API}/directory-user/{supplier_ctx['user']['id']}", timeout=30)
            # We can't easily verify since UserPublic doesn't include free_shipping_threshold
            # Instead re-run a quote with vendor_id and see if free_threshold is returned
            qb = {"from_city": "Bakı", "to_city": "Bakı", "items_total": 200.0, "vendor_id": supplier_ctx["user"]["id"]}
            r3 = requests.post(f"{API}/delivery/quote", json=qb, timeout=30)
            if r3.status_code == 200:
                js = r3.json()
                applied = js.get("free_applied")
                threshold = js.get("free_threshold")
                record("delivery", "free_threshold persisted via quote lookup", threshold == 150.0,
                       f"free_threshold={threshold}, free_applied={applied}")
            else:
                record("delivery", "free_threshold persisted", False, f"status {r3.status_code}")
    else:
        record("delivery", "PUT /me/free-shipping prereqs", False, "no supplier token")


# ---------- 6. AI CHAT ----------
def test_ai(tokens):
    print("\n=== 6. AI CHAT ===")
    customer_ctx = tokens.get("customer")
    if not customer_ctx:
        record("ai", "prereqs", False, "no customer token")
        return
    session_id = f"test-{int(time.time())}"
    body = {"session_id": session_id, "message": "Salam, mənə 60x60 şkaf üçün neçə vida lazımdır?"}
    r = requests.post(f"{API}/ai/chat", json=body, headers=auth_headers(customer_ctx["token"]), timeout=90)
    if r.status_code != 200:
        record("ai", "POST /ai/chat", False, f"status {r.status_code}: {r.text[:300]}")
        return
    data = r.json()
    reply = data.get("reply", "")
    if not reply or len(reply.strip()) < 5:
        record("ai", "reply non-empty", False, f"reply={reply!r}")
    else:
        record("ai", "POST /ai/chat", True, f"reply[:80]={reply[:80]!r}")

    # History
    r = requests.get(f"{API}/ai/history/{session_id}", headers=auth_headers(customer_ctx["token"]), timeout=30)
    if r.status_code != 200:
        record("ai", "GET /ai/history", False, f"status {r.status_code}")
        return
    hist = r.json()
    # Server stores rows with {message, reply}; RR expected both user and assistant messages separately
    has_entry = len(hist) >= 1 and any("message" in h and "reply" in h for h in hist)
    record("ai", "history contains entry", has_entry,
           f"{len(hist)} rows; first_keys={list(hist[0].keys()) if hist else []}")


def main():
    print(f"Backend: {API}")
    try:
        r = requests.get(f"{API}/", timeout=10)
        print(f"Root check: {r.status_code} {r.text[:120]}")
    except Exception as e:
        print(f"Cannot reach backend: {e}")
        sys.exit(1)

    tokens = test_auth_smoke()
    test_cutting_orders(tokens)
    test_projects(tokens)
    test_escrow(tokens)
    test_delivery(tokens)
    test_ai(tokens)

    print("\n=========== SUMMARY ===========")
    by_section = {}
    for r in results:
        by_section.setdefault(r["section"], []).append(r)
    total = len(results)
    passed = sum(1 for r in results if r["ok"])
    for section, items in by_section.items():
        p = sum(1 for i in items if i["ok"])
        print(f"  {section}: {p}/{len(items)}")
    print(f"TOTAL: {passed}/{total}")
    print("\nFailures:")
    for r in results:
        if not r["ok"]:
            print(f"  - [{r['section']}] {r['name']}: {r['detail']}")


if __name__ == "__main__":
    main()
