from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime

# --- Collection ---
class CollectionBase(BaseModel):
    name: str
    season: str
    year: int
    discount_percentage: float = 0.0
    status: str = "active"

class CollectionCreate(CollectionBase):
    pass

class CollectionResponse(CollectionBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True

# --- SKU ---
class SKUBase(BaseModel):
    sku_code: str
    color: str
    size: str
    barcode: str
    price: float
    promotional_price: Optional[float] = None
    min_stock: int = 2
    max_stock: int = 50

class SKUCreate(BaseModel):
    color: str
    size: str
    price: float
    min_stock: int = 2
    max_stock: int = 50
    barcode: Optional[str] = None # opcional, gerado automaticamente se não enviado

class SKUResponse(SKUBase):
    id: int
    product_id: int
    created_at: datetime

    class Config:
        from_attributes = True

# --- Product ---
class ProductBase(BaseModel):
    name: str
    code: str
    description: Optional[str] = None
    category: str
    unit_of_measure: str = "un"
    active: bool = True
    collection_id: Optional[int] = None

class ProductCreate(ProductBase):
    skus: List[SKUCreate] = []

class ProductResponse(ProductBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True

class ProductResponseWithSKUs(ProductResponse):
    skus: List[SKUResponse] = []
    collection: Optional[CollectionResponse] = None

# --- Warehouse ---
class WarehouseBase(BaseModel):
    name: str
    code: str
    description: Optional[str] = None

class WarehouseResponse(WarehouseBase):
    id: int

    class Config:
        from_attributes = True

# --- Stock ---
class StockBase(BaseModel):
    sku_id: int
    warehouse_id: int
    quantity: int

class StockResponse(StockBase):
    id: int
    sku: Optional[SKUResponse] = None
    warehouse: Optional[WarehouseResponse] = None

    class Config:
        from_attributes = True

# --- Supplier ---
class SupplierBase(BaseModel):
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    lead_time_days: int = 7
    min_order_value: float = 500.0
    performance_score: float = 100.0

class SupplierCreate(SupplierBase):
    pass

class SupplierResponse(SupplierBase):
    id: int

    class Config:
        from_attributes = True

# --- Client ---
class ClientBase(BaseModel):
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None

class ClientCreate(ClientBase):
    pass

class ClientResponse(ClientBase):
    id: int

    class Config:
        from_attributes = True

# --- StockMovement ---
class StockMovementBase(BaseModel):
    sku_id: int
    warehouse_id: int
    dest_warehouse_id: Optional[int] = None
    type: str # "entry", "exit", "transfer", "adjustment"
    quantity: int
    reason: Optional[str] = None

class StockMovementCreate(StockMovementBase):
    pass

class StockMovementResponse(StockMovementBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True

# --- Transfer ---
class TransferBase(BaseModel):
    origin_warehouse_id: int
    dest_warehouse_id: int
    sku_id: int
    quantity: int
    status: str = "pending"

class TransferCreate(TransferBase):
    pass

class TransferResponse(TransferBase):
    id: int
    requested_date: datetime
    received_date: Optional[datetime] = None

    class Config:
        from_attributes = True

# --- Reservation ---
class ReservationBase(BaseModel):
    sku_id: int
    warehouse_id: int
    customer_name: str
    quantity: int = 1
    type: str = "reservation"
    status: str = "active"
    expires_in_minutes: int = 15 # usado no input

class ReservationCreate(ReservationBase):
    pass

class ReservationResponse(BaseModel):
    id: int
    sku_id: int
    warehouse_id: int
    customer_name: str
    quantity: int
    type: str
    status: str
    created_at: datetime
    expires_at: datetime

    class Config:
        from_attributes = True
