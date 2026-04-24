"""
Round 3 re-verification for the Projects / Tender task group.
Focus: GET /api/projects (unauth 200), ProposalCreate with `note`,
ProjectCreate with budget_min/budget_max/deadline_days/city, accept->in_progress.
"""
import os
import sys
import json
import requests

BASE = "https://mebel-marketplace-1.preview.emergentagent.com/api"

CUSTOMER = ("customer@mebelustasi.az", "Demo123!")
MASTER = ("elmar@mebelustasi.az", "Demo123!")
MASTER2 = ("rashad@mebelustasi.az", "Demo123!")
DESIGNER = ("aytən-design@mebelustasi.az", "Demo123!")

passed = []
failed = []


def check(name, cond, detail=""):
    (passed if cond else failed).append((name, detail))
    tag = "PASS" if cond else "FAIL"
    print(f"[{tag}] {name}  {('- ' + detail) if detail else ''}")


def login(email, password):
    r = requests.post(f"{BASE}/auth/login", json={"email": email, "password": password}, timeout=15)
    r.raise_for_status()
    j = r.json()
    return j.get("access_token") or j.get("token")


def H(tok):
    return {"Authorization": f"Bearer {tok}"}


def main():
    # --- Auth
    try:
        cust = login(*CUSTOMER)
        mas = login(*MASTER)
        mas2 = login(*MASTER2)
        des = login(*DESIGNER)
        check("Auth — logged in customer, 2 masters, 1 designer", True)
    except Exception as e:
        check("Auth — login all roles", False, str(e))
        return

    # --- 1) GET /api/projects WITHOUT Authorization header -> 200, open projects
    r = requests.get(f"{BASE}/projects", timeout=15)
    check(
        "GET /api/projects unauth returns 200",
        r.status_code == 200,
        f"status={r.status_code} body={r.text[:200]}",
    )
    if r.status_code == 200:
        data = r.json()
        check(
            "GET /api/projects unauth returns a list",
            isinstance(data, list),
            f"type={type(data).__name__}",
        )
        # Every project returned to unauth callers must be status=open (when present)
        bad = [p for p in data if p.get("status") and p["status"] != "open"]
        check(
            "Unauth project list contains only open projects",
            len(bad) == 0,
            f"non-open entries: {len(bad)}",
        )

    # --- 2) Customer creates project with full RR body
    body = {
        "title": "Yataq otağı üçün qarderob dizaynı",
        "description": "6m² yataq otağı üçün divardan-divara qarderob. Laminat MDF, yumşaq yaxınlaşma.",
        "budget_min": 1500,
        "budget_max": 2500,
        "deadline_days": 21,
        "city": "Bakı",
        "reference_images": [],
    }
    r = requests.post(f"{BASE}/projects", headers=H(cust), json=body, timeout=15)
    check(
        "POST /api/projects with budget_min/max/deadline_days/city -> 200",
        r.status_code == 200,
        f"status={r.status_code} body={r.text[:300]}",
    )
    if r.status_code != 200:
        return
    proj = r.json()
    proj_id = proj["id"]
    # Verify fields persist
    check("Project persists budget_min", proj.get("budget_min") == 1500, f"got {proj.get('budget_min')}")
    check("Project persists budget_max", proj.get("budget_max") == 2500, f"got {proj.get('budget_max')}")
    check("Project persists deadline_days", proj.get("deadline_days") == 21, f"got {proj.get('deadline_days')}")
    check("Project persists city", proj.get("city") == "Bakı", f"got {proj.get('city')}")
    check("Project initial status=open", proj.get("status") == "open", f"got {proj.get('status')}")

    # Verify unauth GET now sees this project
    r = requests.get(f"{BASE}/projects", timeout=15)
    ids = [p["id"] for p in r.json()] if r.status_code == 200 else []
    check(
        "Unauth GET /api/projects includes newly-created open project",
        proj_id in ids,
        f"unauth list size={len(ids)}",
    )

    # --- 3) Master POSTs proposal with {price, timeline_days, note}
    prop_body_note = {
        "price": 2100,
        "timeline_days": 18,
        "note": "Laminatlı MDF, Blum aksesuarları, 2 hissəli quraşdırma. Fotolar var.",
    }
    r = requests.post(
        f"{BASE}/projects/{proj_id}/proposals",
        headers=H(mas),
        json=prop_body_note,
        timeout=15,
    )
    check(
        "POST /api/projects/{id}/proposals with {price, timeline_days, note} -> 200",
        r.status_code == 200,
        f"status={r.status_code} body={r.text[:300]}",
    )
    prop1 = r.json() if r.status_code == 200 else {}
    if prop1:
        check(
            "Proposal stores note/message (from note field)",
            (prop1.get("message") or prop1.get("note") or "").startswith("Laminatlı"),
            f"message={prop1.get('message')!r} note={prop1.get('note')!r}",
        )

    # Second master/designer uses `message` instead — must still work
    prop_body_msg = {
        "price": 1800,
        "timeline_days": 25,
        "message": "Ucuz variant, standart aksesuar.",
    }
    r = requests.post(
        f"{BASE}/projects/{proj_id}/proposals",
        headers=H(mas2),
        json=prop_body_msg,
        timeout=15,
    )
    check(
        "POST proposals with {message} still works -> 200",
        r.status_code == 200,
        f"status={r.status_code} body={r.text[:300]}",
    )
    prop2 = r.json() if r.status_code == 200 else {}

    # Third — designer with neither message nor note (should still accept, empty)
    r = requests.post(
        f"{BASE}/projects/{proj_id}/proposals",
        headers=H(des),
        json={"price": 2000, "timeline_days": 20},
        timeout=15,
    )
    check(
        "POST proposal without message/note still accepted -> 200",
        r.status_code == 200,
        f"status={r.status_code} body={r.text[:200]}",
    )
    prop3 = r.json() if r.status_code == 200 else {}

    # --- 4) List proposals as customer
    r = requests.get(f"{BASE}/projects/{proj_id}/proposals", headers=H(cust), timeout=15)
    check(
        "GET proposals as customer -> 200",
        r.status_code == 200,
        f"status={r.status_code}",
    )
    if r.status_code == 200:
        pl = r.json()
        check(
            "Customer sees all 3 proposals",
            len(pl) == 3,
            f"got {len(pl)} proposals",
        )

    # --- 5) Accept first proposal -> project.status becomes in_progress, others rejected
    if prop1.get("id"):
        r = requests.post(
            f"{BASE}/projects/{proj_id}/proposals/{prop1['id']}/accept",
            headers=H(cust),
            timeout=15,
        )
        check(
            "Customer accepts first proposal -> 200",
            r.status_code == 200,
            f"status={r.status_code} body={r.text[:200]}",
        )
        # Re-fetch project
        r = requests.get(f"{BASE}/projects/{proj_id}", headers=H(cust), timeout=15)
        if r.status_code == 200:
            p = r.json()
            check(
                "Project.status == 'in_progress' after accept",
                p.get("status") == "in_progress",
                f"got status={p.get('status')}",
            )
            check(
                "Project.accepted_proposal_id set",
                p.get("accepted_proposal_id") == prop1["id"],
                f"got {p.get('accepted_proposal_id')}",
            )
        # Verify other proposals now rejected
        r = requests.get(f"{BASE}/projects/{proj_id}/proposals", headers=H(cust), timeout=15)
        if r.status_code == 200:
            pl = r.json()
            by_id = {p["id"]: p for p in pl}
            check(
                "Accepted proposal has status=accepted",
                by_id.get(prop1["id"], {}).get("status") == "accepted",
                f"got {by_id.get(prop1['id'], {}).get('status')}",
            )
            other_ids = [p["id"] for p in pl if p["id"] != prop1["id"]]
            all_rejected = all(by_id[i]["status"] == "rejected" for i in other_ids)
            check(
                "Other proposals cascade to rejected",
                all_rejected,
                f"statuses: {[by_id[i]['status'] for i in other_ids]}",
            )

    # --- 6) Role guards
    # Master cannot create a project
    r = requests.post(f"{BASE}/projects", headers=H(mas), json=body, timeout=15)
    check("Master cannot create project -> 403", r.status_code == 403, f"status={r.status_code}")
    # Customer cannot create a proposal
    r = requests.post(
        f"{BASE}/projects/{proj_id}/proposals",
        headers=H(cust),
        json={"price": 1, "timeline_days": 1, "note": "x"},
        timeout=15,
    )
    check("Customer cannot create proposal -> 403", r.status_code == 403, f"status={r.status_code}")
    # Non-owner customer cannot accept (but project is closed now so 400/404 also OK)
    # Skipped — the project is already accepted.

    # --- Summary
    print("\n=== SUMMARY ===")
    print(f"Passed: {len(passed)}")
    print(f"Failed: {len(failed)}")
    if failed:
        print("\nFailures:")
        for n, d in failed:
            print(f"  - {n}: {d}")
    sys.exit(0 if not failed else 1)


if __name__ == "__main__":
    main()
