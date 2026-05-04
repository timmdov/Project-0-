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


async def optional_user(creds: Optional[HTTPAuthorizationCredentials] = Depends(security)) -> Optional[dict]:
    """Like get_current_user but returns None when no / bad token (for public endpoints)."""
    if not creds or not creds.credentials:
        return None
    try:
        payload = jwt.decode(creds.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            return None
        user = await db.users.find_one({"id": payload["sub"]})
        if not user:
            return None
        user.pop("_id", None)
        user.pop("password_hash", None)
        return user
    except Exception:
        return None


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
            "escrow_status": "held",
            "release_code": secrets.token_hex(3).upper(),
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


# ---------- Stage 2: Cutting Orders ----------
CuttingStatus = Literal["pending", "accepted", "in_progress", "at_sex", "ready", "delivered", "cancelled"]


class CuttingPiece(BaseModel):
    name: str = "Parça"
    length_mm: int = Field(default=0, ge=0)
    width_mm: int = Field(default=0, ge=0)
    quantity: int = Field(default=1, ge=1)
    edge_banding_sides: int = Field(default=0, ge=0, le=4)
    edging_mm: Optional[int] = Field(default=None, ge=0)
    holes: int = Field(default=0, ge=0)

    model_config = {"populate_by_name": True, "extra": "ignore"}

    @classmethod
    def _coerce(cls, d: dict) -> dict:
        d = dict(d)
        if "w_mm" in d and "length_mm" not in d:
            d["length_mm"] = d.pop("w_mm")
        if "h_mm" in d and "width_mm" not in d:
            d["width_mm"] = d.pop("h_mm")
        if "qty" in d and "quantity" not in d:
            d["quantity"] = d.pop("qty")
        return d

    def __init__(self, **data):  # type: ignore[override]
        super().__init__(**CuttingPiece._coerce(data))


class CuttingOrderCreate(BaseModel):
    sex_id: str
    supplier_id: Optional[str] = None
    material: Optional[str] = "MDF 18mm"
    material_order_id: Optional[str] = None
    pieces: Optional[List[CuttingPiece]] = None
    panels: Optional[List[CuttingPiece]] = None
    notes: Optional[str] = None

    def get_pieces(self) -> List[CuttingPiece]:
        return self.pieces or self.panels or []


def _compute_cutting(pieces: List[CuttingPiece], sex: dict, supplier: Optional[dict] = None) -> dict:
    cp = sex.get("price_cutting_per_m") or 0.50
    ep = sex.get("price_edge_banding_per_m") or 1.20
    dp = sex.get("price_drilling_per_hole") or 0.10
    cut_m = 0.0
    eb_m = 0.0
    area_m2 = 0.0
    holes = 0
    for p in pieces:
        perim_m = 2 * (p.length_mm + p.width_mm) / 1000.0
        cut_m += perim_m * p.quantity
        if p.edging_mm:
            eb_m += (p.edging_mm / 1000.0) * p.quantity
        else:
            eb_m += perim_m * (p.edge_banding_sides / 4.0) * p.quantity
        area_m2 += (p.length_mm * p.width_mm / 1_000_000.0) * p.quantity
        holes += p.holes * p.quantity
    cut_cost = round(cut_m * cp, 2)
    eb_cost = round(eb_m * ep, 2)
    drill_cost = round(holes * dp, 2)

    # MDF cost via supplier (default 35 AZN / m² for 18mm laminate)
    mdf_per_m2 = 35.0
    if supplier:
        mdf_per_m2 = float(
            supplier.get("mdf_price_per_m2")
            or supplier.get("price_per_m2")
            or 35.0
        )
    mdf_cost = round(area_m2 * mdf_per_m2, 2)
    total = round(cut_cost + eb_cost + drill_cost + mdf_cost, 2)

    return {
        "total_cutting_m": round(cut_m, 2),
        "total_edge_banding_m": round(eb_m, 2),
        "total_area_m2": round(area_m2, 2),
        "total_holes": holes,
        "cutting_cost": cut_cost,
        "edge_banding_cost": eb_cost,
        "drilling_cost": drill_cost,
        # Spec aliases (Azerbaijani-friendly)
        "kesim_cost": cut_cost,
        "edging_cost": eb_cost,
        "mdf_cost": mdf_cost,
        "mdf_per_m2": mdf_per_m2,
        "total": total,
    }


@api_router.post("/cutting-orders/estimate")
async def estimate_cutting(body: CuttingOrderCreate, user: dict = Depends(get_current_user)):
    sex = await db.users.find_one({"id": body.sex_id, "role": "sex"})
    if not sex:
        raise HTTPException(status_code=404, detail="Sex tapılmadı")
    supplier = None
    if body.supplier_id:
        supplier = await db.users.find_one({"id": body.supplier_id, "role": {"$in": ["supplier", "vendor"]}})
    return _compute_cutting(body.get_pieces(), sex, supplier)


@api_router.post("/cutting-orders")
async def create_cutting_order(body: CuttingOrderCreate, user: dict = Depends(require_role("master", "designer", "customer"))):
    sex = await db.users.find_one({"id": body.sex_id, "role": "sex"})
    if not sex:
        raise HTTPException(status_code=404, detail="Sex tapılmadı")
    supplier = None
    if body.supplier_id:
        supplier = await db.users.find_one({"id": body.supplier_id, "role": {"$in": ["supplier", "vendor"]}})
    pieces = body.get_pieces()
    if not pieces:
        raise HTTPException(status_code=400, detail="Ən azı bir parça/panel tələb olunur")
    calc = _compute_cutting(pieces, sex, supplier)
    doc = {
        "id": str(uuid.uuid4()),
        "master_id": user["id"],
        "master_name": user["name"],
        "master_phone": user.get("phone"),
        "sex_id": sex["id"],
        "sex_name": sex["name"],
        "supplier_id": supplier["id"] if supplier else None,
        "supplier_name": supplier["name"] if supplier else None,
        "material": body.material or "MDF 18mm",
        "material_order_id": body.material_order_id,
        "pieces": [p.model_dump() for p in pieces],
        **calc,
        "status": "pending",
        "release_code": secrets.token_hex(3).upper(),
        "notes": body.notes,
        "created_at": datetime.now(timezone.utc),
    }
    await db.cutting_orders.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api_router.get("/cutting-orders")
async def list_cutting_orders(user: dict = Depends(get_current_user)):
    if user["role"] == "sex":
        q = {"sex_id": user["id"]}
    elif user["role"] == "admin":
        q = {}
    else:
        q = {"master_id": user["id"]}
    cursor = db.cutting_orders.find(q, {"_id": 0}).sort("created_at", -1)
    return [c async for c in cursor]


@api_router.patch("/cutting-orders/{order_id}/status")
async def update_cutting_status(order_id: str, status: CuttingStatus, user: dict = Depends(get_current_user)):
    c = await db.cutting_orders.find_one({"id": order_id})
    if not c:
        raise HTTPException(status_code=404, detail="Kəsim sifarişi tapılmadı")
    allowed = (user["role"] == "sex" and c["sex_id"] == user["id"]) or \
              (user["id"] == c["master_id"] and status == "delivered") or \
              (user["role"] == "admin")
    if not allowed:
        raise HTTPException(status_code=403, detail="İcazə yoxdur")
    await db.cutting_orders.update_one({"id": order_id}, {"$set": {"status": status}})
    return {"ok": True, "status": status}


# ---------- Stage 4: Tender / Job Board ----------
ProjectStatus = Literal["open", "accepted", "in_progress", "completed", "cancelled"]


class ProjectCreate(BaseModel):
    title: str
    description: str
    budget: Optional[float] = None
    budget_min: Optional[float] = None
    budget_max: Optional[float] = None
    deadline_days: Optional[int] = None
    city: Optional[str] = None
    reference_images: List[str] = []
    preferred_city: Optional[str] = None


class ProposalCreate(BaseModel):
    price: float = Field(ge=0)
    timeline_days: int = Field(ge=1)
    message: Optional[str] = None
    note: Optional[str] = None

    def get_message(self) -> str:
        return (self.message or self.note or "").strip()


@api_router.post("/projects")
async def create_project(body: ProjectCreate, user: dict = Depends(require_role("customer"))):
    budget_min = body.budget_min
    budget_max = body.budget_max
    budget = body.budget
    if budget is None and (budget_min is not None or budget_max is not None):
        budget = budget_max or budget_min
    doc = {
        "id": str(uuid.uuid4()),
        "customer_id": user["id"],
        "customer_name": user["name"],
        "customer_avatar": user.get("avatar"),
        "title": body.title,
        "description": body.description,
        "budget": budget,
        "budget_min": budget_min,
        "budget_max": budget_max,
        "deadline_days": body.deadline_days,
        "city": body.city or body.preferred_city or user.get("city"),
        "reference_images": body.reference_images,
        "preferred_city": body.preferred_city or body.city or user.get("city"),
        "status": "open",
        "accepted_proposal_id": None,
        "proposals_count": 0,
        "created_at": datetime.now(timezone.utc),
    }
    await db.projects.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api_router.get("/projects")
async def list_projects(
    user: Optional[dict] = Depends(optional_user),
    mine: bool = False,
    status: Optional[str] = None,
):
    if mine and user:
        q: dict = {"customer_id": user["id"]}
    elif user and user["role"] == "customer" and not status:
        q = {"customer_id": user["id"]}
    elif user and user["role"] in ("designer", "master", "factory"):
        q = {"status": status or "open"}
    elif user and user["role"] == "admin":
        q = {} if not status else {"status": status}
    else:
        # Unauthenticated or other — return open tenders (or filtered by status)
        q = {"status": status or "open"}
    cursor = db.projects.find(q, {"_id": 0}).sort("created_at", -1)
    return [p async for p in cursor]


# Static path MUST be declared before /projects/{project_id} to avoid match conflict
@api_router.get("/projects/recommended")
async def recommended_projects(
    limit: int = 8,
    user: dict = Depends(require_role("master", "designer", "factory")),
):
    """🎯 Smart matching: open tenders matching master's skills/services & city."""
    services = user.get("services") or []
    tags = (user.get("quote_template") or {}).get("skill_tags") or []
    city = user.get("city") or ""
    cursor = db.projects.find({"status": "open"}, {"_id": 0}).sort("created_at", -1)
    projects = [p async for p in cursor]
    haystack_terms = [t.lower() for t in (services + tags) if t]

    def score(p: dict) -> int:
        s = 0
        text = f"{p.get('title','')} {p.get('description','')}".lower()
        for term in haystack_terms:
            if term in text:
                s += 3
        if city and (p.get("city") or p.get("preferred_city")) == city:
            s += 2
        if p.get("budget"):
            s += 1
        return s
    scored = [(score(p), p) for p in projects]
    scored.sort(key=lambda t: t[0], reverse=True)
    # If no signals at all, still return top 5 newest open projects so the UI carousel is useful
    if not haystack_terms and not city:
        return [{**p, "match_score": 1} for _, p in scored][:limit]
    return [{**p, "match_score": s} for s, p in scored if s > 0][:limit]


@api_router.get("/projects/{project_id}")
async def get_project(project_id: str, user: Optional[dict] = Depends(optional_user)):
    p = await db.projects.find_one({"id": project_id}, {"_id": 0})
    if not p:
        raise HTTPException(status_code=404, detail="Layihə tapılmadı")
    return p


@api_router.post("/projects/{project_id}/proposals")
async def create_proposal(project_id: str, body: ProposalCreate, user: dict = Depends(require_role("designer", "master", "factory"))):
    proj = await db.projects.find_one({"id": project_id})
    if not proj:
        raise HTTPException(status_code=404, detail="Layihə tapılmadı")
    if proj["status"] != "open":
        raise HTTPException(status_code=400, detail="Layihə artıq qapalıdır")
    if await db.proposals.find_one({"project_id": project_id, "designer_id": user["id"]}):
        raise HTTPException(status_code=400, detail="Bu layihəyə artıq təklif göndərmisiniz")
    message = body.get_message()
    doc = {
        "id": str(uuid.uuid4()),
        "project_id": project_id,
        "designer_id": user["id"],
        "designer_name": user["name"],
        "designer_avatar": user.get("avatar"),
        "designer_role": user["role"],
        "price": body.price,
        "timeline_days": body.timeline_days,
        "message": message,
        "note": message,
        "status": "pending",
        "created_at": datetime.now(timezone.utc),
    }
    await db.proposals.insert_one(doc)
    await db.projects.update_one({"id": project_id}, {"$inc": {"proposals_count": 1}})
    doc.pop("_id", None)
    return doc


@api_router.get("/projects/{project_id}/proposals")
async def list_proposals(project_id: str, user: dict = Depends(get_current_user)):
    proj = await db.projects.find_one({"id": project_id})
    if not proj:
        raise HTTPException(status_code=404, detail="Layihə tapılmadı")
    q = {"project_id": project_id}
    if user["role"] in ("designer", "master", "factory") and proj["customer_id"] != user["id"]:
        q["designer_id"] = user["id"]
    cursor = db.proposals.find(q, {"_id": 0}).sort([("price", 1)])
    return [p async for p in cursor]


@api_router.post("/projects/{project_id}/proposals/{proposal_id}/accept")
async def accept_proposal(project_id: str, proposal_id: str, user: dict = Depends(require_role("customer"))):
    proj = await db.projects.find_one({"id": project_id})
    if not proj or proj["customer_id"] != user["id"]:
        raise HTTPException(status_code=404, detail="Layihə tapılmadı")
    prop = await db.proposals.find_one({"id": proposal_id, "project_id": project_id})
    if not prop:
        raise HTTPException(status_code=404, detail="Təklif tapılmadı")
    await db.proposals.update_one({"id": proposal_id}, {"$set": {"status": "accepted"}})
    await db.proposals.update_many(
        {"project_id": project_id, "id": {"$ne": proposal_id}},
        {"$set": {"status": "rejected"}},
    )
    await db.projects.update_one(
        {"id": project_id},
        {"$set": {"status": "in_progress", "accepted_proposal_id": proposal_id}},
    )
    return {"ok": True}


# ---------- Stage 5: Escrow Release + Delivery ----------
class ReleaseBody(BaseModel):
    code: str


@api_router.post("/orders/{order_id}/release")
async def release_order(order_id: str, body: ReleaseBody, user: dict = Depends(get_current_user)):
    o = await db.orders.find_one({"id": order_id})
    if not o:
        raise HTTPException(status_code=404, detail="Sifariş tapılmadı")
    if user["role"] != "admin" and o["customer_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="İcazə yoxdur")
    if o.get("escrow_status") == "released":
        return {"ok": True, "message": "Artıq sərbəst buraxılıb"}
    if str(body.code).strip() != str(o.get("release_code", "")):
        raise HTTPException(status_code=400, detail="Kod yanlışdır")
    await db.orders.update_one(
        {"id": order_id},
        {"$set": {"escrow_status": "released", "status": "delivered"}},
    )
    return {"ok": True, "message": "Escrow sərbəst buraxıldı, sifariş çatdırıldı kimi qeyd olundu"}


# Delivery quote (Bolt / Yango / Planet Group MOCK)
CITY_DISTANCES = {
    ("Bakı", "Bakı"): 8,
    ("Bakı", "Sumqayıt"): 35,
    ("Sumqayıt", "Bakı"): 35,
    ("Bakı", "Gəncə"): 370,
    ("Gəncə", "Bakı"): 370,
    ("Sumqayıt", "Sumqayıt"): 5,
    ("Gəncə", "Gəncə"): 7,
}


class DeliveryQuoteRequest(BaseModel):
    from_city: str
    to_city: str
    items_total: float = 0.0
    vendor_id: Optional[str] = None
    weight_kg: Optional[float] = 3.0


@api_router.post("/delivery/quote")
async def delivery_quote(body: DeliveryQuoteRequest):
    dist = CITY_DISTANCES.get((body.from_city, body.to_city), 60)
    # Mock Bolt: 2 AZN + 0.25 * km; motorbike max 8kg
    bolt_price = round(2.0 + 0.25 * dist, 2)
    # Mock Yango: 2.5 AZN + 0.22 * km (car/van)
    yango_price = round(2.5 + 0.22 * dist, 2)
    # Planet Group (heavy): 8 AZN + 0.18 * km
    planet_price = round(8.0 + 0.18 * dist, 2)

    # Vendor free-shipping threshold
    free_threshold = None
    free_applied = False
    if body.vendor_id:
        vendor = await db.users.find_one({"id": body.vendor_id}, {"free_shipping_threshold": 1, "_id": 0})
        if vendor and vendor.get("free_shipping_threshold"):
            free_threshold = float(vendor["free_shipping_threshold"])
            if body.items_total >= free_threshold:
                free_applied = True

    def mk(provider: str, price: float, eta_min: int, vehicle: str):
        final = 0.0 if free_applied else price
        return {
            "provider": provider,
            "vehicle": vehicle,
            "price": final,
            "original_price": price,
            "eta_min": eta_min,
            "free_applied": free_applied,
        }

    eta_bolt = max(15, int(dist * 1.8))
    eta_yango = max(20, int(dist * 2.0))
    eta_planet = max(60, int(dist * 2.5))
    return {
        "distance_km": dist,
        "free_threshold": free_threshold,
        "free_applied": free_applied,
        "amount_to_free": (free_threshold - body.items_total) if (free_threshold and not free_applied) else 0,
        "options": [
            mk("Bolt", bolt_price, eta_bolt, "motorcycle"),
            mk("Yango", yango_price, eta_yango, "car"),
            mk("Planet Group", planet_price, eta_planet, "truck"),
        ],
    }


class FreeShippingUpdate(BaseModel):
    free_shipping_threshold: Optional[float] = None
    threshold: Optional[float] = None  # alias accepted from clients

    def value(self) -> Optional[float]:
        if self.free_shipping_threshold is not None:
            return self.free_shipping_threshold
        return self.threshold


@api_router.put("/me/free-shipping")
async def set_free_shipping(body: FreeShippingUpdate, user: dict = Depends(require_role("supplier", "vendor", "factory"))):
    val = body.value()
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"free_shipping_threshold": val}},
    )
    return {"ok": True, "free_shipping_threshold": val}


# ---------- Master-Tech Configurator: Cabinet → BOM + Cut-List ----------
class CabinetConfigRequest(BaseModel):
    name: Optional[str] = "Kabinet"
    width_mm: int = Field(ge=200, le=4000)        # ön taxta eni
    height_mm: int = Field(ge=200, le=3000)       # hündürlük
    depth_mm: int = Field(ge=150, le=900)         # dərinlik
    doors_count: int = Field(default=2, ge=0, le=8)
    drawers_count: int = Field(default=0, ge=0, le=8)
    shelves_count: int = Field(default=1, ge=0, le=10)
    has_lift_door: bool = False                   # üst qaldıran AVENTOS qapaq
    has_servo_drive: bool = False                 # elektrik aç
    soft_close: bool = True                       # BLUMOTION soft-close
    push_to_open: bool = False                    # TIP-ON tutacaqsız
    panel_thickness_mm: int = Field(default=18, ge=10, le=25)
    back_thickness_mm: int = Field(default=8, ge=3, le=18)
    edge_banding_sides: int = Field(default=2, ge=0, le=4)


def _hinges_per_door(height_mm: int) -> int:
    """Blum tövsiyələri: < 900mm = 2, 900-1700mm = 3, 1700-2200mm = 4, > 2200mm = 5."""
    if height_mm < 900: return 2
    if height_mm < 1700: return 3
    if height_mm < 2200: return 4
    return 5


def _drawer_depth_options(depth_mm: int) -> int:
    """Mövcud TANDEMBOX uzunluqları: 270/300/350/400/450/500/550/600/650."""
    candidates = [270, 300, 350, 400, 450, 500, 550, 600, 650]
    avail = [c for c in candidates if c <= depth_mm - 50]
    return max(avail) if avail else 270


def _aventos_size(height_mm: int) -> str:
    """AVENTOS HF qaldırma qüvvəsi qrupu — front hündürlüyünə görə."""
    if height_mm <= 480: return "AVENTOS HF small"
    if height_mm <= 760: return "AVENTOS HF medium"
    if height_mm <= 1040: return "AVENTOS HF large"
    return "AVENTOS HF XL (sifariş ilə)"


def _build_cabinet(cfg: CabinetConfigRequest) -> dict:
    W = cfg.width_mm
    H = cfg.height_mm
    D = cfg.depth_mm
    pt = cfg.panel_thickness_mm
    bt = cfg.back_thickness_mm

    # Panellər (cut-list) — standart qutu konstruksiyası
    inner_w = W - 2 * pt
    panels: List[dict] = [
        {"name": "Yan panel (sol)", "w_mm": D, "h_mm": H, "qty": 1, "edging_mm": (D + H) * 1, "holes": 0},
        {"name": "Yan panel (sağ)", "w_mm": D, "h_mm": H, "qty": 1, "edging_mm": (D + H) * 1, "holes": 0},
        {"name": "Üst panel", "w_mm": inner_w, "h_mm": D, "qty": 1, "edging_mm": inner_w, "holes": 0},
        {"name": "Alt panel", "w_mm": inner_w, "h_mm": D, "qty": 1, "edging_mm": inner_w, "holes": 0},
    ]
    # Arxa panel (HDF) — ayrıca panel kateqoriyası
    panels.append({"name": "Arxa panel (HDF)", "w_mm": W - 4, "h_mm": H - 4, "qty": 1, "edging_mm": 0, "holes": 0, "thickness_mm": bt})

    # Rəflər
    if cfg.shelves_count > 0:
        panels.append({
            "name": "Rəf",
            "w_mm": inner_w - 4,
            "h_mm": D - 20,
            "qty": cfg.shelves_count,
            "edging_mm": (inner_w - 4),
            "holes": 0,
        })

    # Qapaqlar
    if cfg.doors_count > 0 and not cfg.has_lift_door:
        door_w = (W - 4) // max(1, cfg.doors_count)
        usable_h = H - (200 if cfg.drawers_count > 0 else 0)
        door_h = usable_h
        hinges_each = _hinges_per_door(door_h)
        panels.append({
            "name": "Qapaq",
            "w_mm": door_w - 2,
            "h_mm": door_h - 2,
            "qty": cfg.doors_count,
            "edging_mm": 2 * (door_w + door_h),
            "holes": hinges_each,  # menteşə kasası deşikləri
        })

    # Lift qapaq (AVENTOS HF)
    if cfg.has_lift_door:
        front_h = min(H - 50, 1040)
        panels.append({
            "name": "Lift qapaq (front)",
            "w_mm": W - 4,
            "h_mm": front_h,
            "qty": 1,
            "edging_mm": 2 * (W + front_h),
            "holes": 0,
        })

    # Çəkməcə frontu
    drawer_depth = _drawer_depth_options(D)
    if cfg.drawers_count > 0:
        drawer_h = max(120, (200 if cfg.doors_count else H - 100) // max(1, cfg.drawers_count))
        panels.append({
            "name": "Çəkməcə frontu",
            "w_mm": W - 4,
            "h_mm": drawer_h,
            "qty": cfg.drawers_count,
            "edging_mm": 2 * (W + drawer_h),
            "holes": 0,
        })

    # ---- BOM (Blum hardware) ----
    hardware: List[dict] = []
    if cfg.doors_count > 0 and not cfg.has_lift_door:
        usable_h = H - (200 if cfg.drawers_count > 0 else 0)
        hinges_each = _hinges_per_door(usable_h)
        total_hinges = hinges_each * cfg.doors_count
        hardware.append({
            "sku": "71B3550" if cfg.soft_close else "71T3550",
            "blum_template_id": "blum-clip-top",
            "name": f"CLIP top BLUMOTION 110° {'(soft-close)' if cfg.soft_close else ''}".strip(),
            "category": "Menteşə",
            "qty": total_hinges,
            "spec": f"35mm Ø · 110° açılış · qapı başına {hinges_each} ədəd",
            "brand": "Blum",
        })
        # Mounting plates
        hardware.append({
            "sku": "175H7100",
            "blum_template_id": "blum-clip-top",
            "name": "CLIP top mounting plate",
            "category": "Menteşə",
            "qty": total_hinges,
            "spec": "0mm distance · vint ilə",
            "brand": "Blum",
        })

    if cfg.drawers_count > 0:
        hardware.append({
            "sku": f"TBX-ANT-{drawer_depth}",
            "blum_template_id": "blum-tandembox",
            "name": f"TANDEMBOX antaro M-side {drawer_depth}mm",
            "category": "Çəkməcə",
            "qty": cfg.drawers_count,
            "spec": f"Uzunluq {drawer_depth}mm · M (84mm yan) · 30kg yük",
            "brand": "Blum",
        })
        if cfg.soft_close:
            hardware.append({
                "sku": "Z70.B500BS",
                "blum_template_id": "blum-tandembox",
                "name": "BLUMOTION for TANDEMBOX",
                "category": "Çəkməcə",
                "qty": cfg.drawers_count,
                "spec": "Soft-close mexanizmi",
                "brand": "Blum",
            })

    if cfg.has_lift_door:
        hardware.append({
            "sku": "20K2C00.05",
            "blum_template_id": "blum-aventos-hf",
            "name": _aventos_size(H),
            "category": "Lift sistemi",
            "qty": 1,
            "spec": f"Front hündürlüyü ≤{min(H, 1040)}mm",
            "brand": "Blum",
        })

    if cfg.has_servo_drive:
        hardware.append({
            "sku": "Z10NE020A",
            "blum_template_id": "blum-servo-drive",
            "name": "SERVO-DRIVE",
            "category": "Avtomatlaşdırma",
            "qty": max(1, cfg.drawers_count),
            "spec": "24V DC · toxunuşla aç",
            "brand": "Blum",
        })

    if cfg.push_to_open:
        hardware.append({
            "sku": "T55.7150S",
            "blum_template_id": "blum-tip-on",
            "name": "TIP-ON",
            "category": "Mexaniki",
            "qty": cfg.doors_count + cfg.drawers_count,
            "spec": "38mm açılış məsafəsi · tutacaqsız",
            "brand": "Blum",
        })

    # ---- SVG (front + side) ----
    # Hər mm = 0.25 px (kiçik scale)
    s = 0.25
    front_w = round(W * s)
    front_h = round(H * s)
    side_w = round(D * s)
    pad = 30
    svg_w = front_w + side_w + pad * 3
    svg_h = front_h + pad * 2 + 40

    # Door splits
    door_lines = ""
    if cfg.doors_count > 1 and not cfg.has_lift_door:
        for i in range(1, cfg.doors_count):
            x = pad + round((W * i / cfg.doors_count) * s)
            door_lines += f'<line x1="{x}" y1="{pad}" x2="{x}" y2="{pad + front_h}" stroke="#94A3B8" stroke-width="1" stroke-dasharray="3 3"/>'

    drawer_lines = ""
    if cfg.drawers_count > 0 and not cfg.has_lift_door:
        drawer_total_h = round((200 if cfg.doors_count else H) * s)
        per_h = drawer_total_h / max(1, cfg.drawers_count)
        for i in range(cfg.drawers_count):
            y = pad + front_h - drawer_total_h + round(per_h * i)
            drawer_lines += f'<rect x="{pad}" y="{y}" width="{front_w}" height="{round(per_h)}" fill="#FEF3C7" stroke="#D4AF37" stroke-width="1"/>'

    lift_overlay = ""
    if cfg.has_lift_door:
        front_h_lift = round(min(H - 50, 1040) * s)
        lift_overlay = f'''<rect x="{pad}" y="{pad}" width="{front_w}" height="{front_h_lift}" fill="#FEE2E2" stroke="#DC2626" stroke-width="2"/>
        <text x="{pad + front_w/2}" y="{pad + front_h_lift/2}" text-anchor="middle" fill="#991B1B" font-size="11" font-weight="700">AVENTOS HF</text>'''

    side_x = pad + front_w + pad
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {svg_w} {svg_h}" width="{svg_w}" height="{svg_h}">
      <defs><pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M 10 0 L 0 0 0 10" fill="none" stroke="#E2E8F0" stroke-width="0.5"/></pattern></defs>
      <rect width="100%" height="100%" fill="#fff"/>
      <rect x="0" y="0" width="{svg_w}" height="{svg_h}" fill="url(#grid)"/>
      <!-- Front view -->
      <rect x="{pad}" y="{pad}" width="{front_w}" height="{front_h}" fill="#F8FAFC" stroke="#1E3A5F" stroke-width="2"/>
      {door_lines}
      {drawer_lines}
      {lift_overlay}
      <text x="{pad}" y="{pad + front_h + 20}" fill="#475569" font-size="11" font-weight="600">ÖN GÖRÜNÜŞ · {W}×{H}mm</text>
      <!-- Side view -->
      <rect x="{side_x}" y="{pad}" width="{side_w}" height="{front_h}" fill="#F8FAFC" stroke="#1E3A5F" stroke-width="2"/>
      <text x="{side_x}" y="{pad + front_h + 20}" fill="#475569" font-size="11" font-weight="600">YAN · {D}×{H}mm</text>
    </svg>'''

    # Cut-list summary
    total_panels = sum(p["qty"] for p in panels)
    total_area_m2 = round(sum((p["w_mm"] * p["h_mm"]) / 1_000_000 * p["qty"] for p in panels), 2)
    total_edging_m = round(sum((p.get("edging_mm", 0)) / 1000 * p["qty"] for p in panels), 2)

    return {
        "name": cfg.name,
        "dimensions": {"width_mm": W, "height_mm": H, "depth_mm": D},
        "config": cfg.model_dump(),
        "panels": panels,
        "hardware": hardware,
        "summary": {
            "panels_count": total_panels,
            "panel_types": len(panels),
            "total_area_m2": total_area_m2,
            "total_edging_m": total_edging_m,
            "hardware_items": sum(h["qty"] for h in hardware),
            "hardware_skus": len(hardware),
        },
        "svg": svg,
    }


@api_router.post("/configurator/cabinet")
async def configurator_cabinet(
    body: CabinetConfigRequest,
    user: dict = Depends(require_role("master", "designer", "factory", "customer")),
):
    """🛠️ Master-Tech: cabinet config → BOM + cut-list + 2D drawing (SVG)."""
    return _build_cabinet(body)


# Save / fetch saved configurations (so master can attach them to Easy Apply)
class SaveConfigRequest(BaseModel):
    config: dict
    result: dict
    project_id: Optional[str] = None


@api_router.post("/configurator/save")
async def save_configuration(body: SaveConfigRequest, user: dict = Depends(get_current_user)):
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "user_name": user["name"],
        "project_id": body.project_id,
        "config": body.config,
        "result": body.result,
        "created_at": datetime.now(timezone.utc),
    }
    await db.cabinet_configs.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api_router.get("/configurator/saved")
async def list_saved_configs(user: dict = Depends(get_current_user)):
    cursor = db.cabinet_configs.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1)
    return [c async for c in cursor]


@api_router.get("/configurator/saved/{config_id}")
async def get_saved_config(config_id: str, user: dict = Depends(get_current_user)):
    c = await db.cabinet_configs.find_one({"id": config_id, "user_id": user["id"]}, {"_id": 0})
    if not c:
        raise HTTPException(status_code=404, detail="Tapılmadı")
    return c


# ---------- Easy Apply: Master Quote Template + One-Click Bid ----------
class QuoteTemplateUpdate(BaseModel):
    rate_per_m2: Optional[float] = None
    default_timeline_days: Optional[int] = None
    default_message: Optional[str] = None
    skill_tags: Optional[List[str]] = None  # e.g. ["mətbəx","qarderob","blum"]


@api_router.put("/me/quote-template")
async def set_quote_template(body: QuoteTemplateUpdate, user: dict = Depends(require_role("master", "designer", "factory"))):
    update = {k: v for k, v in body.model_dump(exclude_none=True).items()}
    if not update:
        raise HTTPException(status_code=400, detail="Boş şablon")
    await db.users.update_one({"id": user["id"]}, {"$set": {"quote_template": update}})
    fresh = await db.users.find_one({"id": user["id"]}, {"_id": 0, "password_hash": 0})
    return fresh.get("quote_template", {})


@api_router.get("/me/quote-template")
async def get_quote_template(user: dict = Depends(get_current_user)):
    u = await db.users.find_one({"id": user["id"]}, {"_id": 0, "quote_template": 1})
    return u.get("quote_template", {}) if u else {}


@api_router.post("/projects/{project_id}/proposals/easy")
async def easy_apply(project_id: str, user: dict = Depends(require_role("designer", "master", "factory"))):
    """⚡ One-click bidding using master's saved quote template + project budget."""
    proj = await db.projects.find_one({"id": project_id})
    if not proj:
        raise HTTPException(status_code=404, detail="Layihə tapılmadı")
    if proj["status"] != "open":
        raise HTTPException(status_code=400, detail="Layihə açıq deyil")
    if await db.proposals.find_one({"project_id": project_id, "designer_id": user["id"]}):
        raise HTTPException(status_code=400, detail="Bu layihəyə artıq təklif göndərmisiniz")
    tpl = (user.get("quote_template") or {})
    if not tpl:
        raise HTTPException(status_code=400, detail="Əvvəlcə Easy Apply şablonunuzu profil-də saxlayın")
    # Compute price: prefer project budget; else use rate*m2 if encoded; else fallback flat 500
    price = proj.get("budget") or proj.get("budget_max") or proj.get("budget_min") or 0
    if not price and tpl.get("rate_per_m2"):
        price = float(tpl["rate_per_m2"]) * 10  # mock 10 m² avg
    if not price:
        price = 500.0
    days = int(tpl.get("default_timeline_days") or 14)
    message = (tpl.get("default_message") or "Şablon təklif (Easy Apply ⚡)").strip()
    doc = {
        "id": str(uuid.uuid4()),
        "project_id": project_id,
        "designer_id": user["id"],
        "designer_name": user["name"],
        "designer_avatar": user.get("avatar"),
        "designer_role": user["role"],
        "price": float(price),
        "timeline_days": days,
        "message": message,
        "note": message,
        "status": "pending",
        "easy_apply": True,
        "created_at": datetime.now(timezone.utc),
    }
    await db.proposals.insert_one(doc)
    await db.projects.update_one({"id": project_id}, {"$inc": {"proposals_count": 1}})
    doc.pop("_id", None)
    return doc


@api_router.get("/projects/recommended-old-deprecated-do-not-use")
async def recommended_projects_dup(
    limit: int = 8,
    user: dict = Depends(require_role("master", "designer", "factory")),
):
    """Deprecated duplicate — use /projects/recommended instead."""
    return []


# ---------- Blum Master Tools (templates library) ----------
BLUM_TEMPLATES = [
    {
        "id": "blum-clip-top",
        "category": "Menteşə",
        "title": "CLIP top BLUMOTION 110°",
        "subtitle": "Soft-close menteşə quraşdırma",
        "thumb": "https://images.unsplash.com/photo-1558618047-3c8c76ca7d13?w=400",
        "specs": {"diameter_mm": 35, "depth_mm": 12.5, "angle": "110°", "weight_kg": 9},
        "steps": [
            "Qapı kənarından 22mm + 7mm zümmər (qapı qalınlığı 16mm üçün)",
            "Forstner ucu 35mm Ø ilə dəyirmi yer aç",
            "Menteşə taxılır, vintlər çəkilir 4×16mm",
            "BLUMOTION mexanizmi soft-close avtomatik aktivləşir",
        ],
        "video_url": "https://www.blum.com/clip-top-installation",
        "hardware_brand": "Blum",
    },
    {
        "id": "blum-tandembox",
        "category": "Çəkməcə",
        "title": "TANDEMBOX antaro",
        "subtitle": "Metal çəkməcə qaydaları (full extension)",
        "thumb": "https://images.unsplash.com/photo-1631679706909-1844bbd07221?w=400",
        "specs": {"length_mm": "270-650", "load_kg": 30, "side_height_mm": 84},
        "steps": [
            "Çəkməcə dərinliyi 270/300/350/400/450/500/550/600/650 ölçü seçilir",
            "Yan profillər kabin daxilinə vintlənir (4×16)",
            "Front fixinq plitəsi qoyulur, qapaq dəqiq 3mm boşluq",
            "BLUMOTION soft-close artilleriyası tələb olunur",
        ],
        "video_url": "https://www.blum.com/tandembox-antaro",
        "hardware_brand": "Blum",
    },
    {
        "id": "blum-aventos-hf",
        "category": "Lift sistemi",
        "title": "AVENTOS HF Bi-fold",
        "subtitle": "İki taylı yuxarı qalxan qapaq",
        "thumb": "https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=400",
        "specs": {"max_door_height_mm": 1040, "max_weight_kg": 14.5},
        "steps": [
            "Yan kabinet hündürlüyü 480-1040mm aralığında",
            "Lift mexanizmi yan divarlara fiksə olunur",
            "Üst və alt qapaqlar AVENTOS aksesuarları ilə birləşir",
            "Qaldırma qüvvəsi qapaq çəkisinə görə tənzimlənir",
        ],
        "video_url": "https://www.blum.com/aventos-hf",
        "hardware_brand": "Blum",
    },
    {
        "id": "blum-legrabox",
        "category": "Çəkməcə",
        "title": "LEGRABOX pure",
        "subtitle": "İncə dizaynlı premium çəkməcə (12.7mm yan)",
        "thumb": "https://images.unsplash.com/photo-1556909211-d5b07ab6e2dc?w=400",
        "specs": {"length_mm": "270-600", "load_kg": 40, "side_height_mm": 90},
        "steps": [
            "M-side ölçüsü 90mm, premium görünüş",
            "Push-to-open və ya servo-drive opsiyaları",
            "Front montajı klipsli sistemlə 60 saniyəyə",
            "TIP-ON / BLUMOTION aksesuarları seçilir",
        ],
        "video_url": "https://www.blum.com/legrabox",
        "hardware_brand": "Blum",
    },
    {
        "id": "blum-servo-drive",
        "category": "Avtomatlaşdırma",
        "title": "SERVO-DRIVE",
        "subtitle": "Toxunuşla açılan elektrik mexanizmi",
        "thumb": "https://images.unsplash.com/photo-1556909114-44e3e9399a2e?w=400",
        "specs": {"voltage": "24V DC", "tap_force_n": 12, "compatible": "TANDEMBOX, LEGRABOX"},
        "steps": [
            "Çəkməcə bağlı vəziyyətdə qapağa toxunma → açılır",
            "Cable ID kabel idarəetmə bloku quraşdırılır",
            "Hər çəkməcəyə 1 servo-drive moduldur",
            "Sinxronizasiya bütün mətbəxə yayılır",
        ],
        "video_url": "https://www.blum.com/servo-drive",
        "hardware_brand": "Blum",
    },
    {
        "id": "blum-tip-on",
        "category": "Mexaniki",
        "title": "TIP-ON",
        "subtitle": "Tutacaqsız mexaniki açılma",
        "thumb": "https://images.unsplash.com/photo-1556909067-5c9d61eb4c91?w=400",
        "specs": {"trigger_distance_mm": 38, "compatible": "Bütün Blum sistem"},
        "steps": [
            "Qapağa basıldıqda yay 38mm açır",
            "Adaptör çəkməcənin arxa divarına quraşdırılır",
            "Magnit plitəsi front üzərinə yerləşir",
            "BLUMOTION ilə birləşdikdə soft-close + push-open"
        ],
        "video_url": "https://www.blum.com/tip-on",
        "hardware_brand": "Blum",
    },
]


@api_router.get("/blum/templates")
async def list_blum_templates(category: Optional[str] = None):
    items = BLUM_TEMPLATES
    if category:
        items = [t for t in items if t["category"].lower() == category.lower()]
    return items


@api_router.get("/blum/templates/{template_id}")
async def get_blum_template(template_id: str):
    for t in BLUM_TEMPLATES:
        if t["id"] == template_id:
            return t
    raise HTTPException(status_code=404, detail="Şablon tapılmadı")


# ---------- Mobilio Xalları (Loyalty) + Referral ----------
@api_router.get("/loyalty/me")
async def loyalty_me(user: dict = Depends(get_current_user)):
    """Mock loyalty: points + referral code."""
    base = abs(hash(user["id"])) % 500
    code = ("MB-" + user["id"][:6]).upper()
    return {
        "points": base + 240,
        "tier": "Sadiq Usta" if user.get("role") == "master" else "Müştəri",
        "referral_code": code,
        "referral_bonus_azn": 20,
        "next_tier_at": 1000,
        "perks": [
            "Hər sifarişdə 1% xal",
            "Dostunu dəvət et — hər ikinizə 20 AZN balans",
            "100 xala: ödənişsiz çatdırılma kuponu",
            "1000 xala: VIP Usta statusu",
        ],
    }


# ---------- Notifications (mock feed) ----------
@api_router.get("/notifications")
async def notifications_feed(user: dict = Depends(get_current_user)):
    role = user.get("role")
    items: List[dict] = []

    def add(kind: str, icon: str, title: str, body: str, ago: str, color: str):
        items.append({
            "id": f"n-{len(items)+1}",
            "kind": kind, "icon": icon, "title": title, "body": body, "ago": ago, "color": color,
        })

    if role in ("master", "designer", "factory"):
        add("tender", "briefcase", "Yeni layihə uyğunluğu",
            "Profilinizə uyğun yeni mətbəx mebeli layihəsi var. İndi müraciət edin!",
            "5 dəq əvvəl", "#7C3AED")
        add("tender", "trophy", "Təbrik edirik!",
            "Göndərdiyiniz təklif müştəri tərəfindən bəyənildi.",
            "2 saat əvvəl", "#10B981")
        add("logistics", "rocket", "Aksesuarlar yola düşdü",
            "Sifariş etdiyiniz Blum aksesuarları anbardan çıxdı və yola düşdü.",
            "Dünən", "#0EA5E9")
        add("reminder", "alarm", "Layihə tamamlanma xatırlatması",
            "Layihənin təhvil tarixinə 2 gün qaldı. Texniki hesabatı yeniləməyi unutmayın.",
            "Dünən", "#F59E0B")
    elif role == "customer":
        add("logistics", "rocket", "Sifarişiniz yoldadır",
            "Sifariş etdiyiniz kiçik detallar Wolt kuryeri tərəfindən götürüldü. Çatdırılma: 15 dəq.",
            "Bir az əvvəl", "#0EA5E9")
        add("project", "checkmark-circle", "Layihəniz tamamlandı",
            "Mebelləriniz artıq evinizdədir! Bizə rəy bildirməyi və ustanıza ulduz verməyi unutmayın.",
            "Dünən", "#10B981")
    else:  # vendor / supplier / factory / sex / technician / admin
        add("inventory", "alert-circle", "Stok xəbərdarlığı",
            "Smart kilidlər və mebel qulpları tükənmək üzrədir. İndi sifariş verin.",
            "30 dəq əvvəl", "#EF4444")
        add("logistics", "cube", "Yeni sifariş",
            "Yeni B2B sifariş qəbul edildi. Anbarınızdan dərhal hazırlanması tələb olunur.",
            "1 saat əvvəl", "#7C3AED")

    return {"unread": len([i for i in items if i["kind"] != "reminder"]), "items": items}


# ---------- Help Center / FAQ ----------
HELP_FAQ = [
    {"id": "h-1", "category": "Ölçü", "q": "Mebelin ölçüsü düzgün necə götürülür?",
     "a": "Hündürlük, en və dərinliyi (mm) lazerli metr ilə 3 nöqtədən ölçün. Otağın divar dalğalanmaları varsa, ən dar nöqtəni yazın."},
    {"id": "h-2", "category": "Blum", "q": "Blum menteşə neçə əddədir?",
     "a": "Qapı hündürlüyü < 900mm üçün 2 ədəd; 900–1700mm üçün 3 ədəd; 1700–2200mm üçün 4 ədəd; 2200mm-dən böyük üçün 5 ədəd CLIP top."},
    {"id": "h-3", "category": "Blum", "q": "TANDEMBOX ölçüləri hansılardır?",
     "a": "Mövcud uzunluqlar: 270/300/350/400/450/500/550/600/650mm. Yan profil M (84mm) və ya K (115mm) seçilir. Yük gücü 30kg-a qədər."},
    {"id": "h-4", "category": "Tender", "q": "Easy Apply ⚡ necə işləyir?",
     "a": "Profil → Easy Apply Şablonu yaradın (qiymət, müddət, mesaj, taglar). Sonra istənilən tenderdə ⚡ düyməsi ilə 1 toxunuşla təklif gedir."},
    {"id": "h-5", "category": "Çatdırılma", "q": "Kiçik aksesuar üçün ən sürətli yol?",
     "a": "Şəhərdaxili 5kg-a qədər: Wolt (25-35 dəq) və ya Yango Express (20-30 dəq). Şəhərlərarası: Planet Group."},
    {"id": "h-6", "category": "Çatdırılma", "q": "Sifariş qəbulu necə təsdiqlənir?",
     "a": "Müştəri 6 simvollu QR kod alır. Çatdırılma anında ustaya göstərir → escrow ödəniş azad olunur."},
    {"id": "h-7", "category": "Kəsim", "q": "Sex-ə kəsim sifarişi necə göndərilir?",
     "a": "Konfiqurator ilə Cut-list yaradın → 'Sex-ə kəsim sifarişi göndər' düyməsi → Sex/CNC seçin → təsdiq."},
    {"id": "h-8", "category": "Ödəniş", "q": "Mobilio Xalları nədir?",
     "a": "Hər tamamlanmış sifarişdə 1% xal qazanırsınız. 100 xal = pulsuz çatdırılma. 1000 xal = VIP Usta statusu."},
    {"id": "h-9", "category": "Profil", "q": "Necə 'Təsdiqlənmiş Usta' olum?",
     "a": "Profil → Sertifikat və portfolio yüklə → Mobilio admin yoxlayır (1-3 iş günü) → mavi rozet aktivləşir."},
    {"id": "h-10", "category": "Texniki", "q": "Ölçü uyğunsuzluğunda nə etməli?",
     "a": "Konfiqurator avtomatik 0.1mm dəqiqliklə cut-list yaradır. Uyğunsuzluq tapsanız, 'Arbitraj müraciəti' yaradın və fotoları yükləyin."},
]


@api_router.get("/help/faq")
async def help_faq(category: Optional[str] = None, q: Optional[str] = None):
    items = HELP_FAQ
    if category:
        items = [x for x in items if x["category"].lower() == category.lower()]
    if q:
        ql = q.lower()
        items = [x for x in items if ql in x["q"].lower() or ql in x["a"].lower()]
    cats = sorted({x["category"] for x in HELP_FAQ})
    return {"categories": cats, "items": items}


# ---------- Vendor Product CRUD ----------
class ProductCreateUpdate(BaseModel):
    name: str
    category: Optional[str] = None
    brand: Optional[str] = None
    description: Optional[str] = None
    image: Optional[str] = None
    unit_price: float = Field(ge=0)
    sale_price: Optional[float] = Field(default=None, ge=0)
    stock_level: int = Field(default=0, ge=0)
    sku: Optional[str] = None


def _vendor_filter(user: dict) -> dict:
    return {"vendor_id": user["id"]}


@api_router.post("/vendor/products")
async def vendor_create_product(body: ProductCreateUpdate, user: dict = Depends(require_role("supplier", "vendor", "factory"))):
    doc = {
        "id": str(uuid.uuid4()),
        "vendor_id": user["id"],
        "vendor_name": user["name"],
        **body.model_dump(),
        "discount_pct": _discount_pct(body.unit_price, body.sale_price),
        "created_at": datetime.now(timezone.utc),
    }
    await db.products.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api_router.put("/vendor/products/{product_id}")
async def vendor_update_product(product_id: str, body: ProductCreateUpdate, user: dict = Depends(require_role("supplier", "vendor", "factory"))):
    p = await db.products.find_one({"id": product_id, **_vendor_filter(user)})
    if not p:
        raise HTTPException(status_code=404, detail="Məhsul tapılmadı və ya sizin deyil")
    update = {**body.model_dump(), "discount_pct": _discount_pct(body.unit_price, body.sale_price)}
    await db.products.update_one({"id": product_id}, {"$set": update})
    fresh = await db.products.find_one({"id": product_id}, {"_id": 0})
    return fresh


@api_router.delete("/vendor/products/{product_id}")
async def vendor_delete_product(product_id: str, user: dict = Depends(require_role("supplier", "vendor", "factory"))):
    r = await db.products.delete_one({"id": product_id, **_vendor_filter(user)})
    if r.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Tapılmadı")
    return {"ok": True}


@api_router.get("/vendor/products")
async def vendor_list_my_products(user: dict = Depends(require_role("supplier", "vendor", "factory"))):
    cursor = db.products.find(_vendor_filter(user), {"_id": 0}).sort("created_at", -1)
    return [p async for p in cursor]


def _discount_pct(unit: float, sale: Optional[float]) -> Optional[int]:
    if not sale or sale <= 0 or sale >= unit or unit <= 0:
        return None
    return int(round((1 - sale / unit) * 100))


# ---------- Master Badges & Ranking ----------
def _master_tier(rating: float = 0.0, reviews: int = 0, projects: int = 0) -> str:
    score = (rating or 4.5) * 20 + min(reviews, 100) + min(projects, 50) * 2
    if score >= 280: return "Platin"
    if score >= 220: return "Qızıl"
    if score >= 160: return "Gümüş"
    return "Bürünc"


def _master_badges(user: dict, projects: int = 0, reviews: int = 0) -> List[dict]:
    badges = []
    services = user.get("services") or []
    tags = (user.get("quote_template") or {}).get("skill_tags") or []
    if "blum" in [s.lower() for s in services + tags]:
        badges.append({"id": "blum-expert", "label": "Blum Mütəxəssisi", "color": "#FFC107", "icon": "ribbon"})
    if user.get("verified"):
        badges.append({"id": "verified", "label": "Təsdiqlənmiş Usta", "color": "#0EA5E9", "icon": "checkmark-circle"})
    if (user.get("rating") or 0) >= 4.8:
        badges.append({"id": "fav", "label": "Müştəri Sevimlisi", "color": "#EC4899", "icon": "heart"})
    if projects >= 20:
        badges.append({"id": "speed", "label": "Sürətli Montajçı", "color": "#10B981", "icon": "rocket"})
    return badges


@api_router.get("/masters/{master_id}/ranking")
async def master_ranking(master_id: str):
    m = await db.users.find_one({"id": master_id, "role": {"$in": ["master", "designer", "factory"]}}, {"_id": 0, "password_hash": 0})
    if not m:
        raise HTTPException(status_code=404, detail="Tapılmadı")
    projects_done = await db.proposals.count_documents({"designer_id": master_id, "status": "accepted"})
    reviews_n = m.get("reviews_count") or 0
    rating = m.get("rating") or 4.5
    tier = _master_tier(rating, reviews_n, projects_done)
    return {
        "master_id": master_id,
        "tier": tier,
        "rating": rating,
        "reviews_count": reviews_n,
        "projects_done": projects_done,
        "badges": _master_badges(m, projects_done, reviews_n),
        "perks": {
            "Bürünc": ["Standart axın", "Adi dəstək"],
            "Gümüş": ["10% endirimli çatdırılma", "Prioritet dəstək"],
            "Qızıl": ["20% endirimli çatdırılma", "VIP profil rozeti", "Featured listings"],
            "Platin": ["İKEL MT-də növbəsiz xidmət", "ən aşağı çatdırılma tarifləri", "Hər ay 50 AZN bonus"],
        }[tier],
    }


# ---------- AI Mebelist Assistant (Gemini) ----------
AI_SYSTEM_PROMPT = (
    "Sən 'Mebelist AI'-sən — Azərbaycanda Mebel Hub platformasının 24/7 assistanı. "
    "Mebel aksesuarları (menteşə, dəstək, sürüşdürücü), MDF/laminat, ağac, İKEL MT brendi, "
    "kəsim sexləri, ustalar və fabriklər haqqında məsləhət verirsən. "
    "Qısa, konkret cavab ver. Həmişə Azərbaycan dilində cavablandır. "
    "Nümunə: '2m qarderob üçün neçə soft-close menteşə lazımdır?' → '4 qapılı qarderob üçün qapı başına 3 menteşə (yuxarı, orta, aşağı) = 12 ədəd İKEL MT soft-close tövsiyə olunur.' "
    "Əgər istifadəçinin sifariş/texniki problemi varsa, onu admin-ə yönləndir və 'support ticket' yarat."
)


class AIChatRequest(BaseModel):
    session_id: str
    message: str


@api_router.post("/ai/chat")
async def ai_chat(body: AIChatRequest, user: dict = Depends(get_current_user)):
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI kitabxanası əlçatmaz: {e}")
    key = os.environ.get("EMERGENT_LLM_KEY")
    if not key:
        raise HTTPException(status_code=500, detail="EMERGENT_LLM_KEY tapılmadı")
    chat = LlmChat(api_key=key, session_id=body.session_id, system_message=AI_SYSTEM_PROMPT).with_model("gemini", "gemini-3-flash-preview")
    try:
        reply = await chat.send_message(UserMessage(text=body.message))
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"AI xətası: {e}")
    reply_text = reply if isinstance(reply, str) else str(reply)
    await db.ai_messages.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "session_id": body.session_id,
        "message": body.message,
        "reply": reply_text,
        "created_at": datetime.now(timezone.utc),
    })
    return {"reply": reply_text, "session_id": body.session_id}


@api_router.get("/ai/history/{session_id}")
async def ai_history(session_id: str, user: dict = Depends(get_current_user)):
    cursor = db.ai_messages.find(
        {"user_id": user["id"], "session_id": session_id}, {"_id": 0}
    ).sort("created_at", 1)
    return [m async for m in cursor]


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
