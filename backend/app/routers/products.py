from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from ..database import get_db
from .. import models, schemas, crud
from ..redis_client import delete_cache_pattern

router = APIRouter(
    prefix="/products",
    tags=["Products"]
)

@router.get("/", response_model=List[schemas.ProductResponseWithSKUs])
def list_products(search: Optional[str] = None, category: Optional[str] = None, db: Session = Depends(get_db)):
    query = db.query(models.Product)
    if search:
        query = query.filter(
            (models.Product.name.ilike(f"%{search}%")) | 
            (models.Product.code.ilike(f"%{search}%"))
        )
    if category:
        query = query.filter(models.Product.category == category)
    return query.all()

@router.post("/", response_model=schemas.ProductResponseWithSKUs, status_code=status.HTTP_201_CREATED)
def create_product(product: schemas.ProductCreate, db: Session = Depends(get_db)):
    # Verificar se código já existe
    existing = crud.get_product_by_code(db, product.code)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Já existe um produto cadastrado com o código {product.code}."
        )
    
    # Invalidar caches de relatórios no Redis
    delete_cache_pattern("reports:*")
    
    return crud.create_product(db, product)

@router.get("/{product_id}", response_model=schemas.ProductResponseWithSKUs)
def get_product(product_id: int, db: Session = Depends(get_db)):
    db_product = crud.get_product(db, product_id)
    if not db_product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Produto não encontrado."
        )
    return db_product

@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_product(product_id: int, db: Session = Depends(get_db)):
    db_product = crud.get_product(db, product_id)
    if not db_product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Produto não encontrado."
        )
    db.delete(db_product)
    db.commit()
    
    # Invalidar caches de relatórios no Redis
    delete_cache_pattern("reports:*")
    
    return None

@router.get("/sku/{barcode}", response_model=schemas.SKUResponse)
def get_sku_by_barcode(barcode: str, db: Session = Depends(get_db)):
    sku = db.query(models.SKU).filter(models.SKU.barcode == barcode).first()
    if not sku:
        # Tenta também pelo SKU Code
        sku = db.query(models.SKU).filter(models.SKU.sku_code == barcode.upper()).first()
        if not sku:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="SKU/Código de barras não encontrado."
            )
    return sku
