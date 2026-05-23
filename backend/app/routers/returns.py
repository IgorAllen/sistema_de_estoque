from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from ..database import get_db
from .. import models, schemas, crud
from ..redis_client import delete_cache_pattern

router = APIRouter(
    prefix="/returns",
    tags=["Returns & Inventory"]
)

# --- EXCHANGE SIZE/COLOR (TROCA SIMPLES) ---
@router.post("/exchange")
def process_exchange(
    origin_sku_id: int, 
    new_sku_id: int, 
    warehouse_id: int, 
    quantity: int, 
    reason: str,
    db: Session = Depends(get_db)
):
    wh = db.query(models.Warehouse).filter(models.Warehouse.id == warehouse_id).first()
    if not wh:
        raise HTTPException(status_code=404, detail="Depósito não encontrado")

    orig_sku = db.query(models.SKU).filter(models.SKU.id == origin_sku_id).first()
    new_sku = db.query(models.SKU).filter(models.SKU.id == new_sku_id).first()
    if not orig_sku or not new_sku:
        raise HTTPException(status_code=404, detail="SKU de origem ou destino não encontrado")

    # 1. Dar saída no SKU Novo (o cliente está levando a nova peça)
    new_stock = crud.get_stock_by_sku_and_wh(db, new_sku_id, warehouse_id)
    if not new_stock or new_stock.quantity < quantity:
        raise HTTPException(
            status_code=400,
            detail=f"Estoque insuficiente da nova peça ({new_sku.sku_code}) para troca no local {wh.name}. Saldo: {new_stock.quantity if new_stock else 0}"
        )

    crud.add_stock_movement(
        db=db,
        sku_id=new_sku_id,
        warehouse_id=warehouse_id,
        type="exit",
        quantity=quantity,
        reason=f"Saída por troca - Motivo: {reason}"
    )

    # 2. Reintegrar o SKU Antigo (o cliente devolveu a peça)
    # Por padrão, trocas normais são reintegradas para venda imediata
    crud.add_stock_movement(
        db=db,
        sku_id=origin_sku_id,
        warehouse_id=warehouse_id,
        type="entry",
        quantity=quantity,
        reason=f"Entrada por troca - Motivo: {reason}"
    )

    delete_cache_pattern("reports:*")

    return {
        "status": "success",
        "message": f"Troca processada com sucesso! 1x {orig_sku.sku_code} retornada e 1x {new_sku.sku_code} retirada."
    }

# --- RETURN WORKFLOW (DEVOLUÇÕES) ---
@router.post("/return")
def process_return(
    sku_id: int, 
    warehouse_id: int, 
    quantity: int, 
    reason: str, 
    action: str, # "reintegrate" ou "discard"
    db: Session = Depends(get_db)
):
    sku = db.query(models.SKU).filter(models.SKU.id == sku_id).first()
    if not sku:
        raise HTTPException(status_code=404, detail="SKU não encontrado")

    if action not in ["reintegrate", "discard"]:
        raise HTTPException(status_code=400, detail="Ação inválida. Escolha 'reintegrate' ou 'discard'.")

    if action == "reintegrate":
        # Reintegrar ao estoque para revenda
        crud.add_stock_movement(
            db=db,
            sku_id=sku_id,
            warehouse_id=warehouse_id,
            type="entry",
            quantity=quantity,
            reason=f"Retorno ao estoque - Motivo: {reason}"
        )
        msg = f"Peça {sku.sku_code} devolvida e reintegrada com sucesso ao estoque!"
    else:
        # Descartar (defeito crítico, etc.)
        # Registramos uma entrada e logo uma saída por descarte para auditar o fluxo físico
        crud.add_stock_movement(
            db=db,
            sku_id=sku_id,
            warehouse_id=warehouse_id,
            type="entry",
            quantity=quantity,
            reason=f"Retorno para descarte - Motivo: {reason}"
        )
        crud.add_stock_movement(
            db=db,
            sku_id=sku_id,
            warehouse_id=warehouse_id,
            type="exit",
            quantity=quantity,
            reason=f"Descarte por defeito - Motivo: {reason}"
        )
        msg = f"Peça {sku.sku_code} recebida e direcionada para DESCARTE devido a defeitos."

    delete_cache_pattern("reports:*")

    return {
        "status": "success",
        "action_taken": action,
        "message": msg
    }

# --- INVENTÁRIO PERIÓDICO (CONTAGEM FÍSICA) ---
@router.post("/adjust-inventory")
def adjust_inventory(
    sku_id: int,
    warehouse_id: int,
    counted_quantity: int,
    reason: str,
    db: Session = Depends(get_db)
):
    sku = db.query(models.SKU).filter(models.SKU.id == sku_id).first()
    if not sku:
        raise HTTPException(status_code=404, detail="SKU não encontrado")

    stock = crud.get_stock_by_sku_and_wh(db, sku_id, warehouse_id)
    current_qty = stock.quantity if stock else 0

    if counted_quantity < 0:
        raise HTTPException(status_code=400, detail="A quantidade contada física não pode ser negativa.")

    difference = counted_quantity - current_qty

    # Se houver diferença, registramos o ajuste oficial
    if difference != 0:
        crud.add_stock_movement(
            db=db,
            sku_id=sku_id,
            warehouse_id=warehouse_id,
            type="adjustment",
            quantity=counted_quantity, # Passamos a contagem final
            reason=f"Inventário físico periódico - Diferença: {'+' if difference > 0 else ''}{difference}. Justificativa: {reason}"
        )

    delete_cache_pattern("reports:*")

    return {
        "status": "success",
        "previous_quantity": current_qty,
        "new_quantity": counted_quantity,
        "difference": difference,
        "message": f"Ajuste de inventário concluído! Saldo do SKU {sku.sku_code} alterado de {current_qty} para {counted_quantity}."
    }
