from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Dict, Any
from ..database import get_db
from .. import models
from ..redis_client import get_cache, set_cache

router = APIRouter(
    prefix="/analysis",
    tags=["Analysis"]
)

# --- CURVA ABC ---
@router.get("/curva-abc")
def get_curva_abc(db: Session = Depends(get_db)):
    cache_key = "reports:curva_abc"
    cached = get_cache(cache_key)
    if cached:
        return cached

    # Obter total de vendas (faturamento) agrupado por categoria
    # Unimos StockMovement (exits com motivo venda) com SKU e Product
    sales = db.query(
        models.Product.category,
        func.sum(models.StockMovement.quantity).label("total_qty"),
        func.sum(models.StockMovement.quantity * models.SKU.price).label("revenue")
    ).select_from(models.StockMovement)\
     .join(models.SKU, models.StockMovement.sku_id == models.SKU.id)\
     .join(models.Product, models.SKU.product_id == models.Product.id)\
     .filter(models.StockMovement.type == "exit", models.StockMovement.reason == "venda")\
     .group_by(models.Product.category).all()

    # Se não houver vendas, retornar lista vazia
    if not sales:
        return []

    # Converter para lista de dicts
    categories = []
    total_revenue = 0.0
    for sale in sales:
        revenue = float(sale.revenue or 0.0)
        categories.append({
            "category": sale.category,
            "units_sold": int(sale.total_qty or 0),
            "revenue": round(revenue, 2)
        })
        total_revenue += revenue

    # Ordenar por faturamento decrescente
    categories.sort(key=lambda x: x["revenue"], reverse=True)

    # Calcular percentuais acumulados e classificar (A: 80%, B: 15%, C: 5%)
    accumulated_revenue = 0.0
    result = []
    for cat in categories:
        accumulated_revenue += cat["revenue"]
        percentage = (cat["revenue"] / total_revenue) * 100 if total_revenue > 0 else 0
        accumulated_percentage = (accumulated_revenue / total_revenue) * 100 if total_revenue > 0 else 0

        if accumulated_percentage <= 80:
            classification = "A"
        elif accumulated_percentage <= 95:
            classification = "B"
        else:
            classification = "C"

        result.append({
            **cat,
            "percentage": round(percentage, 2),
            "accumulated_percentage": round(accumulated_percentage, 2),
            "classification": classification
        })

    # Gravar cache no Redis por 5 minutos
    set_cache(cache_key, result, expire_seconds=300)
    return result

# --- MAPA DE CALOR DE TAMANHOS ---
@router.get("/size-heatmap")
def get_size_heatmap(db: Session = Depends(get_db)):
    cache_key = "reports:size_heatmap"
    cached = get_cache(cache_key)
    if cached:
        return cached

    # Agrupa vendas por produto (ID, nome) e tamanho (PP, P, M, G, GG)
    heatmap_data = db.query(
        models.Product.id.label("product_id"),
        models.Product.name.label("product_name"),
        models.SKU.size,
        func.sum(models.StockMovement.quantity).label("units_sold")
    ).select_from(models.StockMovement)\
     .join(models.SKU, models.StockMovement.sku_id == models.SKU.id)\
     .join(models.Product, models.SKU.product_id == models.Product.id)\
     .filter(models.StockMovement.type == "exit", models.StockMovement.reason == "venda")\
     .group_by(models.Product.id, models.Product.name, models.SKU.size).all()

    # Formatar como matriz por produto
    # Formato: { product_id: { name: str, PP: int, P: int, ... } }
    matrix = {}
    for row in heatmap_data:
        p_id = row.product_id
        if p_id not in matrix:
            matrix[p_id] = {
                "product_id": p_id,
                "product_name": row.product_name,
                "PP": 0, "P": 0, "M": 0, "G": 0, "GG": 0
            }
        
        size = row.size.upper()
        if size in matrix[p_id]:
            matrix[p_id][size] = int(row.units_sold or 0)

    result = list(matrix.values())

    set_cache(cache_key, result, expire_seconds=300)
    return result

# --- RUPTURA DE GRADE ---
@router.get("/grade-rupture")
def get_grade_rupture(db: Session = Depends(get_db)):
    cache_key = "reports:grade_rupture"
    cached = get_cache(cache_key)
    if cached:
        return cached

    # Encontrar SKUs que estão zerados em todos os depósitos
    # Unimos SKU e Stock para ver onde a soma de saldo é 0
    zerados = db.query(models.SKU).all()
    rupturas = []

    for sku in zerados:
        total_stock = db.query(func.sum(models.Stock.quantity)).filter(models.Stock.sku_id == sku.id).scalar() or 0
        if total_stock == 0:
            # Calcular vendas do produto nos últimos 30 dias para ver a demanda perdida
            product_sales = db.query(func.sum(models.StockMovement.quantity))\
                .select_from(models.StockMovement)\
                .join(models.SKU, models.StockMovement.sku_id == models.SKU.id)\
                .filter(
                    models.SKU.product_id == sku.product_id,
                    models.StockMovement.type == "exit",
                    models.StockMovement.reason == "venda",
                    models.StockMovement.created_at >= (func.now() - func.cast('30 days', func.interval))
                ).scalar() or 0

            # Estimar vendas perdidas (ex: se o produto vende 20 unidades/mês, o SKU M zerado pode representar ~4 perdas/mês)
            estimated_lost_sales = int(product_sales * 0.25) # 25% de taxa de perda de grade
            if estimated_lost_sales > 0:
                rupturas.append({
                    "sku_id": sku.id,
                    "sku_code": sku.sku_code,
                    "product_name": sku.product.name,
                    "color": sku.color,
                    "size": sku.size,
                    "estimated_lost_sales_units": max(1, estimated_lost_sales),
                    "potential_revenue_loss": round(max(1, estimated_lost_sales) * sku.price, 2)
                })

    rupturas.sort(key=lambda x: x["potential_revenue_loss"], reverse=True)

    set_cache(cache_key, rupturas, expire_seconds=300)
    return rupturas

# --- COBERTURA DE ESTOQUE ---
@router.get("/stock-coverage")
def get_stock_coverage(db: Session = Depends(get_db)):
    cache_key = "reports:stock_coverage"
    cached = get_cache(cache_key)
    if cached:
        return cached

    # Cobertura = Saldo Total / Média de Vendas Diárias
    # Vamos calcular para cada SKU
    skus = db.query(models.SKU).all()
    coverage = []

    for sku in skus:
        total_stock = db.query(func.sum(models.Stock.quantity)).filter(models.Stock.sku_id == sku.id).scalar() or 0
        
        # Obter vendas nos últimos 30 dias para calcular média diária
        vendas_30d = db.query(func.sum(models.StockMovement.quantity))\
            .filter(
                models.StockMovement.sku_id == sku.id,
                models.StockMovement.type == "exit",
                models.StockMovement.reason == "venda",
                models.StockMovement.created_at >= (func.now() - func.cast('30 days', func.interval))
            ).scalar() or 0

        avg_daily_sales = vendas_30d / 30.0

        if avg_daily_sales > 0:
            days_left = total_stock / avg_daily_sales
            days_left = round(days_left, 1)
        else:
            days_left = 999.0 # Cobertura infinita (não vende)

        coverage.append({
            "sku_id": sku.id,
            "sku_code": sku.sku_code,
            "product_name": sku.product.name,
            "color": sku.color,
            "size": sku.size,
            "current_stock": int(total_stock),
            "avg_daily_sales": round(avg_daily_sales, 2),
            "days_coverage": days_left
        })

    coverage.sort(key=lambda x: x["days_coverage"])

    set_cache(cache_key, coverage, expire_seconds=300)
    return coverage
