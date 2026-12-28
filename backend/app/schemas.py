from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    email: str
    password: str
    otp: Optional[str] = ""


class CategoryCreate(BaseModel):
    name: str = Field(..., min_length=2)
    slug: str = Field(..., min_length=2)
    description: str = ""
    image: str = ""


class ProductCreate(BaseModel):
    name: str = Field(..., min_length=2)
    category_id: str
    brand: str
    model: str
    price: float = Field(..., gt=0)
    discount_price: Optional[float] = Field(default=None, gt=0)
    stock: int = Field(default=0, ge=0)
    short_desc: str = ""
    images: List[str] = []
    specs: Dict[str, str] = {}
    featured: bool = False
    best_seller: bool = False
    new_arrival: bool = False


class StockUpdate(BaseModel):
    stock: int = Field(..., ge=0)


class OrderItem(BaseModel):
    product_id: str
    qty: int = Field(..., gt=0)


class OrderCreate(BaseModel):
    customer_name: str = Field(..., min_length=2)
    email: Optional[str] = ""
    otp: Optional[str] = ""
    phone: str = Field(..., min_length=6)
    address: str = Field(..., min_length=5)
    city: Optional[str] = ""
    payment_method: str = "Cash on Delivery (COD)"
    notes: str = ""
    source: str = "Checkout"
    items: List[OrderItem] = Field(..., min_length=1)

class OrderStatusUpdate(BaseModel):
    status: str = Field(..., pattern="^(New|Pending|Completed|Cancelled)$")


class OfferCreate(BaseModel):
    title: str
    badge: str = "OFFER"
    code: str
    discount_percent: float = 0
    description: str = ""
    active: bool = True


class PaymentMethod(BaseModel):
    id: str
    label: str
    enabled: bool = True
    instructions: str = ""


class ShopSettingsUpdate(BaseModel):
    shop_name: str
    tagline: str = ""
    phone: str
    whatsapp: str
    email: str
    address: str
    currency: str = "PKR"
    delivery_fee: float = 200
    free_delivery_min: float = 15000
    delivery_time: str = "2-4 working days"
    low_stock_threshold: int = 10
    payment_methods: List[PaymentMethod] = []
    # Admin-editable Home Page fields
    announcement_text: str = "Free delivery across Pakistan on orders above PKR 15,000"
    hero_badge: str = "Trusted Medical & Surgical Supplier"
    hero_title: str = "Precision Surgical & Medical Supplies"
    hero_subtitle: str = "Genuine diagnostic devices, surgical instruments, disposables, and hospital equipment delivered nationwide."
    hero_image: str = ""
    hero_cta_text: str = "Shop Products"
    bulk_title: str = "Need Bulk Supply for Your Clinic or Hospital?"
    bulk_subtitle: str = "Get special wholesale rates, verified brands, and dedicated dispatch support."
    # Global Theme (applies across whole website)
    primary_color: str = "#0a0a0a"
    accent_color: str = "#dc2626"
    bg_color: str = "#ffffff"
    text_color: str = "#0a0a0a"
    font_family: str = "Inter, system-ui, sans-serif"
    # Multiple Home Page Banners
    banners: List[Dict[str, str]] = []
    banner_interval: int = 5

class BrandCreate(BaseModel):
    name: str = Field(..., min_length=1)
    description: str = ""


class AdminUserCreate(BaseModel):
    name: str = Field(..., min_length=2)
    email: str = Field(..., min_length=5)
    password: str = Field(..., min_length=6)

class OtpRequest(BaseModel):
    email: str = Field(..., min_length=5)
    customer_name: str = ""
