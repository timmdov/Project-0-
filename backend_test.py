"""
Backend tests for Mobilio Phase 1 — 4 new task groups:
 1) Easy Apply: master quote template (PUT/GET /api/me/quote-template)
 2) Easy Apply: one-click bidding (POST /api/projects/{id}/proposals/easy)
 3) Smart Match: GET /api/projects/recommended
 4) Blum Master Tools: GET /api/blum/templates + /api/blum/templates/{id}

Run:  python3 /app/backend_test.py
"""

import sys
import requests

BASE = "https://mebel-marketplace-1.preview.emergentagent.com/api"

DEMO_PW = "Demo123!"

ELMAR = "elmar@mebelustasi.az"
KAMRAN = "kamran@mebelustasi.az"
CUSTOMER = "customer@mebelustasi.az"

results = []


def log(ok, label, detail=""):
    results.append((ok, label, detail))
    mark = "✅" if ok else "❌"
    print(f"{mark} {label}" + (f" — {detail}" if detail else ""))


def login(email, password=DEMO_PW):
    r = requests.post(f"{BASE}/auth/login", json={"email": email, "password": password}, timeout=20)
    r.raise_for_status()
    data = r.json()
    token = data.get("token") or data.get("access_token")
    assert token, f"no token in login response: {data}"
    return token, data["user"]


def H(token):
    return {"Authorization": f"Bearer {token}"}


def pretty(r):
    try:
        return r.status_code, r.json()
    except Exception:
        return r.status_code, r.text


# ---- Bootstrap ----
print("\n=== Auth bootstrap ===")
elmar_tok, elmar_user = login(ELMAR)
log(True, "login elmar (master)", f"id={elmar_user['id'][:8]}")
kamran_tok, kamran_user = login(KAMRAN)
log(True, "login kamran (master)", f"id={kamran_user['id'][:8]}")
cust_tok, cust_user = login(CUSTOMER)
log(True, "login customer", f"id={cust_user['id'][:8]}")

# kamran pre-state check (to detect leftover template from earlier runs)
r = requests.get(f"{BASE}/me/quote-template", headers=H(kamran_tok), timeout=15)
kamran_has_tpl = bool(r.ok and r.json())
print(f"   (info) kamran quote_template pre-state: {r.status_code} {r.json() if r.ok else r.text}")


# ==========================================================================
# TASK 1 — master quote template
# ==========================================================================
print("\n=== TASK 1: PUT/GET /api/me/quote-template ===")

tpl_body = {
    "rate_per_m2": 250,
    "default_timeline_days": 14,
    "default_message": "12 illik təcrübə · Blum aksesuarları",
    "skill_tags": ["mətbəx", "qarderob", "blum"],
}
r = requests.put(f"{BASE}/me/quote-template", json=tpl_body, headers=H(elmar_tok), timeout=15)
sc, js = pretty(r)
ok = (sc == 200 and js.get("rate_per_m2") == 250 and js.get("default_timeline_days") == 14
      and js.get("default_message") == tpl_body["default_message"]
      and js.get("skill_tags") == tpl_body["skill_tags"])
log(ok, "PUT /api/me/quote-template (elmar)", f"{sc} {js}")

r = requests.get(f"{BASE}/me/quote-template", headers=H(elmar_tok), timeout=15)
sc, js = pretty(r)
ok = (sc == 200 and js.get("rate_per_m2") == 250 and js.get("skill_tags") == tpl_body["skill_tags"]
      and js.get("default_message") == tpl_body["default_message"]
      and js.get("default_timeline_days") == 14)
log(ok, "GET /api/me/quote-template (elmar echoes saved)", f"{sc} {js}")

r = requests.put(f"{BASE}/me/quote-template", json=tpl_body, headers=H(cust_tok), timeout=15)
sc, _ = pretty(r)
log(sc == 403, "PUT /api/me/quote-template as customer → 403", f"status={sc}")

r = requests.put(f"{BASE}/me/quote-template", json={}, headers=H(elmar_tok), timeout=15)
sc, js = pretty(r)
log(sc == 400, "PUT /api/me/quote-template empty body → 400", f"status={sc} {js}")


# ==========================================================================
# TASK 2 — One-click bidding
# ==========================================================================
print("\n=== TASK 2: POST /api/projects/{id}/proposals/easy ===")

proj_body = {
    "title": "Mətbəx dolabı sifarişi — Easy Apply testi",
    "description": "3 metrə mətbəx qurğusu. Blum aksesuarları və soft-close arzuolunandır.",
    "budget": 2400,
    "city": "Bakı",
    "deadline_days": 21,
}
r = requests.post(f"{BASE}/projects", json=proj_body, headers=H(cust_tok), timeout=15)
sc, js = pretty(r)
assert sc == 200, f"project create failed: {sc} {js}"
project_id = js["id"]
project_budget = js.get("budget")
log(True, "customer POST /api/projects (helper)", f"id={project_id[:8]} budget={project_budget}")

r = requests.post(f"{BASE}/projects/{project_id}/proposals/easy", json={}, headers=H(elmar_tok), timeout=15)
sc, js = pretty(r)
ok = (sc == 200 and js.get("easy_apply") is True
      and abs(float(js.get("price", 0)) - float(project_budget)) < 0.01
      and js.get("timeline_days") == 14
      and isinstance(js.get("message"), str) and "Blum" in js.get("message", ""))
log(ok, "POST proposals/easy as elmar → 200 easy_apply=true price≈budget",
    f"status={sc} easy={js.get('easy_apply')} price={js.get('price')} days={js.get('timeline_days')}")

r = requests.post(f"{BASE}/projects/{project_id}/proposals/easy", json={}, headers=H(elmar_tok), timeout=15)
sc, js = pretty(r)
ok = sc == 400 and ("artıq" in str(js).lower() or "təklif" in str(js).lower())
log(ok, "duplicate easy apply → 400 'artıq təklif'", f"status={sc} detail={js}")

if kamran_has_tpl:
    log(True,
        "SKIP: kamran already had a template from a previous run; pre-condition not met",
        "cannot verify 'no template → 400' path — inform main agent (no DELETE endpoint)")
else:
    r = requests.post(f"{BASE}/projects/{project_id}/proposals/easy", json={}, headers=H(kamran_tok), timeout=15)
    sc, js = pretty(r)
    ok = sc == 400 and "Easy Apply" in str(js) and "şablon" in str(js).lower()
    log(ok, "POST proposals/easy as kamran (no template) → 400 'Easy Apply şablonunuzu'",
        f"status={sc} detail={js}")

r = requests.post(f"{BASE}/projects/{project_id}/proposals/easy", json={}, headers=H(cust_tok), timeout=15)
sc, js = pretty(r)
log(sc == 403, "POST proposals/easy as customer → 403", f"status={sc} detail={js}")


# ==========================================================================
# TASK 3 — Smart Match
# ==========================================================================
print("\n=== TASK 3: GET /api/projects/recommended ===")

mətbəx_body = {
    "title": "Mətbəx dolabı və ada — premium",
    "description": "Blum aksesuarlarla mətbəx",
    "budget": 3500,
    "city": "Bakı",
    "deadline_days": 30,
}
non_match_body = {
    "title": "Bağ evində terasa oturacağı",
    "description": "Ağac əsaslı dekorativ terasa dizaynı — mebel deyil.",
    "budget": 800,
    "city": "Gəncə",
    "deadline_days": 30,
}
r1 = requests.post(f"{BASE}/projects", json=mətbəx_body, headers=H(cust_tok), timeout=15)
r2 = requests.post(f"{BASE}/projects", json=non_match_body, headers=H(cust_tok), timeout=15)
mid = r1.json().get("id")
nid = r2.json().get("id")
log(r1.status_code == 200 and r2.status_code == 200,
    "seed two extra tenders for scoring", f"mətbəx={mid[:8] if mid else '?'} bağ={nid[:8] if nid else '?'}")

r = requests.get(f"{BASE}/projects/recommended?limit=5", headers=H(elmar_tok), timeout=15)
sc, js = pretty(r)
is_list = sc == 200 and isinstance(js, list)
has_scores = is_list and (not js or all("match_score" in p for p in js))
log(is_list and has_scores and (not is_list or len(js) <= 5),
    "GET /projects/recommended?limit=5 as elmar → list with match_score (≤5)",
    f"status={sc} n={len(js) if is_list else 'n/a'} scores={[p.get('match_score') for p in js[:5]] if is_list else '-'}")

if is_list and js:
    rank_map = {p["id"]: idx for idx, p in enumerate(js)}
    if mid in rank_map and nid in rank_map:
        better = rank_map[mid] < rank_map[nid]
        log(better, "Mətbəx tender ranked above non-match tender",
            f"mətbəx_idx={rank_map[mid]} non_idx={rank_map[nid]}")
    elif mid in rank_map and nid not in rank_map:
        log(True, "Mətbəx tender present, non-match filtered out (0 score)",
            f"mətbəx_idx={rank_map[mid]}")
    else:
        log(False, "Expected mətbəx tender in recommended list",
            f"returned_ids={list(rank_map.keys())[:5]}")
else:
    log(False, "recommended list empty, cannot compare ranking", "")

# route-clash vs /projects/{id} — response must be a JSON list, not {detail:'Layihə tapılmadı'}
if is_list:
    log(True, "route /projects/recommended does not clash with /projects/{id}",
        f"response is JSON list (n={len(js)})")
else:
    log(False, "route /projects/recommended clashed with /projects/{id} (non-list body)",
        f"status={sc} body={str(js)[:120]}")

r = requests.get(f"{BASE}/projects/recommended", headers=H(cust_tok), timeout=15)
sc, js = pretty(r)
log(sc == 403, "GET /projects/recommended as customer → 403", f"status={sc} detail={js}")

r = requests.get(f"{BASE}/projects/recommended", timeout=15)
sc, js = pretty(r)
log(sc == 401, "GET /projects/recommended without auth → 401", f"status={sc} detail={js}")


# ==========================================================================
# TASK 4 — Blum Master Tools
# ==========================================================================
print("\n=== TASK 4: /api/blum/templates ===")

REQUIRED_KEYS = {"id", "category", "title", "subtitle", "thumb", "specs", "steps", "video_url", "hardware_brand"}

r = requests.get(f"{BASE}/blum/templates", timeout=15)
sc, js = pretty(r)
is_list = sc == 200 and isinstance(js, list)
count_ok = is_list and len(js) == 6
schema_ok = is_list and all(REQUIRED_KEYS.issubset(item.keys()) for item in js)
brand_ok = is_list and all(item.get("hardware_brand") == "Blum" for item in js)
steps_ok = is_list and all(isinstance(item.get("steps"), list) and len(item["steps"]) > 0 for item in js)
log(is_list and count_ok and schema_ok and brand_ok and steps_ok,
    "GET /api/blum/templates (no auth) → 6 templates, required keys, brand=Blum",
    f"status={sc} n={len(js) if is_list else 'n/a'} schema_ok={schema_ok} brand_ok={brand_ok}")

r = requests.get(f"{BASE}/blum/templates", params={"category": "Menteşə"}, timeout=15)
sc, js = pretty(r)
ids = [t["id"] for t in js] if isinstance(js, list) else []
log(sc == 200 and ids == ["blum-clip-top"],
    "GET /api/blum/templates?category=Menteşə → [blum-clip-top]",
    f"status={sc} ids={ids}")

r = requests.get(f"{BASE}/blum/templates/blum-tandembox", timeout=15)
sc, js = pretty(r)
ok = (sc == 200 and isinstance(js, dict)
      and js.get("id") == "blum-tandembox"
      and REQUIRED_KEYS.issubset(js.keys())
      and js.get("hardware_brand") == "Blum")
log(ok, "GET /api/blum/templates/blum-tandembox → single obj",
    f"status={sc} title={js.get('title') if isinstance(js, dict) else js}")

r = requests.get(f"{BASE}/blum/templates/does-not-exist", timeout=15)
sc, js = pretty(r)
log(sc == 404, "GET /api/blum/templates/does-not-exist → 404", f"status={sc} detail={js}")


# ---- Summary ----
total = len(results)
passed = sum(1 for ok, *_ in results if ok)
print("\n==================================================")
print(f"SUMMARY: {passed}/{total} checks passed")
print("==================================================")
if passed < total:
    print("\nFailures:")
    for ok, label, detail in results:
        if not ok:
            print(f"  ❌ {label} — {detail}")
sys.exit(0 if passed == total else 1)
