# Mebel Ustası — PRD

## Vision
Multi-vendor marketplace for Azerbaijan connecting furniture hardware vendors (İKEL MT featured), master craftsmen (ustalar), and end customers in one mobile-first platform.

## MVP Scope (delivered — Layers 1–4)
### Roles
- **Customer (Müştəri)** — browse hardware, hire masters, request quotes, checkout
- **Master (Usta)** — manage portfolio, receive quote requests, shop B2B
- **Vendor (Mağaza)** — manage product catalog, fulfil orders
- **Admin** — seeded

### Features
1. **Auth** — JWT (Bearer), email/password, role selected at registration, role-based dashboards
2. **Catalog** — hardware list with search + filter by brand/category/price, İKEL MT pinned first
3. **Master Directory** — browse, view profile with portfolio gallery, "Request a Quote" → creates Quote record
4. **Cart** — grouped by vendor (multi-vendor split visible), persisted in AsyncStorage
5. **Multi-vendor Checkout** — splits cart by vendor, creates one Order per vendor sharing a `master_order_id`, returns WhatsApp-style confirmation message, decrements stock
6. **Orders** — customer sees own, vendor sees incoming; vendor can advance status: pending → confirmed → shipped → delivered
7. **Vendor Dashboard** — CRUD products (auto-pins İKEL MT brand)
8. **Master Dashboard** — edit bio, specialties, portfolio photos (up to 20), avatar
9. **Quotes** — customer creates, master sees incoming

### Data Collections
- `users` (id, email, name, role, phone, city, vendor_name, bio, specialties[], portfolio[], rating, reviews_count, verified, avatar)
- `products` (id, vendor_id, vendor_name, name, category, brand, sku, unit_price, box_price, box_quantity, stock, description, image, pinned)
- `orders` (id, master_order_id, customer_id, vendor_id, items[], total, status, shipping_address, shipping_city, phone)
- `quotes` (id, customer_id, master_id, title, description, budget, reference_images[], status)

### Tech Stack
- **Frontend**: Expo 54, Expo Router, React Native 0.81, AsyncStorage, Ionicons
- **Backend**: FastAPI, Motor (async Mongo), bcrypt, PyJWT
- **Design**: Navy blue `#0A192F` + Silver `#C0C0C0` + Gold pin accents; mobile-first
- **Language**: Azerbaijani

## Next Layers (pending)
- ✅ Layer 1 — Mebel Hub ecosystem roles (supplier subtypes, sex, factory, designer, technician) — COMPLETE
- Layer 2: Cutting Request workflow (MDF buy → auto-forward dimensions to CNC sex, status tracker, linear-meter price calculator)
- Layer 3: Technical Assets marketplace (machinery buy/sell, technician scheduling)
- Layer 4: Custom Furniture Job Board (3D/sketch → designer bids → material list + İKEL suggestion)
- Layer 5: Planet Group Logistics Engine (consolidation orders, QR-release escrow)
- Layer 5 (Master rating reviews, verified badge automation)
- Layer 6: Real-time Job Board + proposals
- Layer 7: Super-Admin Command Center with Google Maps
- Layer 8: AI Procurement Assistant (Claude Sonnet 4.5) — sketch → Bill of Materials
- Layer 9: Escrow Wallet, vendor payouts, BNPL
- Layer 10: Planet Group Baku global sync, China pre-order, container bookings

## Business Enhancement Hook
Every non-İKEL product page can upsell the equivalent İKEL MT SKU at the top of search results — increasing İKEL margin on every cross-vendor sale (already implemented via `pinned` flag sort).
