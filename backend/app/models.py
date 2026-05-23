import datetime
from sqlalchemy import Column, Integer, String, Float, ForeignKey, DateTime, Boolean
from sqlalchemy.orm import relationship
from .database import Base

class Collection(Base):
    __tablename__ = "collections"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    season = Column(String, nullable=False) # e.g. "Verão", "Inverno"
    year = Column(Integer, nullable=False)
    discount_percentage = Column(Float, default=0.0) # para liquidações automáticas
    status = Column(String, default="active") # "active", "clearance", "archived"
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    products = relationship("Product", back_populates="collection")

class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True, nullable=False)
    code = Column(String, unique=True, index=True, nullable=False) # Código geral do produto
    description = Column(String, nullable=True)
    category = Column(String, index=True, nullable=False) # e.g. "Camiseta", "Casaco", "Calça"
    unit_of_measure = Column(String, default="un") # e.g. "un", "pc"
    active = Column(Boolean, default=True)
    collection_id = Column(Integer, ForeignKey("collections.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    collection = relationship("Collection", back_populates="products")
    skus = relationship("SKU", back_populates="product", cascade="all, delete-orphan")

class SKU(Base):
    __tablename__ = "skus"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    sku_code = Column(String, unique=True, index=True, nullable=False) # ex: CAM-AZUL-M
    color = Column(String, nullable=False)
    size = Column(String, nullable=False) # PP, P, M, G, GG
    barcode = Column(String, unique=True, index=True, nullable=False)
    price = Column(Float, nullable=False)
    promotional_price = Column(Float, nullable=True)
    min_stock = Column(Integer, default=2)
    max_stock = Column(Integer, default=50)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    product = relationship("Product", back_populates="skus")
    stocks = relationship("Stock", back_populates="sku", cascade="all, delete-orphan")
    movements = relationship("StockMovement", back_populates="sku", cascade="all, delete-orphan")

class Warehouse(Base):
    __tablename__ = "warehouses"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, nullable=False) # ex: "Depósito Central", "Loja Jardins"
    code = Column(String, unique=True, nullable=False) # ex: "MATRIZ", "JARDINS"
    description = Column(String, nullable=True)

    stocks = relationship("Stock", back_populates="warehouse")

class Stock(Base):
    __tablename__ = "stocks"

    id = Column(Integer, primary_key=True, index=True)
    sku_id = Column(Integer, ForeignKey("skus.id"), nullable=False)
    warehouse_id = Column(Integer, ForeignKey("warehouses.id"), nullable=False)
    quantity = Column(Integer, default=0, nullable=False)

    sku = relationship("SKU", back_populates="stocks")
    warehouse = relationship("Warehouse", back_populates="stocks")

class Supplier(Base):
    __tablename__ = "suppliers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, nullable=True)
    phone = Column(String, nullable=True)
    lead_time_days = Column(Integer, default=7) # prazo de entrega
    min_order_value = Column(Float, default=500.0) # pedido mínimo em R$
    performance_score = Column(Float, default=100.0) # histórico de performance 0-100

class Client(Base):
    __tablename__ = "clients"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, nullable=True)
    phone = Column(String, nullable=True)

class StockMovement(Base):
    __tablename__ = "stock_movements"

    id = Column(Integer, primary_key=True, index=True)
    sku_id = Column(Integer, ForeignKey("skus.id"), nullable=False)
    warehouse_id = Column(Integer, ForeignKey("warehouses.id"), nullable=False)
    dest_warehouse_id = Column(Integer, ForeignKey("warehouses.id"), nullable=True) # para transferências
    type = Column(String, nullable=False) # "entry" (entrada), "exit" (saída), "transfer" (transferência), "adjustment" (ajuste)
    quantity = Column(Integer, nullable=False)
    reason = Column(String, nullable=True) # ex: "venda", "devolução", "descarte", "ajuste manual"
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    sku = relationship("SKU", back_populates="movements")

class Transfer(Base):
    __tablename__ = "transfers"

    id = Column(Integer, primary_key=True, index=True)
    origin_warehouse_id = Column(Integer, ForeignKey("warehouses.id"), nullable=False)
    dest_warehouse_id = Column(Integer, ForeignKey("warehouses.id"), nullable=False)
    sku_id = Column(Integer, ForeignKey("skus.id"), nullable=False)
    quantity = Column(Integer, nullable=False)
    status = Column(String, default="pending") # "pending", "in_transit", "completed"
    requested_date = Column(DateTime, default=datetime.datetime.utcnow)
    received_date = Column(DateTime, nullable=True)

class Reservation(Base):
    __tablename__ = "reservations"

    id = Column(Integer, primary_key=True, index=True)
    sku_id = Column(Integer, ForeignKey("skus.id"), nullable=False)
    warehouse_id = Column(Integer, ForeignKey("warehouses.id"), nullable=False)
    customer_name = Column(String, nullable=False)
    quantity = Column(Integer, default=1, nullable=False)
    type = Column(String, default="reservation") # "reservation", "ecommerce_hold"
    status = Column(String, default="active") # "active", "completed", "cancelled", "expired"
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    expires_at = Column(DateTime, nullable=False)
