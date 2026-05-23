from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from datetime import datetime, timedelta
from typing import List, Optional
from ..database import get_db
from .. import models, schemas, crud
from ..redis_client import redis_client, delete_cache_pattern, set_cache

router = APIRouter(
    prefix="/pos",
    tags=["POS & Omnichannel"]
)

# --- PDV CHECKOUT (BAIXA AUTOMÁTICA) ---
@router.post("/checkout")
def pdv_checkout(
    items: List[dict], # ex: [ { "sku_id": 1, "quantity": 2 } ]
    warehouse_id: int,
    db: Session = Depends(get_db)
):
    wh = db.query(models.Warehouse).filter(models.Warehouse.id == warehouse_id).first()
    if not wh:
        raise HTTPException(status_code=404, detail="Local de venda (depósito/loja) não encontrado")

    # 1. Validar estoques de todos os itens antes de começar a baixar
    to_process = []
    for item in items:
        sku_id = item["sku_id"]
        qty = item["quantity"]
        sku = db.query(models.SKU).filter(models.SKU.id == sku_id).first()
        if not sku:
            raise HTTPException(status_code=404, detail=f"SKU ID {sku_id} não encontrado")

        stock = crud.get_stock_by_sku_and_wh(db, sku_id, warehouse_id)
        current_qty = stock.quantity if stock else 0

        if current_qty < qty:
            raise HTTPException(
                status_code=400,
                detail=f"Estoque insuficiente de {sku.sku_code} em {wh.name}. Saldo: {current_qty}, Solicitado: {qty}"
            )
        to_process.append((sku_id, qty, sku.sku_code))

    # 2. Executar baixas e registrar movimentações de saída
    for sku_id, qty, sku_code in to_process:
        crud.add_stock_movement(
            db=db,
            sku_id=sku_id,
            warehouse_id=warehouse_id,
            type="exit",
            quantity=qty,
            reason="venda"
        )

    # 3. Invalidar cache
    delete_cache_pattern("reports:*")

    return {
        "status": "success",
        "message": f"Venda processada com sucesso no caixa da {wh.name}! Baixa efetuada em grade."
    }

# --- OMNICHANNEL RESERVATIONS (RESERVAS COM TTL) ---
@router.get("/reservations", response_model=List[schemas.ReservationResponse])
def list_reservations(db: Session = Depends(get_db)):
    # Opcional: Atualizar status de expiração baseado no horário atual antes de retornar
    now = datetime.utcnow()
    expired = db.query(models.Reservation).filter(
        models.Reservation.status == "active",
        models.Reservation.expires_at < now
    ).all()

    for res in expired:
        res.status = "expired"
        # Devolver estoque correspondente
        crud.add_stock_movement(
            db=db,
            sku_id=res.sku_id,
            warehouse_id=res.warehouse_id,
            type="entry",
            quantity=res.quantity,
            reason="Reserva expirada - Reintegração automática"
        )
    if expired:
        db.commit()
        delete_cache_pattern("reports:*")

    return db.query(models.Reservation).order_by(models.Reservation.id.desc()).all()

@router.post("/reserve", response_model=schemas.ReservationResponse, status_code=status.HTTP_201_CREATED)
def create_reservation(
    reserve: schemas.ReservationCreate,
    db: Session = Depends(get_db)
):
    sku = db.query(models.SKU).filter(models.SKU.id == reserve.sku_id).first()
    if not sku:
        raise HTTPException(status_code=404, detail="SKU não encontrado")

    wh = db.query(models.Warehouse).filter(models.Warehouse.id == reserve.warehouse_id).first()
    if not wh:
        raise HTTPException(status_code=404, detail="Local de armazenamento não encontrado")

    # Verificar estoque disponível
    stock = crud.get_stock_by_sku_and_wh(db, reserve.sku_id, reserve.warehouse_id)
    if not stock or stock.quantity < reserve.quantity:
        raise HTTPException(
            status_code=400,
            detail=f"Estoque insuficiente para efetuar reserva. Saldo: {stock.quantity if stock else 0} unidades."
        )

    # Definir prazos
    now = datetime.utcnow()
    expires_at = now + timedelta(minutes=reserve.expires_in_minutes)

    # 1. Criar registro no banco
    db_res = models.Reservation(
        sku_id=reserve.sku_id,
        warehouse_id=reserve.warehouse_id,
        customer_name=reserve.customer_name,
        quantity=reserve.quantity,
        type=reserve.type,
        status="active",
        created_at=now,
        expires_at=expires_at
    )
    db.add(db_res)
    
    # 2. Deduzir saldo de estoque temporariamente (reservado)
    stock.quantity -= reserve.quantity
    
    db.commit()
    db.refresh(db_res)

    # 3. Criar chave correspondente no Redis com TTL nativo
    # Quando o Redis expirar ou no PDV, garantiremos o controle
    if redis_client:
        redis_key = f"reservations:{db_res.id}"
        # Salva dados simplificados e expira em N minutos
        set_cache(redis_key, {"reservation_id": db_res.id, "sku_id": reserve.sku_id}, expire_seconds=reserve.expires_in_minutes * 60)

    # Registrar movimentação de saída temporária
    crud.add_stock_movement(
        db=db,
        sku_id=reserve.sku_id,
        warehouse_id=reserve.warehouse_id,
        type="exit",
        quantity=reserve.quantity,
        reason=f"Reserva para cliente {reserve.customer_name}"
    )

    delete_cache_pattern("reports:*")

    return db_res

@router.post("/reserve/{reservation_id}/commit")
def commit_reservation(reservation_id: int, db: Session = Depends(get_db)):
    res = db.query(models.Reservation).filter(models.Reservation.id == reservation_id).first()
    if not res:
        raise HTTPException(status_code=404, detail="Reserva não encontrada")

    if res.status != "active":
        raise HTTPException(status_code=400, detail=f"Esta reserva não está ativa. Status atual: {res.status}")

    # Efetivar reserva em faturamento/venda oficial
    # Como o estoque já foi baixado na criação, apenas marcamos como finalizado
    res.status = "completed"
    db.commit()

    # Remover chave do Redis
    if redis_client:
        redis_client.delete(f"reservations:{res.id}")

    return {
        "status": "success",
        "message": f"Reserva do cliente {res.customer_name} convertida em faturamento com sucesso!"
    }

@router.post("/reserve/{reservation_id}/cancel")
def cancel_reservation(reservation_id: int, db: Session = Depends(get_db)):
    res = db.query(models.Reservation).filter(models.Reservation.id == reservation_id).first()
    if not res:
        raise HTTPException(status_code=404, detail="Reserva não encontrada")

    if res.status != "active":
        raise HTTPException(status_code=400, detail=f"Esta reserva não está ativa. Status atual: {res.status}")

    # Reintegrar estoque
    stock = crud.get_stock_by_sku_and_wh(db, res.sku_id, res.warehouse_id)
    if not stock:
        stock = models.Stock(sku_id=res.sku_id, warehouse_id=res.warehouse_id, quantity=0)
        db.add(stock)
    stock.quantity += res.quantity

    # Registrar movimentação de devolução de reserva
    crud.add_stock_movement(
        db=db,
        sku_id=res.sku_id,
        warehouse_id=res.warehouse_id,
        type="entry",
        quantity=res.quantity,
        reason="Reserva cancelada - Reintegração imediata"
    )

    res.status = "cancelled"
    db.commit()

    # Remover chave do Redis
    if redis_client:
        redis_client.delete(f"reservations:{res.id}")

    delete_cache_pattern("reports:*")

    return {
        "status": "success",
        "message": f"Reserva de {res.customer_name} cancelada e saldo de {res.quantity} unidades devolvidos à grade!"
    }
