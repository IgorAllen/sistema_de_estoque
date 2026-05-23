from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from ..database import get_db
from .. import models, schemas, crud
from ..redis_client import delete_cache_pattern

router = APIRouter(
    prefix="/collections",
    tags=["Collections"]
)

@router.get("/", response_model=List[schemas.CollectionResponse])
def list_collections(db: Session = Depends(get_db)):
    return db.query(models.Collection).all()

@router.post("/", response_model=schemas.CollectionResponse, status_code=status.HTTP_201_CREATED)
def create_collection(collection: schemas.CollectionCreate, db: Session = Depends(get_db)):
    delete_cache_pattern("reports:*")
    return crud.create_collection(db, collection)

@router.post("/{collection_id}/clearance", response_model=schemas.CollectionResponse)
def apply_clearance(collection_id: int, discount_percentage: float, db: Session = Depends(get_db)):
    collection = db.query(models.Collection).filter(models.Collection.id == collection_id).first()
    if not collection:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Coleção não encontrada."
        )

    if discount_percentage < 0 or discount_percentage > 100:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="O percentual de desconto deve estar entre 0 e 100."
        )

    # Atualizar a coleção
    collection.discount_percentage = discount_percentage
    collection.status = "clearance"

    # Atualizar preços promocionais em lote para todos os SKUs dos produtos desta coleção
    products = db.query(models.Product).filter(models.Product.collection_id == collection_id).all()
    for product in products:
        for sku in product.skus:
            sku.promotional_price = round(sku.price * (1 - (discount_percentage / 100.0)), 2)

    db.commit()
    db.refresh(collection)

    # Invalidar caches de relatórios no Redis
    delete_cache_pattern("reports:*")

    return collection

@router.get("/{collection_id}/performance")
def get_collection_performance(collection_id: int, db: Session = Depends(get_db)):
    collection = db.query(models.Collection).filter(models.Collection.id == collection_id).first()
    if not collection:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Coleção não encontrada."
        )

    # Calcular o total vendido desta coleção baseado nas saídas (vendas)
    products = db.query(models.Product).filter(models.Product.collection_id == collection_id).all()
    product_ids = [p.id for p in products]

    if not product_ids:
        return {
            "collection_id": collection_id,
            "name": collection.name,
            "total_sold_units": 0,
            "total_revenue": 0.0,
            "inventory_remaining": 0
        }

    skus = db.query(models.SKU).filter(models.SKU.product_id.in_(product_ids)).all()
    sku_ids = [s.id for s in skus]

    # Somar saídas do estoque com razão "venda"
    sales = db.query(
        models.StockMovement.sku_id,
        models.StockMovement.quantity
    ).filter(
        models.StockMovement.sku_id.in_(sku_ids),
        models.StockMovement.type == "exit",
        models.StockMovement.reason == "venda"
    ).all()

    total_sold = sum(sale.quantity for sale in sales)

    # Calcular receita estimada baseada no preço do SKU
    sku_price_map = {s.id: (s.promotional_price if s.promotional_price else s.price) for s in skus}
    total_revenue = sum(sale.quantity * sku_price_map.get(sale.sku_id, 0.0) for sale in sales)

    # Saldo em estoque restante
    remaining_stock = db.query(models.Stock).filter(models.Stock.sku_id.in_(sku_ids)).all()
    total_remaining = sum(stock.quantity for stock in remaining_stock)

    return {
        "collection_id": collection_id,
        "name": collection.name,
        "total_sold_units": total_sold,
        "total_revenue": round(total_revenue, 2),
        "inventory_remaining": total_remaining
    }
