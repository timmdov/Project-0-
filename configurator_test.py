"""
Mobilio Phase 2A — Master-Tech Configurator endpoint tests.
Tests:
  POST /api/configurator/cabinet
  POST /api/configurator/save
  GET  /api/configurator/saved
  GET  /api/configurator/saved/{id}
"""
import os
import sys
import json
import requests

BASE = "https://mebel-marketplace-1.preview.emergentagent.com/api"

PASS = []
FAIL = []


def check(name: str, cond: bool, detail: str = ""):
    if cond:
        PASS.append(name)
        print(f"  ✅ {name}")
    else:
        FAIL.append(f"{name} :: {detail}")
        print(f"  ❌ {name} :: {detail}")


def login(email: str, password: str = "Demo123!") -> str:
    r = requests.post(f"{BASE}/auth/login", json={"email": email, "password": password}, timeout=15)
    assert r.status_code == 200, f"login failed for {email}: {r.status_code} {r.text}"
    j = r.json()
    return j["token"]


def auth_h(tok):
    return {"Authorization": f"Bearer {tok}"}


def test_cabinet_basic(elmar_tok):
    print("\n=== 1) POST /configurator/cabinet (master, base config) ===")
    body = {
        "name": "Mətbəx",
        "width_mm": 900,
        "height_mm": 850,
        "depth_mm": 580,
        "doors_count": 2,
        "drawers_count": 3,
        "shelves_count": 1,
        "has_lift_door": False,
        "soft_close": True,
    }
    r = requests.post(f"{BASE}/configurator/cabinet", json=body, headers=auth_h(elmar_tok), timeout=15)
    check("cabinet base 200", r.status_code == 200, f"{r.status_code} {r.text[:200]}")
    if r.status_code != 200:
        return None, None
    j = r.json()

    # required keys
    for k in ["panels", "hardware", "summary", "svg", "dimensions"]:
        check(f"cabinet has '{k}'", k in j, f"missing {k}")

    # summary keys
    summary = j.get("summary", {})
    for k in ["panels_count", "total_area_m2", "total_edging_m", "hardware_items", "hardware_skus"]:
        check(f"summary has '{k}'", k in summary, f"missing summary.{k}")

    # svg starts with <svg
    svg = j.get("svg", "")
    check("svg starts with <svg", isinstance(svg, str) and svg.lstrip().startswith("<svg"), f"got: {svg[:60]!r}")

    # hardware: at least 2 SKUs, brand=Blum
    hw = j.get("hardware", [])
    check("hardware ≥ 2 SKUs", len(hw) >= 2, f"got {len(hw)}")
    check("all hardware brand Blum", all(h.get("brand") == "Blum" for h in hw), f"{[h.get('brand') for h in hw]}")

    # CLIP top + mounting plate present (because doors_count=2 and not has_lift_door)
    hw_names = " | ".join(h.get("name", "") for h in hw)
    check("hardware has CLIP top", any("CLIP top" in h.get("name", "") for h in hw), hw_names)
    check("hardware has mounting plate", any("mounting plate" in h.get("name", "").lower() for h in hw), hw_names)
    # TANDEMBOX × drawers
    tb = next((h for h in hw if "TANDEMBOX" in h.get("name", "")), None)
    check("hardware has TANDEMBOX", tb is not None, hw_names)
    if tb:
        check("TANDEMBOX qty == drawers_count(3)", tb.get("qty") == 3, f"qty={tb.get('qty')}")

    # panels: must include all listed names
    panels = j.get("panels", [])
    pnames = [p.get("name") for p in panels]
    expected_names = [
        "Yan panel (sol)",
        "Yan panel (sağ)",
        "Üst panel",
        "Alt panel",
        "Arxa panel (HDF)",
        "Rəf",
        "Qapaq",
        "Çəkməcə frontu",
    ]
    for nm in expected_names:
        check(f"panel '{nm}' present", nm in pnames, f"got panels: {pnames}")

    # dimensions
    dims = j.get("dimensions", {})
    check("dimensions correct", dims.get("width_mm") == 900 and dims.get("height_mm") == 850 and dims.get("depth_mm") == 580,
          f"got {dims}")

    return body, j


def test_cabinet_lift_door(elmar_tok):
    print("\n=== 1b) Cabinet with has_lift_door=True ===")
    body = {
        "name": "Lift Mətbəx",
        "width_mm": 900,
        "height_mm": 700,
        "depth_mm": 580,
        "doors_count": 2,
        "drawers_count": 0,
        "shelves_count": 1,
        "has_lift_door": True,
        "soft_close": True,
    }
    r = requests.post(f"{BASE}/configurator/cabinet", json=body, headers=auth_h(elmar_tok), timeout=15)
    check("cabinet lift 200", r.status_code == 200, f"{r.status_code} {r.text[:200]}")
    if r.status_code != 200:
        return
    j = r.json()
    hw = j.get("hardware", [])
    hw_names = " | ".join(h.get("name", "") for h in hw)
    check("lift: hardware contains 'AVENTOS HF'", any("AVENTOS HF" in h.get("name", "") for h in hw), hw_names)

    panels = j.get("panels", [])
    pnames = [p.get("name") for p in panels]
    check("lift: NO 'Qapaq' panel", "Qapaq" not in pnames, f"got panels: {pnames}")
    check("lift: 'Lift qapaq (front)' panel present", "Lift qapaq (front)" in pnames, f"got panels: {pnames}")


def test_cabinet_servo_drive(elmar_tok):
    print("\n=== 1c) Cabinet with has_servo_drive=True ===")
    body = {
        "name": "Servo",
        "width_mm": 900,
        "height_mm": 850,
        "depth_mm": 580,
        "doors_count": 2,
        "drawers_count": 3,
        "shelves_count": 1,
        "has_lift_door": False,
        "has_servo_drive": True,
        "soft_close": True,
    }
    r = requests.post(f"{BASE}/configurator/cabinet", json=body, headers=auth_h(elmar_tok), timeout=15)
    check("cabinet servo 200", r.status_code == 200, f"{r.status_code} {r.text[:200]}")
    if r.status_code != 200:
        return
    hw = r.json().get("hardware", [])
    hw_names = " | ".join(h.get("name", "") for h in hw)
    check("servo: hardware contains 'SERVO-DRIVE'", any("SERVO-DRIVE" in h.get("name", "") for h in hw), hw_names)


def test_cabinet_push_to_open(elmar_tok):
    print("\n=== 1d) Cabinet with push_to_open=True ===")
    body = {
        "name": "TipOn",
        "width_mm": 900,
        "height_mm": 850,
        "depth_mm": 580,
        "doors_count": 2,
        "drawers_count": 3,
        "shelves_count": 1,
        "push_to_open": True,
    }
    r = requests.post(f"{BASE}/configurator/cabinet", json=body, headers=auth_h(elmar_tok), timeout=15)
    check("cabinet tipon 200", r.status_code == 200, f"{r.status_code} {r.text[:200]}")
    if r.status_code != 200:
        return
    hw = r.json().get("hardware", [])
    hw_names = " | ".join(h.get("name", "") for h in hw)
    check("tipon: hardware contains 'TIP-ON'", any("TIP-ON" in h.get("name", "") for h in hw), hw_names)


def test_cabinet_customer_allowed(customer_tok):
    print("\n=== 1e) Cabinet as customer (should be allowed) ===")
    body = {
        "name": "Müştəri kabinet",
        "width_mm": 800,
        "height_mm": 720,
        "depth_mm": 560,
        "doors_count": 2,
        "drawers_count": 1,
        "shelves_count": 2,
    }
    r = requests.post(f"{BASE}/configurator/cabinet", json=body, headers=auth_h(customer_tok), timeout=15)
    check("cabinet customer allowed 200", r.status_code == 200, f"{r.status_code} {r.text[:200]}")


def test_cabinet_no_auth():
    print("\n=== 1f) Cabinet without auth (401/403) ===")
    body = {
        "width_mm": 900, "height_mm": 850, "depth_mm": 580,
        "doors_count": 2, "drawers_count": 0, "shelves_count": 1,
    }
    r = requests.post(f"{BASE}/configurator/cabinet", json=body, timeout=15)
    check("cabinet no-auth 401/403", r.status_code in (401, 403), f"{r.status_code} {r.text[:200]}")


def test_cabinet_invalid_dims(elmar_tok):
    print("\n=== 1g) Cabinet invalid dims (422) ===")
    # width=0
    body1 = {"width_mm": 0, "height_mm": 850, "depth_mm": 580, "doors_count": 2, "drawers_count": 0, "shelves_count": 1}
    r1 = requests.post(f"{BASE}/configurator/cabinet", json=body1, headers=auth_h(elmar_tok), timeout=15)
    check("cabinet width=0 → 422", r1.status_code == 422, f"{r1.status_code} {r1.text[:200]}")
    # height=10
    body2 = {"width_mm": 900, "height_mm": 10, "depth_mm": 580, "doors_count": 2, "drawers_count": 0, "shelves_count": 1}
    r2 = requests.post(f"{BASE}/configurator/cabinet", json=body2, headers=auth_h(elmar_tok), timeout=15)
    check("cabinet height=10 → 422", r2.status_code == 422, f"{r2.status_code} {r2.text[:200]}")


def test_save_flow(elmar_tok, kamran_tok, body, result):
    print("\n=== 2) POST /configurator/save ===")
    if not body or not result:
        check("save flow base", False, "no base body/result available")
        return None
    payload = {"config": body, "result": result}
    r = requests.post(f"{BASE}/configurator/save", json=payload, headers=auth_h(elmar_tok), timeout=15)
    check("save 200", r.status_code == 200, f"{r.status_code} {r.text[:200]}")
    saved = r.json() if r.status_code == 200 else {}
    check("save response has id", "id" in saved, f"got: {list(saved.keys())}")
    check("save response has user_id", "user_id" in saved, f"got: {list(saved.keys())}")

    # Save another for kamran (other user)
    r2 = requests.post(f"{BASE}/configurator/save", json=payload, headers=auth_h(kamran_tok), timeout=15)
    check("save as kamran 200", r2.status_code == 200, f"{r2.status_code} {r2.text[:200]}")

    # No-auth
    r3 = requests.post(f"{BASE}/configurator/save", json=payload, timeout=15)
    check("save no-auth 401", r3.status_code == 401, f"{r3.status_code} {r3.text[:200]}")

    return saved


def test_list_saved(elmar_tok, kamran_tok, elmar_saved_id):
    print("\n=== 3) GET /configurator/saved ===")
    r = requests.get(f"{BASE}/configurator/saved", headers=auth_h(elmar_tok), timeout=15)
    check("list saved 200 (elmar)", r.status_code == 200, f"{r.status_code} {r.text[:200]}")
    if r.status_code != 200:
        return
    items = r.json()
    check("list saved is list", isinstance(items, list), f"got {type(items).__name__}")
    if items:
        # All should belong to elmar
        check("elmar list contains only elmar's user_id", len({i.get("user_id") for i in items}) == 1,
              f"user_ids: {[i.get('user_id') for i in items]}")
        if elmar_saved_id:
            check("elmar list contains the just-saved id",
                  any(i.get("id") == elmar_saved_id for i in items),
                  f"saved id {elmar_saved_id} not in list")

    # Kamran list does NOT contain elmar's saved id
    r2 = requests.get(f"{BASE}/configurator/saved", headers=auth_h(kamran_tok), timeout=15)
    check("list saved 200 (kamran)", r2.status_code == 200, f"{r2.status_code} {r2.text[:200]}")
    if r2.status_code == 200 and elmar_saved_id:
        check("kamran list does NOT include elmar's saved id",
              not any(i.get("id") == elmar_saved_id for i in r2.json()),
              "leak detected")


def test_get_saved_one(elmar_tok, kamran_tok, elmar_saved_id):
    print("\n=== 4) GET /configurator/saved/{id} ===")
    if not elmar_saved_id:
        check("get-one base", False, "no elmar_saved_id")
        return
    r = requests.get(f"{BASE}/configurator/saved/{elmar_saved_id}", headers=auth_h(elmar_tok), timeout=15)
    check("get-one as owner 200", r.status_code == 200, f"{r.status_code} {r.text[:200]}")
    if r.status_code == 200:
        j = r.json()
        check("get-one returns matching id", j.get("id") == elmar_saved_id, f"got {j.get('id')}")

    # Wrong user (kamran) → 404
    r2 = requests.get(f"{BASE}/configurator/saved/{elmar_saved_id}", headers=auth_h(kamran_tok), timeout=15)
    check("get-one as wrong user → 404", r2.status_code == 404, f"{r2.status_code} {r2.text[:200]}")

    # Bogus id → 404
    r3 = requests.get(f"{BASE}/configurator/saved/does-not-exist", headers=auth_h(elmar_tok), timeout=15)
    check("get-one bogus id → 404", r3.status_code == 404, f"{r3.status_code} {r3.text[:200]}")


def main():
    print(f"Backend: {BASE}")
    elmar_tok = login("elmar@mebelustasi.az")
    kamran_tok = login("kamran@mebelustasi.az")
    customer_tok = login("customer@mebelustasi.az")

    body, result = test_cabinet_basic(elmar_tok)
    test_cabinet_lift_door(elmar_tok)
    test_cabinet_servo_drive(elmar_tok)
    test_cabinet_push_to_open(elmar_tok)
    test_cabinet_customer_allowed(customer_tok)
    test_cabinet_no_auth()
    test_cabinet_invalid_dims(elmar_tok)

    saved = test_save_flow(elmar_tok, kamran_tok, body, result)
    elmar_saved_id = (saved or {}).get("id")

    test_list_saved(elmar_tok, kamran_tok, elmar_saved_id)
    test_get_saved_one(elmar_tok, kamran_tok, elmar_saved_id)

    print(f"\n\n=========================")
    print(f"  PASS: {len(PASS)}")
    print(f"  FAIL: {len(FAIL)}")
    print(f"=========================\n")
    if FAIL:
        for f in FAIL:
            print(f"  ❌ {f}")
        sys.exit(1)


if __name__ == "__main__":
    main()
