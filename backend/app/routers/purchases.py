from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Optional
import asyncio
from ..database import get_db
from .. import models, schemas, crud
from ..redis_client import delete_cache_pattern

router = APIRouter(
    prefix="/purchases",
    tags=["Purchases"]
)

# --- SUPPLIERS ---
@router.get("/suppliers", response_model=List[schemas.SupplierResponse])
def list_suppliers(db: Session = Depends(get_db)):
    return db.query(models.Supplier).all()

@router.post("/suppliers", response_model=schemas.SupplierResponse, status_code=status.HTTP_201_CREATED)
def create_supplier(supplier: schemas.SupplierCreate, db: Session = Depends(get_db)):
    db_sup = models.Supplier(**supplier.model_dump())
    db.add(db_sup)
    db.commit()
    db.refresh(db_sup)
    return db_sup

# --- INTELLIGENT REPLENISHMENT ---
@router.get("/replenishment-suggestions")
def get_replenishment_suggestions(db: Session = Depends(get_db)):
    # Sugere compras para todos os SKUs que estão abaixo do min_stock
    skus = db.query(models.SKU).all()
    suggestions = []

    # Mapear fornecedores por produto/categoria para dar uma sugestão agrupada por fornecedor
    # Para o mock, vamos simplesmente atribuir um fornecedor a cada produto de forma consistente
    suppliers = db.query(models.Supplier).all()
    if not suppliers:
        return []

    for sku in skus:
        total_stock = db.query(func.sum(models.Stock.quantity)).filter(models.Stock.sku_id == sku.id).scalar() or 0
        
        if total_stock <= sku.min_stock:
            # Sugerir completar até o max_stock
            suggested_qty = sku.max_stock - total_stock
            
            # Escolher fornecedor baseado no ID do produto de forma determinística
            supplier = suppliers[sku.product_id % len(suppliers)]

            suggestions.append({
                "sku_id": sku.id,
                "sku_code": sku.sku_code,
                "product_name": sku.product.name,
                "color": sku.color,
                "size": sku.size,
                "current_stock": int(total_stock),
                "min_stock": sku.min_stock,
                "max_stock": sku.max_stock,
                "suggested_quantity": suggested_qty,
                "estimated_cost": round(suggested_qty * (sku.price * 0.5), 2), # Custo médio de compra é 50% do preço de venda
                "supplier_id": supplier.id,
                "supplier_name": supplier.name,
                "supplier_min_order": supplier.min_order_value,
                "lead_time_days": supplier.lead_time_days
            })

    # Agrupar sugestões por fornecedor para validar pedido mínimo
    suggestions_by_supplier = {}
    for sug in suggestions:
        s_id = sug["supplier_id"]
        if s_id not in suggestions_by_supplier:
            suggestions_by_supplier[s_id] = {
                "supplier_id": s_id,
                "supplier_name": sug["supplier_name"],
                "min_order_value": sug["supplier_min_order"],
                "total_estimated_cost": 0.0,
                "items": []
            }
        suggestions_by_supplier[s_id]["total_estimated_cost"] += sug["estimated_cost"]
        suggestions_by_supplier[s_id]["items"].append(sug)

    # Adicionar flag de conformidade de pedido mínimo
    result = list(suggestions_by_supplier.values())
    for s in result:
        s["total_estimated_cost"] = round(s["total_estimated_cost"], 2)
        s["meets_minimum"] = s["total_estimated_cost"] >= s["min_order_value"]

    return result

# --- PURCHASE ORDERS (SIMULADOR) ---
# Modelo simplificado para armazenar ordens de compra em banco (vamos usar uma tabela genérica ou modelo ad-hoc no banco)
# Para fins de robustez, usaremos logs de StockMovement do tipo "entry" com razão "compra_fornecedor" para registrar faturamento de pedidos.
# Vamos criar um fluxo simples para simular a chegada do pedido.

@router.post("/orders")
def place_purchase_order(supplier_id: int, items: List[dict], background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    supplier = db.query(models.Supplier).filter(models.Supplier.id == supplier_id).first()
    if not supplier:
        raise HTTPException(status_code=404, detail="Fornecedor não encontrado")

    # Localizar depósito central para receber as mercadorias (MATRIZ)
    central_wh = db.query(models.Warehouse).filter(models.Warehouse.code == "MATRIZ").first()
    if not central_wh:
        raise HTTPException(status_code=400, detail="Depósito Central (MATRIZ) não configurado.")

    total_value = 0.0
    processed_items = []
    for item in items:
        sku_id = item["sku_id"]
        qty = item["quantity"]
        sku = db.query(models.SKU).filter(models.SKU.id == sku_id).first()
        if not sku:
            continue
        
        cost = round(sku.price * 0.5, 2)
        total_value += cost * qty
        processed_items.append({"sku_id": sku_id, "quantity": qty, "cost": cost})

    # Simular prazo de entrega (lead time) via Background Task
    # Para o demonstrador, vamos agendar uma tarefa em background que atualizará o estoque após o lead time simulado (segundos ao invés de dias!)
    simulated_seconds = max(2, supplier.lead_time_days * 2) # ex: 5 dias = 10 segundos

    def simulate_delivery_arrival(db_session_factory, wh_id, order_items, sup_name):
        # Aguarda o tempo simulado
        import time
        time.sleep(simulated_seconds)
        
        # Abre nova conexão para thread em background
        from ..database import SessionLocal as BackgroundSession
        bg_db = BackgroundSession()
        try:
            for it in order_items:
                crud.add_stock_movement(
                    db=bg_db,
                    sku_id=it["sku_id"],
                    warehouse_id=wh_id,
                    type="entry",
                    quantity=it["quantity"],
                    reason=f"Entrada por compra - Fornecedor {sup_name}"
                )
            bg_db.commit()
            # Invalidar cache
            delete_cache_pattern("reports:*")
        finally:
            bg_db.close()

    background_tasks.add_task(
        simulate_delivery_arrival, 
        SessionLocal, 
        central_wh.id, 
        processed_items, 
        supplier.name
    )

    return {
        "status": "pending",
        "supplier_name": supplier.name,
        "total_cost": round(total_value, 2),
        "lead_time_days": supplier.lead_time_days,
        "arrival_eta_seconds": simulated_seconds,
        "message": f"Pedido feito com sucesso! A grade será abastecida no Depósito Central em {simulated_seconds} segundos (lead time simulado)."
    }

# Endpoint para entrada de compra manual instantânea (ignora lead-time para teste rápido)
@router.post("/orders/instant")
def place_instant_purchase_order(supplier_id: int, items: List[dict], db: Session = Depends(get_db)):
    supplier = db.query(models.Supplier).filter(models.Supplier.id == supplier_id).first()
    if not supplier:
        raise HTTPException(status_code=404, detail="Fornecedor não encontrado")

    central_wh = db.query(models.Warehouse).filter(models.Warehouse.code == "MATRIZ").first()
    if not central_wh:
        raise HTTPException(status_code=400, detail="Depósito Central (MATRIZ) não configurado.")

    for item in items:
        sku_id = item["sku_id"]
        qty = item["quantity"]
        
        crud.add_stock_movement(
            db=db,
            sku_id=sku_id,
            warehouse_id=central_wh.id,
            type="entry",
            quantity=qty,
            reason=f"Entrada imediata por compra - Fornecedor {supplier.name}"
        )

    delete_cache_pattern("reports:*")

    return {
        "status": "delivered",
        "message": "Produtos integrados instantaneamente ao estoque central!"
    }
