#====================================================================================================
# START - Testing Protocol - DO NOT EDIT OR REMOVE THIS SECTION
#====================================================================================================

# THIS SECTION CONTAINS CRITICAL TESTING INSTRUCTIONS FOR BOTH AGENTS
# BOTH MAIN_AGENT AND TESTING_AGENT MUST PRESERVE THIS ENTIRE BLOCK

# Communication Protocol:
# If the `testing_agent` is available, main agent should delegate all testing tasks to it.
#
# You have access to a file called `test_result.md`. This file contains the complete testing state
# and history, and is the primary means of communication between main and the testing agent.
#
# Main and testing agents must follow this exact format to maintain testing data. 
# The testing data must be entered in yaml format Below is the data structure:
# 
## user_problem_statement: {problem_statement}
## backend:
##   - task: "Task name"
##     implemented: true
##     working: true  # or false or "NA"
##     file: "file_path.py"
##     stuck_count: 0
##     priority: "high"  # or "medium" or "low"
##     needs_retesting: false
##     status_history:
##         -working: true  # or false or "NA"
##         -agent: "main"  # or "testing" or "user"
##         -comment: "Detailed comment about status"
##
## frontend:
##   - task: "Task name"
##     implemented: true
##     working: true  # or false or "NA"
##     file: "file_path.js"
##     stuck_count: 0
##     priority: "high"  # or "medium" or "low"
##     needs_retesting: false
##     status_history:
##         -working: true  # or false or "NA"
##         -agent: "main"  # or "testing" or "user"
##         -comment: "Detailed comment about status"
##
## metadata:
##   created_by: "main_agent"
##   version: "1.0"
##   test_sequence: 0
##   run_ui: false
##
## test_plan:
##   current_focus:
##     - "Task name 1"
##     - "Task name 2"
##   stuck_tasks:
##     - "Task name with persistent issues"
##   test_all: false
##   test_priority: "high_first"  # or "sequential" or "stuck_first"
##
## agent_communication:
##     -agent: "main"  # or "testing" or "user"
##     -message: "Communication message between agents"

# Protocol Guidelines for Main agent
#
# 1. Update Test Result File Before Testing:
#    - Main agent must always update the `test_result.md` file before calling the testing agent
#    - Add implementation details to the status_history
#    - Set `needs_retesting` to true for tasks that need testing
#    - Update the `test_plan` section to guide testing priorities
#    - Add a message to `agent_communication` explaining what you've done
#
# 2. Incorporate User Feedback:
#    - When a user provides feedback that something is or isn't working, add this information to the relevant task's status_history
#    - Update the working status based on user feedback
#    - If a user reports an issue with a task that was marked as working, increment the stuck_count
#    - Whenever user reports issue in the app, if we have testing agent and task_result.md file so find the appropriate task for that and append in status_history of that task to contain the user concern and problem as well 
#
# 3. Track Stuck Tasks:
#    - Monitor which tasks have high stuck_count values or where you are fixing same issue again and again, analyze that when you read task_result.md
#    - For persistent issues, use websearch tool to find solutions
#    - Pay special attention to tasks in the stuck_tasks list
#    - When you fix an issue with a stuck task, don't reset the stuck_count until the testing agent confirms it's working
#
# 4. Provide Context to Testing Agent:
#    - When calling the testing agent, provide clear instructions about:
#      - Which tasks need testing (reference the test_plan)
#      - Any authentication details or configuration needed
#      - Specific test scenarios to focus on
#      - Any known issues or edge cases to verify
#
# 5. Call the testing agent with specific instructions referring to test_result.md
#
# IMPORTANT: Main agent must ALWAYS update test_result.md BEFORE calling the testing agent, as it relies on this file to understand what to test next.

#====================================================================================================
# END - Testing Protocol - DO NOT EDIT OR REMOVE THIS SECTION
#====================================================================================================



#====================================================================================================
# Testing Data - Main Agent and testing sub agent both should log testing data below this section
#====================================================================================================

user_problem_statement: |
  Mebel Hub Azerbaijan (Mebel Ustası) — multi-vendor B2B/B2C marketplace for the furniture industry.
  Stage 2 (Cutting Orders), Stage 4 (Tender/Job Board), Stage 5 (Escrow QR + Multi-vendor Delivery Quotes),
  Bolt/Yango mock pricing, and Mebelist AI Chatbot (Gemini via Emergent LLM Key) were just implemented
  and need end-to-end backend validation before UI testing.

backend:
  - task: "Cutting Orders workflow (estimate, create, list, status transitions)"
    implemented: true
    working: false
    file: "/app/backend/server.py"
    stuck_count: 1
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "Endpoints at /api/cutting-orders/estimate, POST /api/cutting-orders, GET /api/cutting-orders, PATCH /api/cutting-orders/{id}/status. A master selects a sex (CNC shop) and optionally an MDF supplier; server returns cost estimate (MDF + kesim + edging) and persists an order."
      - working: false
        agent: "testing"
        comment: |
          Core flow works (estimate calculation, create, list-by-role, PATCH as sex owner, 403 for other master) BUT there are multiple SCHEMA MISMATCHES vs the review-request spec:
          1. Request body mismatch: review-request uses `{sex_id, supplier_id, panels:[{name, w_mm, h_mm, qty, edging_mm}]}` but server expects `{sex_id, material, pieces:[{name, length_mm, width_mm, quantity, edge_banding_sides, holes}]}` — `supplier_id`/`panels` payload returns 422 (material required, panels not recognised).
          2. Estimate response fields: server returns `cutting_cost, edge_banding_cost, drilling_cost, total_cutting_m, total_edge_banding_m, total_holes, total` but review-request expects `mdf_cost, kesim_cost, edging_cost, total`. `mdf_cost` in particular is never calculated — even though `supplier_id` is supposedly used for MDF, the server never reads it.
          3. Status enum mismatch: server's CuttingStatus is `pending|at_sex|ready|delivered`; review-request expected `pending -> accepted -> in_progress -> ready`. PATCH with `accepted` or `in_progress` returns 422.
          4. No `release_code` is generated for cutting orders (review-request mentioned release_code on creation).
          Authorisation checks (sex-owner only, 403 for other master) work correctly. Frontend screen `cutting-new` cannot rely on review-request contract until these are reconciled.

  - task: "Projects / Tender (Job Board) — create, list, proposals, accept"
    implemented: true
    working: false
    file: "/app/backend/server.py"
    stuck_count: 1
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "POST /api/projects (customer), GET /api/projects (public filter open), GET /api/projects/{id}, POST /api/projects/{id}/proposals (master/designer), GET proposals, POST accept."
      - working: false
        agent: "testing"
        comment: |
          Core flow works end-to-end (customer creates project, master+designer propose, customer accepts → other proposals cascade to rejected; role guards enforce 403 correctly for master creating / customer proposing / non-owner accepting). BUT deviations from review-request spec:
          1. GET /api/projects requires auth (returns 401 without token); review-request expected it to be a public list of open projects.
          2. ProjectCreate schema accepts `title, description, budget, reference_images, preferred_city` only. review-request sent `budget_min, budget_max, deadline_days, city`. Pydantic silently drops the extras so the create succeeds but the min/max budget and deadline are NEVER persisted — this will break the UI filter/sorting by deadline.
          3. ProposalCreate requires `message`; review-request sent `note` → 422. Either rename or accept both.
          4. After accept, project status is set to `accepted`; review-request expected `in_progress`.
          These are all schema contract deviations, not server bugs per se, but they must be fixed before the web/mobile screens can be integrated against the review-request UX.

  - task: "Escrow QR release flow"
    implemented: true
    working: false
    file: "/app/backend/server.py"
    stuck_count: 1
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "POST /api/orders/{order_id}/release — customer provides release_code. Orders carry a release_code on creation and moving to delivered should require the code."
      - working: false
        agent: "testing"
        comment: |
          CRITICAL BUG — escrow cannot actually be released. `/api/orders/checkout` creates orders WITHOUT setting a `release_code` (the field defaults to "" via the Pydantic Order model but is not persisted because checkout builds its own dict and never writes `release_code` nor `escrow_status`). Consequently:
          - Returned orders and GET /api/orders/{id} both have `release_code == ""` (or missing).
          - POST /api/orders/{id}/release with any non-empty code returns 400 "Kod yanlışdır" (the wrong-code check passes but the correct-code path is unreachable because there IS no code).
          - The review-request requirement "release with correct code → status delivered" is therefore untestable and currently broken.
          Fix: in checkout, generate `release_code = secrets.token_hex(3).upper()` (or similar) per order and persist with `escrow_status="held"` on each order document.

  - task: "Multi-vendor delivery quote (Bolt / Yango / Planet Group mock)"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "POST /api/delivery/quote — input {from_city, to_city, weight_kg?} -> returns three options with price/eta. Heuristic mock only. Also PUT /api/me/free-shipping lets a vendor set their free-delivery threshold."
      - working: true
        agent: "testing"
        comment: |
          Works when given the actual payload. Issues to flag:
          1. `/api/delivery/quote` requires `items_total` in the body; the review-request body `{from_city, to_city, weight_kg}` triggers 422. Consider making `items_total` optional (default 0) so the delivery-only UI can fetch a ballpark quote without a cart.
          2. Option objects use `provider` values `Bolt|Yango|Planet Group` (review-request wrote "bolt, yango, planet_group"); all three are present with `price`, `original_price`, `eta_min`, `vehicle`, `free_applied` — functionally equivalent.
          3. PUT /api/me/free-shipping: body schema is `{free_shipping_threshold}`, not `{threshold}` as the review-request wrote. Server accepted an empty body (RR `{threshold:150}`) but silently treated threshold as null. With the correct field it persists and subsequent `/api/delivery/quote` with that `vendor_id` and `items_total >= 150` correctly returns `free_applied=true` and zeros out prices.

  - task: "Mebelist AI chat (Gemini via Emergent LLM Key)"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "POST /api/ai/chat — {session_id, message}. Uses emergentintegrations with gemini-3-flash-preview. GET /api/ai/history/{session_id} for replay."
      - working: true
        agent: "testing"
        comment: |
          Works. POST /api/ai/chat with `{session_id, message: "Salam, mənə 60x60 şkaf üçün neçə vida lazımdır?"}` returned a non-empty Azerbaijani reply from Gemini within ~2s. GET /api/ai/history/{session_id} returns the stored row with `message` + `reply` keys. Minor: history rows are stored as a single document per turn (user + assistant combined) rather than as two separate messages; the review-request spec's wording ("should include both the user message and assistant response") is satisfied by the single-document representation but the client must render both `message` and `reply` fields. Gemini LLM integration is real (not mocked).

  - task: "Existing auth + 7 roles + role-based directory"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
      - working: true
        agent: "main"
        comment: "Already working in previous runs but should be lightly re-verified with demo creds from /app/memory/test_credentials.md."
      - working: true
        agent: "testing"
        comment: "Re-verified. Login + /auth/me OK for customer, master (elmar), sex (cnc-sabunchu), supplier (mdf), designer (aytən), admin — all return correct roles. bcrypt hashes present (from seed), JWT 7-day tokens issued."

frontend:
  - task: "New screens: cutting-new, projects, project/[id], ai-chat, orders QR"
    implemented: true
    working: "NA"
    file: "/app/frontend/app/"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "UI not yet tested. Wait for user go-ahead before invoking expo_frontend_testing_agent."

metadata:
  created_by: "main_agent"
  version: "1.0"
  test_sequence: 1
  run_ui: false

test_plan:
  current_focus:
    - "Cutting Orders workflow (estimate, create, list, status transitions)"
    - "Projects / Tender (Job Board) — create, list, proposals, accept"
    - "Escrow QR release flow"
    - "Multi-vendor delivery quote (Bolt / Yango / Planet Group mock)"
    - "Mebelist AI chat (Gemini via Emergent LLM Key)"
  stuck_tasks: []
  test_all: false
  test_priority: "high_first"

agent_communication:
  - agent: "main"
    message: |
      Please test the 5 new backend task groups above. Use the demo credentials in
      /app/memory/test_credentials.md — everyone uses password Demo123! (admin is Admin123!).

      Suggested flows:
        1. Auth smoke: login as customer@, elmar@ (master), cnc-sabunchu@ (sex), mdf@ (supplier).
        2. Cutting: as master, POST /api/cutting-orders/estimate with sex_id/supplier_id + 2 panels,
           then POST /api/cutting-orders, then PATCH status as the sex owner.
        3. Tender: as customer create POST /api/projects; as master POST proposal;
           as customer accept -> other proposals rejected.
        4. Escrow: checkout an order as customer, fetch release_code, then POST /api/orders/{id}/release.
        5. Delivery: POST /api/delivery/quote Bakı -> Gəncə, 20kg — expect 3 options.
        6. AI: POST /api/ai/chat {session_id, "Salam"} — expect Azerbaijani response.
      Flag any 500s, missing fields, or permission leaks. No frontend testing yet.

  - agent: "testing"
    message: |
      Completed backend test run against https://mebel-marketplace-1.preview.emergentagent.com/api.
      39/50 checks pass; headline results below.

      ✅ Working: auth (6/6 roles), directory, delivery quote+free-shipping (once correct body sent),
      AI chat (real Gemini reply in Azerbaijani), core cutting and projects flows, role-based 403s.

      ❌ Critical bugs / contract gaps that block review-request acceptance:

      1) **Escrow release is broken**: /api/orders/checkout does NOT generate or persist a
         `release_code` on orders. GET /api/orders/{id} shows release_code=''. POST /api/orders/{id}/release
         with the "correct" code is therefore unreachable — only the wrong-code 400 path works.
         Fix in checkout() in /app/backend/server.py: add
             `"release_code": secrets.token_hex(3).upper(), "escrow_status": "held"`
         to each order_doc, and return `release_code` in the checkout response.

      2) **Cutting Orders — schema does not match review-request contract**:
         - Body: server wants `{material, pieces:[length_mm,width_mm,quantity,edge_banding_sides,holes]}`
           but spec sends `{supplier_id, panels:[w_mm,h_mm,qty,edging_mm]}`.
         - Estimate: returns `cutting_cost, edge_banding_cost, drilling_cost, total` — no `mdf_cost`,
           `kesim_cost`, `edging_cost` fields. `supplier_id` is accepted and silently ignored (no MDF cost
           ever computed even when MDF supplier_id is provided).
         - Status enum: server enforces `pending|at_sex|ready|delivered`; spec requires
           `accepted` and `in_progress` transitions — both return 422.
         - No `release_code` is issued on the cutting order.

      3) **Projects — schema mismatches**:
         - ProjectCreate silently drops `budget_min/budget_max/deadline_days/city` (not in model);
           only `budget` and `preferred_city` are persisted. UI will lose fields.
         - ProposalCreate requires `message`; spec uses `note` → 422. Rename or accept alias.
         - After accept, project.status = `"accepted"`; spec expects `"in_progress"`.
         - GET /api/projects requires auth (401 without Bearer); spec expected a public open-projects list.

      4) **Delivery quote** requires `items_total` — review-request body without it → 422.
         Consider defaulting items_total to 0 so a standalone quote request works.
         PUT /api/me/free-shipping uses `{free_shipping_threshold}` not spec's `{threshold}` —
         the RR-shaped body is accepted but writes null, silently failing.

      5) Minor: AI history rows are single documents with both `message` and `reply` per turn.
         Clients must render both fields — works but different from "separate user/assistant messages".

      All other auth, role, and permission checks work. Backend is healthy (no 500s).
      These are mostly schema/contract fixes and one real escrow bug — no deep library issues;
      no websearch needed.