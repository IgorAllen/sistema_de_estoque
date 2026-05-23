from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Optional
from ..database import get_db
from .. import models, schemas, crud
from ..redis_client import delete_cache_pattern

router = APIRouter(
    prefix="/transfers",
    tags=["Transfers"]
)

# --- WAREHOUSES ---
@router.get("/warehouses", response_model=List[schemas.WarehouseResponse])
def list_warehouses(db: Session = Depends(get_db)):
    return db.query(models.Warehouse).all()

# --- STOCK MATRIX (LOJA VS CENTRAL) ---
@router.get("/stock-matrix")
def get_stock_matrix(db: Session = Depends(get_db)):
    # Retorna uma matriz de SKUs e seus saldos em cada depósito
    # Formato: [ { sku_id, sku_code, product_name, color, size, stocks: { "MATRIZ": 10, "JARDINS": 5 } } ]
    skus = db.query(models.SKU).all()
    warehouses = db.query(models.Warehouse).all()
    
    matrix = []
    for sku in skus:
        stock_map = {}
        for wh in warehouses:
            st = db.query(models.Stock).filter(
                models.Stock.sku_id == sku.id,
                models.Stock.warehouse_id == wh.id
            ).first()
            stock_map[wh.code] = st.quantity if st else 0

        matrix.append({
            "sku_id": sku.id,
            "sku_code": sku.sku_code,
            "product_name": sku.product.name,
            "color": sku.color,
            "size": sku.size,
            "price": sku.price,
            "promotional_price": sku.promotional_price,
            "stocks": stock_map,
            "total_stock": sum(stock_map.values())
        })

    return matrix

# --- TRANSFER WORKFLOW ---
@router.get("/", response_model=List[schemas.TransferResponse])
def list_transfers(db: Session = Depends(get_db)):
    return db.query(models.Transfer).order_by(models.Transfer.id.desc()).all()

@router.post("/", response_model=schemas.TransferResponse, status_code=status.HTTP_201_CREATED)
def create_transfer_request(transfer: schemas.TransferCreate, db: Session = Depends(get_db)):
    # Verificar se depósito de origem e destino existem
    origin = db.query(models.Warehouse).filter(models.Warehouse.id == transfer.origin_warehouse_id).first()
    dest = db.query(models.Warehouse).filter(models.Warehouse.id == transfer.dest_warehouse_id).first()
    if not origin or not dest:
        raise HTTPException(status_code=404, detail="Depósito de origem ou destino não encontrado")

    if transfer.origin_warehouse_id == transfer.dest_warehouse_id:
        raise HTTPException(status_code=400, detail="Depósitos de origem e destino devem ser diferentes")

    # Verificar saldo de estoque na origem
    stock = crud.get_stock_by_sku_and_wh(db, transfer.sku_id, transfer.origin_warehouse_id)
    if not stock or stock.quantity < transfer.quantity:
        raise HTTPException(
            status_code=400,
            detail=f"Estoque insuficiente no local de origem ({origin.name}). Saldo atual: {stock.quantity if stock else 0} unidades."
        )

    # Criar registro de transferência pendente e definir status para in_transit
    # Reduz do saldo da origem e coloca "Em Trânsito"
    db_transfer = models.Transfer(
        origin_warehouse_id=transfer.origin_warehouse_id,
        dest_warehouse_id=transfer.dest_warehouse_id,
        sku_id=transfer.sku_id,
        quantity=transfer.quantity,
        status="in_transit"
    )
    db.add(db_transfer)
    
    # Subtrair temporariamente da origem (para evitar dupla transferência do mesmo saldo)
    stock.quantity -= transfer.quantity
    
    db.commit()
    db.refresh(db_transfer)

    delete_cache_pattern("reports:*")
    return db_transfer

@router.post("/{transfer_id}/complete", response_model=schemas.TransferResponse)
def complete_transfer(transfer_id: int, db: Session = Depends(get_db)):
    transfer = db.query(models.Transfer).filter(models.Transfer.id == transfer_id).first()
    if not transfer:
        raise HTTPException(status_code=404, detail="Transferência não encontrada")

    if transfer.status == "completed":
        raise HTTPException(status_code=400, detail="Esta transferência já foi concluída anteriormente")

    # Adicionar o saldo no destino
    dest_stock = crud.get_stock_by_sku_and_wh(db, transfer.sku_id, transfer.dest_warehouse_id)
    if not dest_stock:
        dest_stock = models.Stock(sku_id=transfer.sku_id, warehouse_id=transfer.dest_warehouse_id, quantity=0)
        db.add(dest_stock)

    dest_stock.quantity += transfer.quantity

    # Registrar movimentação oficial de transferência
    crud.add_stock_movement(
        db=db,
        sku_id=transfer.sku_id,
        warehouse_id=transfer.origin_warehouse_id,
        dest_warehouse_id=transfer.dest_warehouse_id,
        type="transfer",
        quantity=transfer.quantity,
        reason="Transferência entre filiais"
    )

    transfer.status = "completed"
    transfer.received_date = func.now()
    db.commit()
    db.refresh(transfer)

    delete_cache_pattern("reports:*")
    return transfer
