from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import uuid
import logging
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Literal

import bcrypt
import jwt
import secrets
from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Query
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, EmailStr, Field

# ---------- Config ----------
MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ["DB_NAME"]
JWT_SECRET = os.environ["JWT_SECRET"]
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days for mobile convenience

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

app = FastAPI(title="Mebel Ustası API")
api_router = APIRouter(prefix="/api")
security = HTTPBearer(auto_error=False)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger("mebel")


# ---------- Utils ----------
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


def create_access_token(user_id: str, email: str, role: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
        "type": "access",
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def clean(doc: dict) -> dict:
    """Remove Mongo _id from a returned document."""
    if doc and "_id" in doc:
        doc.pop("_id", None)
    return doc


# ---------- Models ----------
Role = Literal[
    "customer", "master", "supplier", "sex", "factory",
    "designer", "technician", "admin",
    # legacy (migrated on startup to supplier)
    "vendor",
]
SupplierType = Literal["accessories", "mdf_laminate", "wood_timber"]
OrderStatus = Literal["pending", "confirmed", "shipped", "delivered", "cancelled"]


class UserRegister(BaseModel):
    name: str
    email: EmailStr
    password: str = Field(min_length=6)
    role: Role
    phone: Optional[str] = None
    city: Optional[str] = "Bakı"
    # role-specific optional hints at registration
    supplier_type: Optional[SupplierType] = None
    services: Optional[List[str]] = None  # sex: cutting, edge_banding, drilling
    capacity: Optional[str] = None  # factory: small, medium, large
    machine_expertise: Optional[List[str]] = None  # technician


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserPublic(BaseModel):
    id: str
    name: str
    email: EmailStr
    role: Role
    phone: Optional[str] = None
    city: Optional[str] = None
    # supplier / vendor (legacy)
    vendor_name: Optional[str] = None
    supplier_type: Optional[SupplierType] = None
    # master / designer
    bio: Optional[str] = None
    specialties: List[str] = []
    portfolio: List[str] = []
    rating: float = 0.0
    reviews_count: int = 0
    verified: bool = False
    avatar: Optional[str] = None
    # sex (cutting shop)
    services: List[str] = []
    price_cutting_per_m: Optional[float] = None
    price_edge_banding_per_m: Optional[float] = None
    price_drilling_per_hole: Optional[float] = None
    # factory
    capacity: Optional[str] = None
    certifications: List[str] = []
    # technician
    machine_expertise: List[str] = []
    visit_fee: Optional[float] = None
    created_at: datetime


class AuthResponse(BaseModel):
    token: str
    user: UserPublic


class ProductCreate(BaseModel):
    name: str
    category: str
    brand: str
    sku: str
    unit_price: float
    box_price: Optional[float] = None
    box_quantity: Optional[int] = None
    stock: int = 0
    description: Optional[str] = None
    image: Optional[str] = None  # URL or base64


class ProductUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    brand: Optional[str] = None
    sku: Optional[str] = None
    unit_price: Optional[float] = None
    box_price: Optional[float] = None
    box_quantity: Optional[int] = None
    stock: Optional[int] = None
    description: Optional[str] = None
    image: Optional[str] = None


class Product(BaseModel):
    id: str
    vendor_id: str
    vendor_name: str
    name: str
    category: str
    brand: str
    sku: str
    unit_price: float
    box_price: Optional[float] = None
    box_quantity: Optional[int] = None
    stock: int
    description: Optional[str] = None
    image: Optional[str] = None
    pinned: bool = False
    created_at: datetime


class MasterProfileUpdate(BaseModel):
    bio: Optional[str] = None
    specialties: Optional[List[str]] = None
    portfolio: Optional[List[str]] = None
    avatar: Optional[str] = None
    phone: Optional[str] = None
    city: Optional[str] = None


class CartItem(BaseModel):
    product_id: str
    quantity: int = Field(ge=1)


class CheckoutRequest(BaseModel):
    items: List[CartItem]
    shipping_address: str
    shipping_city: str
    phone: str
    notes: Optional[str] = None
    consolidated_delivery: bool = False  # Planet Group consolidation


class OrderItem(BaseModel):
    product_id: str
    product_name: str
    brand: str
    image: Optional[str] = None
    unit_price: float
    quantity: int
    subtotal: float


class Order(BaseModel):
    id: str
    master_order_id: str
    consolidation_id: Optional[str] = None
    customer_id: str
    customer_name: str
    vendor_id: str
    vendor_name: str
    items: List[OrderItem]
    total: float
    status: OrderStatus
    escrow_status: Literal["held", "released", "refunded"] = "held"
    release_code: str = ""
    shipping_address: str
    shipping_city: str
    phone: str
    notes: Optional[str] = None
    created_at: datetime


class QuoteCreate(BaseModel):
    master_id: str
    title: str
    description: str
    budget: Optional[float] = None
    reference_images: List[str] = []


class Quote(BaseModel):
    id: str
    customer_id: str
    customer_name: str
    master_id: str
    master_name: str
    title: str
    description: str
    budget: Optional[float] = None
    reference_images: List[str] = []
    status: Literal["pending", "accepted", "rejected", "completed"] = "pending"
    created_at: datetime


# ---------- Auth Dependency ----------
async def get_current_user(creds: Optional[HTTPAuthorizationCredentials] = Depends(security)) -> dict:
    if not creds or not creds.credentials:
        raise HTTPException(status_code=401, detail="Avtorizasiya tələb olunur")
    token = creds.credentials
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Yanlış token növü")
        user = await db.users.find_one({"id": payload["sub"]})
        if not user:
            raise HTTPException(status_code=401, detail="İstifadəçi tapılmadı")
        user.pop("_id", None)
        user.pop("password_hash", None)
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token müddəti bitib")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Yanlış token")


def require_role(*roles: str):
    async def _inner(user: dict = Depends(get_current_user)):
        if user.get("role") not in roles:
            raise HTTPException(status_code=403, detail="İcazə yoxdur")
        return user
    return _inner


# ---------- Routes: Auth ----------
@api_router.post("/auth/register", response_model=AuthResponse)
async def register(body: UserRegister):
    email = body.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="Bu email artıq qeydiyyatdan keçib")
    user_id = str(uuid.uuid4())
    # Normalize legacy "vendor" → "supplier"
    role = "supplier" if body.role == "vendor" else body.role
    # Default supplier_type to "accessories" for suppliers without explicit type
    supplier_type = None
    if role == "supplier":
        supplier_type = body.supplier_type or "accessories"
    doc = {
        "id": user_id,
        "email": email,
        "name": body.name,
        "password_hash": hash_password(body.password),
        "role": role,
        "phone": body.phone,
        "city": body.city or "Bakı",
        "vendor_name": body.name if role in ("supplier", "factory") else None,
        "supplier_type": supplier_type,
        "bio": "",
        "specialties": [],
        "portfolio": [],
        "rating": 0.0,
        "reviews_count": 0,
        "verified": False,
        "avatar": None,
        "services": body.services or [],
        "price_cutting_per_m": None,
        "price_edge_banding_per_m": None,
        "price_drilling_per_hole": None,
        "capacity": body.capacity if role == "factory" else None,
        "certifications": [],
        "machine_expertise": body.machine_expertise or [],
        "visit_fee": None,
        "created_at": datetime.now(timezone.utc),
    }
    await db.users.insert_one(doc)
    token = create_access_token(user_id, email, role)
    doc.pop("_id", None)
    doc.pop("password_hash", None)
    return {"token": token, "user": doc}


@api_router.post("/auth/login", response_model=AuthResponse)
async def login(body: UserLogin):
    email = body.email.lower()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Email və ya parol yanlışdır")
    token = create_access_token(user["id"], email, user["role"])
    user.pop("_id", None)
    user.pop("password_hash", None)
    return {"token": token, "user": user}


@api_router.get("/auth/me", response_model=UserPublic)
async def me(user: dict = Depends(get_current_user)):
    return user


# ---------- Routes: Products ----------
@api_router.get("/products", response_model=List[Product])
async def list_products(
    category: Optional[str] = None,
    brand: Optional[str] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    search: Optional[str] = None,
    vendor_id: Optional[str] = None,
    limit: int = Query(100, le=200),
):
    q: dict = {}
    if category:
        q["category"] = category
    if brand:
        q["brand"] = brand
    if vendor_id:
        q["vendor_id"] = vendor_id
    if min_price is not None or max_price is not None:
        pr: dict = {}
        if min_price is not None:
            pr["$gte"] = min_price
        if max_price is not None:
            pr["$lte"] = max_price
        q["unit_price"] = pr
    if search:
        q["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"brand": {"$regex": search, "$options": "i"}},
            {"sku": {"$regex": search, "$options": "i"}},
        ]
    # Pinned (İKEL MT) first, then newest
    cursor = db.products.find(q, {"_id": 0}).sort([("pinned", -1), ("created_at", -1)]).limit(limit)
    return [p async for p in cursor]


@api_router.get("/products/categories")
async def product_categories():
    cats = await db.products.distinct("category")
    brands = await db.products.distinct("brand")
    return {"categories": sorted(cats), "brands": sorted(brands)}


@api_router.get("/products/{product_id}", response_model=Product)
async def get_product(product_id: str):
    p = await db.products.find_one({"id": product_id}, {"_id": 0})
    if not p:
        raise HTTPException(status_code=404, detail="Məhsul tapılmadı")
    return p


@api_router.post("/products", response_model=Product)
async def create_product(body: ProductCreate, user: dict = Depends(require_role("supplier", "vendor", "admin"))):
    pid = str(uuid.uuid4())
    doc = {
        "id": pid,
        "vendor_id": user["id"],
        "vendor_name": user.get("vendor_name") or user["name"],
        **body.model_dump(),
        "pinned": (body.brand or "").strip().upper() == "İKEL MT" or (body.brand or "").strip().upper() == "IKEL MT",
        "created_at": datetime.now(timezone.utc),
    }
    await db.products.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api_router.put("/products/{product_id}", response_model=Product)
async def update_product(product_id: str, body: ProductUpdate, user: dict = Depends(require_role("supplier", "vendor", "admin"))):
    p = await db.products.find_one({"id": product_id})
    if not p:
        raise HTTPException(status_code=404, detail="Məhsul tapılmadı")
    if user["role"] != "admin" and p["vendor_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Yalnız öz məhsullarınızı redaktə edə bilərsiniz")
    update = {k: v for k, v in body.model_dump(exclude_unset=True).items() if v is not None}
    if "brand" in update:
        update["pinned"] = update["brand"].strip().upper() in ("İKEL MT", "IKEL MT")
    await db.products.update_one({"id": product_id}, {"$set": update})
    p = await db.products.find_one({"id": product_id}, {"_id": 0})
    return p


@api_router.delete("/products/{product_id}")
async def delete_product(product_id: str, user: dict = Depends(require_role("supplier", "vendor", "admin"))):
    p = await db.products.find_one({"id": product_id})
    if not p:
        raise HTTPException(status_code=404, detail="Məhsul tapılmadı")
    if user["role"] != "admin" and p["vendor_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="İcazə yoxdur")
    await db.products.delete_one({"id": product_id})
    return {"ok": True}


# ---------- Routes: Masters ----------
@api_router.get("/masters", response_model=List[UserPublic])
async def list_masters(search: Optional[str] = None, city: Optional[str] = None):
    q: dict = {"role": "master"}
    if city:
        q["city"] = city
    if search:
        q["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"specialties": {"$regex": search, "$options": "i"}},
            {"bio": {"$regex": search, "$options": "i"}},
        ]
    cursor = db.users.find(q, {"_id": 0, "password_hash": 0}).sort([("verified", -1), ("rating", -1)])
    return [m async for m in cursor]


@api_router.get("/masters/{master_id}", response_model=UserPublic)
async def get_master(master_id: str):
    m = await db.users.find_one({"id": master_id, "role": "master"}, {"_id": 0, "password_hash": 0})
    if not m:
        raise HTTPException(status_code=404, detail="Usta tapılmadı")
    return m


@api_router.put("/masters/me", response_model=UserPublic)
async def update_master_profile(body: MasterProfileUpdate, user: dict = Depends(require_role("master"))):
    update = {k: v for k, v in body.model_dump(exclude_unset=True).items() if v is not None}
    if update:
        await db.users.update_one({"id": user["id"]}, {"$set": update})
    m = await db.users.find_one({"id": user["id"]}, {"_id": 0, "password_hash": 0})
    return m


# ---------- Routes: Orders (Multi-vendor checkout) ----------
@api_router.post("/orders/checkout")
async def checkout(body: CheckoutRequest, user: dict = Depends(require_role("customer", "master"))):
    if not body.items:
        raise HTTPException(status_code=400, detail="Səbət boşdur")

    # Fetch products and group by vendor
    product_ids = [it.product_id for it in body.items]
    prods = {p["id"]: p async for p in db.products.find({"id": {"$in": product_ids}}, {"_id": 0})}
    if len(prods) != len(set(product_ids)):
        raise HTTPException(status_code=400, detail="Bəzi məhsullar tapılmadı")

    groups: dict = {}
    for it in body.items:
        p = prods[it.product_id]
        if it.quantity > p["stock"]:
            raise HTTPException(status_code=400, detail=f"Kifayət qədər stok yoxdur: {p['name']}")
        groups.setdefault(p["vendor_id"], {"vendor_name": p["vendor_name"], "items": []})
        groups[p["vendor_id"]]["items"].append({
            "product_id": p["id"],
            "product_name": p["name"],
            "brand": p["brand"],
            "image": p.get("image"),
            "unit_price": p["unit_price"],
            "quantity": it.quantity,
            "subtotal": round(p["unit_price"] * it.quantity, 2),
        })

    master_order_id = str(uuid.uuid4())
    orders_created = []
    for vendor_id, g in groups.items():
        total = round(sum(i["subtotal"] for i in g["items"]), 2)
        order_doc = {
            "id": str(uuid.uuid4()),
            "master_order_id": master_order_id,
            "customer_id": user["id"],
            "customer_name": user["name"],
            "vendor_id": vendor_id,
            "vendor_name": g["vendor_name"],
            "items": g["items"],
            "total": total,
            "status": "pending",
            "shipping_address": body.shipping_address,
            "shipping_city": body.shipping_city,
            "phone": body.phone,
            "notes": body.notes,
            "created_at": datetime.now(timezone.utc),
        }
        await db.orders.insert_one(order_doc)
        # decrement stock
        for it in g["items"]:
            await db.products.update_one({"id": it["product_id"]}, {"$inc": {"stock": -it["quantity"]}})
        order_doc.pop("_id", None)
        orders_created.append(order_doc)

    return {
        "master_order_id": master_order_id,
        "orders": orders_created,
        "message": f"Sifarişiniz Mebel Ustası-da təsdiqləndi. Çatdırılma təşkil edilir. ({len(orders_created)} mağaza)",
    }


@api_router.get("/orders", response_model=List[Order])
async def list_orders(user: dict = Depends(get_current_user)):
    if user["role"] in ("vendor", "supplier"):
        q = {"vendor_id": user["id"]}
    elif user["role"] == "admin":
        q = {}
    else:
        q = {"customer_id": user["id"]}
    cursor = db.orders.find(q, {"_id": 0}).sort("created_at", -1)
    return [o async for o in cursor]


@api_router.get("/orders/{order_id}", response_model=Order)
async def get_order(order_id: str, user: dict = Depends(get_current_user)):
    o = await db.orders.find_one({"id": order_id}, {"_id": 0})
    if not o:
        raise HTTPException(status_code=404, detail="Sifariş tapılmadı")
    if user["role"] != "admin" and o["customer_id"] != user["id"] and o["vendor_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="İcazə yoxdur")
    return o


@api_router.patch("/orders/{order_id}/status")
async def update_order_status(order_id: str, status: OrderStatus, user: dict = Depends(get_current_user)):
    o = await db.orders.find_one({"id": order_id})
    if not o:
        raise HTTPException(status_code=404, detail="Sifariş tapılmadı")
    if user["role"] != "admin" and o["vendor_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="İcazə yoxdur")
    await db.orders.update_one({"id": order_id}, {"$set": {"status": status}})
    return {"ok": True, "status": status}


# ---------- Routes: Quotes ----------
@api_router.post("/quotes", response_model=Quote)
async def create_quote(body: QuoteCreate, user: dict = Depends(require_role("customer"))):
    master = await db.users.find_one({"id": body.master_id, "role": "master"})
    if not master:
        raise HTTPException(status_code=404, detail="Usta tapılmadı")
    qid = str(uuid.uuid4())
    doc = {
        "id": qid,
        "customer_id": user["id"],
        "customer_name": user["name"],
        "master_id": body.master_id,
        "master_name": master["name"],
        "title": body.title,
        "description": body.description,
        "budget": body.budget,
        "reference_images": body.reference_images,
        "status": "pending",
        "created_at": datetime.now(timezone.utc),
    }
    await db.quotes.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api_router.get("/quotes", response_model=List[Quote])
async def list_quotes(user: dict = Depends(get_current_user)):
    if user["role"] == "master":
        q = {"master_id": user["id"]}
    elif user["role"] == "customer":
        q = {"customer_id": user["id"]}
    else:
        q = {}
    cursor = db.quotes.find(q, {"_id": 0}).sort("created_at", -1)
    return [x async for x in cursor]


# ---------- Routes: Users Directory (Mebel Hub) ----------
DIRECTORY_ROLES = {
    "supplier", "sex", "factory", "designer", "technician", "master",
}


class DirectoryProfileUpdate(BaseModel):
    bio: Optional[str] = None
    specialties: Optional[List[str]] = None
    portfolio: Optional[List[str]] = None
    avatar: Optional[str] = None
    phone: Optional[str] = None
    city: Optional[str] = None
    # sex-specific
    services: Optional[List[str]] = None
    price_cutting_per_m: Optional[float] = None
    price_edge_banding_per_m: Optional[float] = None
    price_drilling_per_hole: Optional[float] = None
    # factory
    capacity: Optional[str] = None
    certifications: Optional[List[str]] = None
    # technician
    machine_expertise: Optional[List[str]] = None
    visit_fee: Optional[float] = None
    # supplier
    supplier_type: Optional[SupplierType] = None
    vendor_name: Optional[str] = None


@api_router.get("/directory/{role}", response_model=List[UserPublic])
async def directory(role: str, search: Optional[str] = None, city: Optional[str] = None,
                    supplier_type: Optional[str] = None):
    if role not in DIRECTORY_ROLES:
        raise HTTPException(status_code=400, detail="Yanlış rol")
    q: dict = {"role": role}
    # Include legacy vendor under supplier
    if role == "supplier":
        q = {"role": {"$in": ["supplier", "vendor"]}}
    if city:
        q["city"] = city
    if supplier_type:
        q["supplier_type"] = supplier_type
    if search:
        q["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"vendor_name": {"$regex": search, "$options": "i"}},
            {"specialties": {"$regex": search, "$options": "i"}},
            {"services": {"$regex": search, "$options": "i"}},
            {"machine_expertise": {"$regex": search, "$options": "i"}},
            {"bio": {"$regex": search, "$options": "i"}},
        ]
    cursor = db.users.find(q, {"_id": 0, "password_hash": 0}).sort([("verified", -1), ("rating", -1)])
    return [u async for u in cursor]


@api_router.get("/directory-user/{user_id}", response_model=UserPublic)
async def directory_user(user_id: str):
    u = await db.users.find_one({"id": user_id}, {"_id": 0, "password_hash": 0})
    if not u:
        raise HTTPException(status_code=404, detail="İstifadəçi tapılmadı")
    return u


@api_router.put("/me/profile", response_model=UserPublic)
async def update_my_profile(body: DirectoryProfileUpdate, user: dict = Depends(get_current_user)):
    update = {k: v for k, v in body.model_dump(exclude_unset=True).items() if v is not None}
    if update:
        await db.users.update_one({"id": user["id"]}, {"$set": update})
    u = await db.users.find_one({"id": user["id"]}, {"_id": 0, "password_hash": 0})
    return u


# ---------- Root ----------
@api_router.get("/")
async def root():
    return {"name": "Mebel Ustası API", "status": "ok"}


app.include_router(api_router)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------- Seed & Startup ----------
IKEL_IMG_HINGE = "https://static.prod-images.emergentagent.com/jobs/9f4a90b3-b7ee-4603-aed6-4540867fb14a/images/26c42aefe7fd78e5eb469ee0443a534069ba6a77170f3b4716e5ac2fd76e2192.png"
MASTER_IMG_1 = "https://static.prod-images.emergentagent.com/jobs/9f4a90b3-b7ee-4603-aed6-4540867fb14a/images/7905a8d585ddb8494ca984c4da1bceb8197e98a9d1a549e2e338eead1576d1d7.png"
CRAFT_IMG_1 = "https://images.pexels.com/photos/5095283/pexels-photo-5095283.jpeg"
CRAFT_IMG_2 = "https://images.pexels.com/photos/15861553/pexels-photo-15861553.jpeg"


async def seed_demo():
    # Indexes
    await db.users.create_index("email", unique=True)
    await db.users.create_index("id", unique=True)
    await db.users.create_index("role")
    await db.products.create_index("id", unique=True)
    await db.orders.create_index("id", unique=True)
    await db.quotes.create_index("id", unique=True)
    await db.cutting_orders.create_index("id", unique=True)
    await db.projects.create_index("id", unique=True)
    await db.proposals.create_index("id", unique=True)
    await db.proposals.create_index([("project_id", 1), ("designer_id", 1)])

    # --- Migration: legacy "vendor" role → "supplier" with default supplier_type ---
    await db.users.update_many(
        {"role": "vendor"},
        {"$set": {"role": "supplier"}},
    )
    await db.users.update_many(
        {"role": "supplier", "$or": [{"supplier_type": {"$exists": False}}, {"supplier_type": None}]},
        {"$set": {"supplier_type": "accessories"}},
    )
    # Ensure all users have the new fields
    await db.users.update_many(
        {"services": {"$exists": False}},
        {"$set": {"services": [], "certifications": [], "machine_expertise": [],
                  "capacity": None, "visit_fee": None, "supplier_type": None,
                  "price_cutting_per_m": None, "price_edge_banding_per_m": None,
                  "price_drilling_per_hole": None}},
    )

    # Admin
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@mebelustasi.az")
    admin_pw = os.environ.get("ADMIN_PASSWORD", "Admin123!")
    if not await db.users.find_one({"email": admin_email}):
        await db.users.insert_one({
            "id": str(uuid.uuid4()), "email": admin_email, "name": "Admin",
            "password_hash": hash_password(admin_pw), "role": "admin",
            "phone": "+994501234567", "city": "Bakı",
            "vendor_name": None, "supplier_type": None,
            "bio": "", "specialties": [], "portfolio": [],
            "rating": 0.0, "reviews_count": 0, "verified": True, "avatar": None,
            "services": [], "price_cutting_per_m": None, "price_edge_banding_per_m": None,
            "price_drilling_per_hole": None, "capacity": None, "certifications": [],
            "machine_expertise": [], "visit_fee": None,
            "created_at": datetime.now(timezone.utc),
        })

    # Demo users helper
    async def ensure_user(email, name, role, **extra):
        existing = await db.users.find_one({"email": email})
        if existing:
            return existing
        doc = {
            "id": str(uuid.uuid4()), "email": email, "name": name,
            "password_hash": hash_password("Demo123!"), "role": role,
            "phone": extra.get("phone", "+994501234567"),
            "city": extra.get("city", "Bakı"),
            "vendor_name": extra.get("vendor_name") if role in ("supplier", "factory") else None,
            "supplier_type": extra.get("supplier_type") if role == "supplier" else None,
            "bio": extra.get("bio", ""),
            "specialties": extra.get("specialties", []),
            "portfolio": extra.get("portfolio", []),
            "rating": extra.get("rating", 0.0),
            "reviews_count": extra.get("reviews_count", 0),
            "verified": extra.get("verified", False),
            "avatar": extra.get("avatar"),
            "services": extra.get("services", []),
            "price_cutting_per_m": extra.get("price_cutting_per_m"),
            "price_edge_banding_per_m": extra.get("price_edge_banding_per_m"),
            "price_drilling_per_hole": extra.get("price_drilling_per_hole"),
            "capacity": extra.get("capacity"),
            "certifications": extra.get("certifications", []),
            "machine_expertise": extra.get("machine_expertise", []),
            "visit_fee": extra.get("visit_fee"),
            "created_at": datetime.now(timezone.utc),
        }
        await db.users.insert_one(doc)
        return doc

    ikel = await ensure_user(
        "ikel@mebelustasi.az", "İKEL MT", "supplier",
        vendor_name="İKEL MT", supplier_type="accessories", city="Bakı", verified=True,
        bio="Premium mebel aksesuarları istehsalçısı",
    )
    baku_hw = await ensure_user(
        "baku@mebelustasi.az", "Bakı Hardware", "supplier",
        vendor_name="Bakı Hardware", supplier_type="accessories", city="Bakı",
    )
    sumqayit_hw = await ensure_user(
        "sumqayit@mebelustasi.az", "Sumqayıt Mebel", "supplier",
        vendor_name="Sumqayıt Mebel", supplier_type="accessories", city="Sumqayıt",
    )
    # New supplier types
    await ensure_user(
        "mdf@mebelustasi.az", "Azər MDF Import", "supplier",
        vendor_name="Azər MDF Import", supplier_type="mdf_laminate", city="Bakı", verified=True,
        bio="Türkiyə və Almaniya MDF-lərinin rəsmi distribütoru. 18mm, 25mm, laminat.",
    )
    await ensure_user(
        "agac@mebelustasi.az", "Qafqaz Ağac", "supplier",
        vendor_name="Qafqaz Ağac", supplier_type="wood_timber", city="Gəncə",
        bio="Palıd, şam, qoz taxtaları. Quru kərəntə.",
    )

    # Masters
    await ensure_user(
        "elmar@mebelustasi.az", "Elmar Hüseynov", "master",
        city="Bakı", verified=True, rating=4.9, reviews_count=23,
        bio="15 illik təcrübə. Mətbəx və qarderob dolabları üzrə ixtisaslaşmışam.",
        specialties=["Mətbəx", "Qarderob", "Şkaf"],
        portfolio=[CRAFT_IMG_1, CRAFT_IMG_2, MASTER_IMG_1],
        avatar=MASTER_IMG_1,
    )
    await ensure_user(
        "rashad@mebelustasi.az", "Rəşad Əliyev", "master",
        city="Sumqayıt", rating=4.6, reviews_count=12,
        bio="Fərdi dizayn mebel ustası. Ofis və ev üçün.",
        specialties=["Ofis mebeli", "TV stendi"],
        portfolio=[CRAFT_IMG_2, CRAFT_IMG_1], avatar=CRAFT_IMG_1,
    )
    await ensure_user(
        "kamran@mebelustasi.az", "Kamran Məmmədov", "master",
        city="Bakı", verified=True, rating=4.8, reviews_count=34,
        bio="Premium mətbəx və banyo mebelləri. İKEL MT sertifikatlı usta.",
        specialties=["Mətbəx", "Banyo", "Fasad"],
        portfolio=[CRAFT_IMG_1, MASTER_IMG_1, CRAFT_IMG_2], avatar=CRAFT_IMG_2,
    )

    # Sex / Cutting shops
    await ensure_user(
        "cnc-sabunchu@mebelustasi.az", "Sabunçu CNC Kəsim", "sex",
        city="Bakı", verified=True, rating=4.7, reviews_count=48,
        bio="CNC kəsim, kənar yapışdırma, deşik açılması. 24 saat içində hazır.",
        services=["cutting", "edge_banding", "drilling"],
        price_cutting_per_m=0.50, price_edge_banding_per_m=1.20, price_drilling_per_hole=0.10,
        portfolio=[CRAFT_IMG_2], avatar=CRAFT_IMG_2,
    )
    await ensure_user(
        "sex-binaqadi@mebelustasi.az", "Binəqədi Laminat Kəsim", "sex",
        city="Bakı", rating=4.3, reviews_count=19,
        bio="Laminat MDF ixtisaslaşması. Böyük tirajlı sifarişlər.",
        services=["cutting", "edge_banding"],
        price_cutting_per_m=0.45, price_edge_banding_per_m=1.00,
        portfolio=[CRAFT_IMG_1],
    )

    # Factories
    await ensure_user(
        "aznav-factory@mebelustasi.az", "AzNav Mebel Fabriki", "factory",
        vendor_name="AzNav Mebel Fabriki", city="Sumqayıt", verified=True, rating=4.8, reviews_count=11,
        bio="Böyük həcmli ofis və mehmanxana mebeli istehsalçısı. 500+ m² sahə.",
        capacity="large",
        certifications=["ISO 9001", "FSC"],
        portfolio=[MASTER_IMG_1, CRAFT_IMG_1],
    )
    await ensure_user(
        "olimp-factory@mebelustasi.az", "Olimp Mebel", "factory",
        vendor_name="Olimp Mebel", city="Bakı", rating=4.5, reviews_count=6,
        bio="Ev mebeli və fərdi sifariş. Orta həcm.",
        capacity="medium",
        certifications=["ISO 9001"],
    )

    # Designers
    await ensure_user(
        "aytən-design@mebelustasi.az", "Aytən Məmmədova", "designer",
        city="Bakı", verified=True, rating=4.9, reviews_count=17,
        bio="İnteryer dizayneri. 3D vizualizasiya, fərdi mebel layihələri.",
        specialties=["İnteryer", "3D Render", "Mətbəx"],
        portfolio=[CRAFT_IMG_1, CRAFT_IMG_2, MASTER_IMG_1], avatar=CRAFT_IMG_1,
    )

    # Technicians
    await ensure_user(
        "tech-vugar@mebelustasi.az", "Vüqar Həsənov", "technician",
        city="Bakı", verified=True, rating=4.9, reviews_count=29,
        bio="CNC və edge-banding maşınlarının quraşdırılması və təmiri. 20+ il təcrübə.",
        machine_expertise=["CNC", "Edge-banding", "Drilling"],
        visit_fee=50.0,
    )
    await ensure_user(
        "tech-nicat@mebelustasi.az", "Nicat Abbasov", "technician",
        city="Sumqayıt", rating=4.5, reviews_count=14,
        bio="Mebel avadanlığının elektronika və pnevmatika təmiri.",
        machine_expertise=["CNC", "Electronics", "Pneumatics"],
        visit_fee=40.0,
    )

    # Customer
    await ensure_user("customer@mebelustasi.az", "Aynur Quliyeva", "customer", city="Bakı")

    # Products
    if await db.products.count_documents({}) == 0:
        products = [
            # İKEL MT pinned products
            {"vendor_id": ikel["id"], "vendor_name": "İKEL MT", "name": "Gizli Menteşə Soft-Close",
             "category": "Menteşələr", "brand": "İKEL MT", "sku": "IKEL-H-101",
             "unit_price": 2.50, "box_price": 95.00, "box_quantity": 50, "stock": 500,
             "description": "Yumşaq bağlanan gizli menteşə. Premium keyfiyyət.",
             "image": IKEL_IMG_HINGE, "pinned": True},
            {"vendor_id": ikel["id"], "vendor_name": "İKEL MT", "name": "Sürüşən Qapı Sistemi 2m",
             "category": "Qapı sistemləri", "brand": "İKEL MT", "sku": "IKEL-S-220",
             "unit_price": 85.00, "box_price": None, "box_quantity": None, "stock": 40,
             "description": "Qarderob üçün sürüşən qapı sistemi. 2 metr uzunluq.",
             "image": IKEL_IMG_HINGE, "pinned": True},
            {"vendor_id": ikel["id"], "vendor_name": "İKEL MT", "name": "Teleskopik Sürüşdürücü 45sm",
             "category": "Sürüşdürücülər", "brand": "İKEL MT", "sku": "IKEL-T-045",
             "unit_price": 14.00, "box_price": 120.00, "box_quantity": 10, "stock": 200,
             "description": "Siyirmə üçün teleskopik sürüşdürücü. Soft-close.",
             "image": IKEL_IMG_HINGE, "pinned": True},
            {"vendor_id": ikel["id"], "vendor_name": "İKEL MT", "name": "Mətbəx Dəstəyi Alüminium 128mm",
             "category": "Dəstəklər", "brand": "İKEL MT", "sku": "IKEL-D-128",
             "unit_price": 4.20, "box_price": 75.00, "box_quantity": 20, "stock": 300,
             "description": "Müasir alüminium mətbəx dəstəyi.",
             "image": IKEL_IMG_HINGE, "pinned": True},
            {"vendor_id": ikel["id"], "vendor_name": "İKEL MT", "name": "LED Profil 1m Alüminium",
             "category": "İşıqlandırma", "brand": "İKEL MT", "sku": "IKEL-L-100",
             "unit_price": 8.50, "box_price": None, "box_quantity": None, "stock": 150,
             "description": "Mətbəx və qarderob üçün LED profil.",
             "image": IKEL_IMG_HINGE, "pinned": True},
            # Other vendors
            {"vendor_id": baku_hw["id"], "vendor_name": "Bakı Hardware", "name": "Vida Dəsti 4x30mm (100 əd)",
             "category": "Vidalar", "brand": "Standart", "sku": "BH-V-430",
             "unit_price": 6.00, "box_price": 55.00, "box_quantity": 10, "stock": 1000,
             "description": "Mebel vidaları 100 ədədlik qutu.",
             "image": IKEL_IMG_HINGE, "pinned": False},
            {"vendor_id": baku_hw["id"], "vendor_name": "Bakı Hardware", "name": "Plastik Ayaq 100mm",
             "category": "Ayaqlar", "brand": "EuroLine", "sku": "BH-A-100",
             "unit_price": 1.20, "box_price": 22.00, "box_quantity": 20, "stock": 800,
             "description": "Mebel üçün plastik ayaq.",
             "image": IKEL_IMG_HINGE, "pinned": False},
            {"vendor_id": sumqayit_hw["id"], "vendor_name": "Sumqayıt Mebel", "name": "Qıfıl Cihazı Standart",
             "category": "Qıfıllar", "brand": "Hafele", "sku": "SM-Q-001",
             "unit_price": 12.00, "box_price": None, "box_quantity": None, "stock": 60,
             "description": "Mebel qıfılı standart ölçü.",
             "image": IKEL_IMG_HINGE, "pinned": False},
            {"vendor_id": sumqayit_hw["id"], "vendor_name": "Sumqayıt Mebel", "name": "Menteşə Standart 35mm",
             "category": "Menteşələr", "brand": "Blum", "sku": "SM-M-035",
             "unit_price": 1.80, "box_price": 45.00, "box_quantity": 50, "stock": 600,
             "description": "Standart mebel menteşəsi.",
             "image": IKEL_IMG_HINGE, "pinned": False},
            {"vendor_id": baku_hw["id"], "vendor_name": "Bakı Hardware", "name": "Dəstək 160mm Xrom",
             "category": "Dəstəklər", "brand": "Hafele", "sku": "BH-D-160",
             "unit_price": 3.50, "box_price": 62.00, "box_quantity": 20, "stock": 250,
             "description": "Xrom rəngli mətbəx dəstəyi.",
             "image": IKEL_IMG_HINGE, "pinned": False},
        ]
        for p in products:
            p["id"] = str(uuid.uuid4())
            p["created_at"] = datetime.now(timezone.utc)
            await db.products.insert_one(p)

    logger.info("Seed complete")


@app.on_event("startup")
async def on_startup():
    try:
        await seed_demo()
    except Exception as e:
        logger.exception(f"Seed error: {e}")


@app.on_event("shutdown")
async def on_shutdown():
    client.close()
