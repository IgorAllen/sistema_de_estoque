from sqlalchemy.orm import Session
from sqlalchemy import func
from . import models, schemas
import datetime

# --- BARCODE GENERATOR EAN-13 ---
def generate_barcode(category: str, product_code: str, color: str, size: str) -> str:
    # Cria um número único de 12 dígitos baseado nas strings
    val = f"789{abs(hash(category)) % 10:01d}{abs(hash(product_code)) % 1000:03d}{abs(hash(color)) % 100:02d}{abs(hash(size)) % 100:02d}{int(datetime.datetime.utcnow().timestamp()) % 100:02d}"
    val = val[:12]
    # Dígito verificador
    checksum = sum(int(char) * (3 if idx % 2 else 1) for idx, char in enumerate(val))
    checksum_digit = (10 - (checksum % 10)) % 10
    return val + str(checksum_digit)

# --- PRODUCTS & SKUS ---
def get_product(db: Session, product_id: int):
    return db.query(models.Product).filter(models.Product.id == product_id).first()

def get_product_by_code(db: Session, code: str):
    return db.query(models.Product).filter(models.Product.code == code).first()

def get_products(db: Session, skip: int = 0, limit: int = 100):
    return db.query(models.Product).offset(skip).limit(limit).all()

def create_product(db: Session, product: schemas.ProductCreate):
    db_product = models.Product(
        name=product.name,
        code=product.code,
        description=product.description,
        category=product.category,
        unit_of_measure=product.unit_of_measure,
        active=product.active,
        collection_id=product.collection_id
    )
    db.add(db_product)
    db.commit()
    db.refresh(db_product)

    # Criar SKUs associados
    for sku_in in product.skus:
        # Gerar código de SKU (ex: NOME-COR-TAMANHO)
        clean_name = product.code.upper().replace(" ", "")
        clean_color = sku_in.color.upper().replace(" ", "")
        sku_code = f"{clean_name}-{clean_color}-{sku_in.size.upper()}"

        barcode = sku_in.barcode or generate_barcode(product.category, product.code, sku_in.color, sku_in.size)

        db_sku = models.SKU(
            product_id=db_product.id,
            sku_code=sku_code,
            color=sku_in.color,
            size=sku_in.size,
            barcode=barcode,
            price=sku_in.price,
            min_stock=sku_in.min_stock,
            max_stock=sku_in.max_stock
        )
        db.add(db_sku)
        db.commit()
        db.refresh(db_sku)

        # Inicializar estoque zero para cada depósito cadastrado
        warehouses = db.query(models.Warehouse).all()
        for wh in warehouses:
            db_stock = models.Stock(sku_id=db_sku.id, warehouse_id=wh.id, quantity=0)
            db.add(db_stock)
        db.commit()

    return db_product

# --- STOCK CONTROL & MOVEMENTS ---
def get_stock_by_sku_and_wh(db: Session, sku_id: int, warehouse_id: int):
    return db.query(models.Stock).filter(
        models.Stock.sku_id == sku_id,
        models.Stock.warehouse_id == warehouse_id
    ).first()

def add_stock_movement(db: Session, sku_id: int, warehouse_id: int, type: str, quantity: int, reason: str, dest_warehouse_id: int = None):
    # Registrar movimentação
    movement = models.StockMovement(
        sku_id=sku_id,
        warehouse_id=warehouse_id,
        dest_warehouse_id=dest_warehouse_id,
        type=type,
        quantity=quantity,
        reason=reason
    )
    db.add(movement)

    # Atualizar saldo na tabela Stocks da origem
    stock = get_stock_by_sku_and_wh(db, sku_id, warehouse_id)
    if not stock:
        stock = models.Stock(sku_id=sku_id, warehouse_id=warehouse_id, quantity=0)
        db.add(stock)

    if type == "entry":
        stock.quantity += quantity
    elif type == "exit":
        stock.quantity = max(0, stock.quantity - quantity)
    elif type == "adjustment":
        stock.quantity = quantity # No ajuste definimos a quantidade exata
    elif type == "transfer" and dest_warehouse_id:
        # Subtrai da origem
        stock.quantity = max(0, stock.quantity - quantity)
        # Adiciona no destino
        dest_stock = get_stock_by_sku_and_wh(db, sku_id, dest_warehouse_id)
        if not dest_stock:
            dest_stock = models.Stock(sku_id=sku_id, warehouse_id=dest_warehouse_id, quantity=0)
            db.add(dest_stock)
        dest_stock.quantity += quantity

    db.commit()
    return movement

# --- COLLECTIONS ---
def get_collections(db: Session):
    return db.query(models.Collection).all()

def create_collection(db: Session, collection: schemas.CollectionCreate):
    db_collection = models.Collection(**collection.model_dump())
    db.add(db_collection)
    db.commit()
    db.refresh(db_collection)
    return db_collection

# --- WAREHOUSES ---
def get_warehouses(db: Session):
    return db.query(models.Warehouse).all()

def get_warehouse_by_code(db: Session, code: str):
    return db.query(models.Warehouse).filter(models.Warehouse.code == code).first()
