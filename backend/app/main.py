import datetime
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .database import engine, Base, SessionLocal
from .routers import products, collections, analysis, purchases, transfers, returns, pos
from . import models, crud

# Criar tabelas no banco de dados
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="ModaStock API",
    description="Sistema de gestão de estoque inteligente de moda e varejo com grade (SKU)",
    version="1.0.0"
)

# Configurar CORS para o Frontend React
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Em dev liberamos todos, no compose mapeamos específico
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Registrar Roteadores
app.include_router(products.router, prefix="/api")
app.include_router(collections.router, prefix="/api")
app.include_router(analysis.router, prefix="/api")
app.include_router(purchases.router, prefix="/api")
app.include_router(transfers.router, prefix="/api")
app.include_router(returns.router, prefix="/api")
app.include_router(pos.router, prefix="/api")

@app.get("/")
def read_root():
    return {
        "status": "online",
        "message": "API do ModaStock está ativa e rodando!",
        "version": "1.0.0",
        "time": datetime.datetime.utcnow().isoformat()
    }

# --- DATABASE SEEDING (CARGA INICIAL DE TESTES) ---
@app.on_event("startup")
def seed_database():
    db = SessionLocal()
    try:
        # 1. Seeding Warehouses (Locais de Armazenamento)
        if db.query(models.Warehouse).count() == 0:
            warehouses = [
                models.Warehouse(name="Depósito Central", code="MATRIZ", description="Estoque centralizador de compras"),
                models.Warehouse(name="Loja Jardins", code="JARDINS", description="Filial física Jardins - SP"),
                models.Warehouse(name="Loja Centro", code="CENTRO", description="Filial física Centro - SP"),
                models.Warehouse(name="E-Commerce", code="ECOMMERCE", description="Canal digital unificado")
            ]
            db.add_all(warehouses)
            db.commit()
            print("Seed: Warehouses carregados com sucesso!")

        # 2. Seeding Suppliers (Fornecedores de Moda)
        if db.query(models.Supplier).count() == 0:
            suppliers = [
                models.Supplier(name="Moda Brasil Confecções", email="contato@modabrasil.com", phone="11-99999-1111", lead_time_days=5, min_order_value=500.0, performance_score=95.0),
                models.Supplier(name="Tecidos & Cia Ltda", email="vendas@tecidoscia.com", phone="19-3333-2222", lead_time_days=8, min_order_value=1200.0, performance_score=88.5),
                models.Supplier(name="Malharia Tricot Sudoeste", email="comercial@tricotsudoeste.com", phone="35-4444-5555", lead_time_days=12, min_order_value=800.0, performance_score=92.0)
            ]
            db.add_all(suppliers)
            db.commit()
            print("Seed: Suppliers carregados com sucesso!")

        # 3. Seeding Collections (Coleções e Temporadas)
        if db.query(models.Collection).count() == 0:
            collections = [
                models.Collection(name="Coleção Outono 2025", season="Outono", year=2025, discount_percentage=30.0, status="clearance"),
                models.Collection(name="Coleção Verão 2026", season="Verão", year=2026, discount_percentage=0.0, status="active"),
                models.Collection(name="Coleção Inverno 2026", season="Inverno", year=2026, discount_percentage=0.0, status="active")
            ]
            db.add_all(collections)
            db.commit()
            print("Seed: Collections carregadas com sucesso!")

        # 4. Seeding Products & SKUs
        if db.query(models.Product).count() == 0:
            col_outono = db.query(models.Collection).filter(models.Collection.name == "Coleção Outono 2025").first()
            col_verao = db.query(models.Collection).filter(models.Collection.name == "Coleção Verão 2026").first()
            col_inverno = db.query(models.Collection).filter(models.Collection.name == "Coleção Inverno 2026").first()

            products_data = [
                {
                    "name": "Camiseta Linho Premium",
                    "code": "CAM-LINHO",
                    "description": "Camiseta confeccionada 100% em linho nobre, caimento leve.",
                    "category": "Camisetas",
                    "unit_of_measure": "un",
                    "collection_id": col_verao.id if col_verao else None,
                    "skus": [
                        {"color": "Branco", "size": "PP", "price": 129.90, "stock": 10},
                        {"color": "Branco", "size": "P", "price": 129.90, "stock": 18},
                        {"color": "Branco", "size": "M", "price": 129.90, "stock": 25},
                        {"color": "Branco", "size": "G", "price": 129.90, "stock": 12},
                        {"color": "Branco", "size": "GG", "price": 129.90, "stock": 5},
                        {"color": "Azul Marinho", "size": "P", "price": 129.90, "stock": 15},
                        {"color": "Azul Marinho", "size": "M", "price": 129.90, "stock": 22},
                        {"color": "Azul Marinho", "size": "G", "price": 129.90, "stock": 0} # Zerado proposital para simular ruptura!
                    ]
                },
                {
                    "name": "Casaco Lã Batida Elegance",
                    "code": "CAS-LA",
                    "description": "Casaco de lã batida forrado, ideal para o frio intenso.",
                    "category": "Casacos",
                    "unit_of_measure": "un",
                    "collection_id": col_inverno.id if col_inverno else None,
                    "skus": [
                        {"color": "Preto", "size": "P", "price": 389.00, "stock": 8},
                        {"color": "Preto", "size": "M", "price": 389.00, "stock": 15},
                        {"color": "Preto", "size": "G", "price": 389.00, "stock": 10},
                        {"color": "Preto", "size": "GG", "price": 389.00, "stock": 6},
                        {"color": "Caramelo", "size": "P", "price": 389.00, "stock": 5},
                        {"color": "Caramelo", "size": "M", "price": 389.00, "stock": 12},
                        {"color": "Caramelo", "size": "G", "price": 389.00, "stock": 7}
                    ]
                },
                {
                    "name": "Vestido Midi Jeans Botões",
                    "code": "VES-JEANS",
                    "description": "Vestido jeans estilo midi com botões frontais decorativos.",
                    "category": "Vestidos",
                    "unit_of_measure": "un",
                    "collection_id": col_outono.id if col_outono else None,
                    "skus": [
                        {"color": "Jeans Clássico", "size": "PP", "price": 199.90, "stock": 4},
                        {"color": "Jeans Clássico", "size": "P", "price": 199.90, "stock": 9},
                        {"color": "Jeans Clássico", "size": "M", "price": 199.90, "stock": 14},
                        {"color": "Jeans Clássico", "size": "G", "price": 199.90, "stock": 8}
                    ]
                },
                {
                    "name": "Calça Alfaiataria Crepe Nobile",
                    "code": "CAL-ALFAIATARIA",
                    "description": "Calça com corte reto em alfaiataria premium de crepe encorpado.",
                    "category": "Calças",
                    "unit_of_measure": "un",
                    "collection_id": col_verao.id if col_verao else None,
                    "skus": [
                        {"color": "Preto", "size": "P", "price": 179.90, "stock": 12},
                        {"color": "Preto", "size": "M", "price": 179.90, "stock": 20},
                        {"color": "Preto", "size": "G", "price": 179.90, "stock": 15},
                        {"color": "Verde Oliva", "size": "P", "price": 179.90, "stock": 8},
                        {"color": "Verde Oliva", "size": "M", "price": 179.90, "stock": 14},
                        {"color": "Verde Oliva", "size": "G", "price": 179.90, "stock": 10}
                    ]
                }
            ]

            # Inserir produtos e SKUs usando a lógica CRUD para também inicializar os estoques em 0
            for prod_in in products_data:
                skus_to_create = []
                for s in prod_in["skus"]:
                    skus_to_create.append(schemas.SKUCreate(
                        color=s["color"],
                        size=s["size"],
                        price=s["price"]
                    ))

                prod_create = schemas.ProductCreate(
                    name=prod_in["name"],
                    code=prod_in["code"],
                    description=prod_in["description"],
                    category=prod_in["category"],
                    unit_of_measure=prod_in["unit_of_measure"],
                    collection_id=prod_in["collection_id"],
                    skus=skus_to_create
                )
                
                db_prod = crud.create_product(db, prod_create)

                # Abastecer o Depósito Central (MATRIZ) com o saldo de teste
                # E também pulverizar parte nas filiais para simular distribuição!
                wh_matriz = db.query(models.Warehouse).filter(models.Warehouse.code == "MATRIZ").first()
                wh_jardins = db.query(models.Warehouse).filter(models.Warehouse.code == "JARDINS").first()
                wh_centro = db.query(models.Warehouse).filter(models.Warehouse.code == "CENTRO").first()

                for s_data in prod_in["skus"]:
                    db_sku = db.query(models.SKU).filter(
                        models.SKU.product_id == db_prod.id,
                        models.SKU.color == s_data["color"],
                        models.SKU.size == s_data["size"]
                    ).first()

                    if db_sku and s_data["stock"] > 0:
                        total_qty = s_data["stock"]
                        # 60% na Matriz, 25% no Jardins, 15% no Centro
                        matriz_qty = int(total_qty * 0.60)
                        jardins_qty = int(total_qty * 0.25)
                        centro_qty = total_qty - (matriz_qty + jardins_qty)

                        if matriz_qty > 0 and wh_matriz:
                            crud.add_stock_movement(db, db_sku.id, wh_matriz.id, "entry", matriz_qty, "Carga Inicial (Matriz)")
                        if jardins_qty > 0 and wh_jardins:
                            crud.add_stock_movement(db, db_sku.id, wh_jardins.id, "entry", jardins_qty, "Carga Inicial (Filial)")
                        if centro_qty > 0 and wh_centro:
                            crud.add_stock_movement(db, db_sku.id, wh_centro.id, "entry", centro_qty, "Carga Inicial (Filial)")

            # Aplicar a liquidação da Coleção Outono 2025 para testar lógica
            col_outono = db.query(models.Collection).filter(models.Collection.name == "Coleção Outono 2025").first()
            if col_outono:
                products_outono = db.query(models.Product).filter(models.Product.collection_id == col_outono.id).all()
                for p in products_outono:
                    for sku in p.skus:
                        sku.promotional_price = round(sku.price * 0.70, 2) # 30% desc
                db.commit()

            print("Seed: Produtos, SKUs e saldos iniciais configurados!")

        # 5. Seeding Movimentações Passadas (Vendas)
        # Importante para que a Curva ABC e os mapas de calor já comecem populados!
        # Simulamos cerca de 80 vendas variadas nos últimos 20 dias
        if db.query(models.StockMovement).filter(models.StockMovement.reason == "venda").count() == 0:
            all_skus = db.query(models.SKU).all()
            wh_jardins = db.query(models.Warehouse).filter(models.Warehouse.code == "JARDINS").first()
            wh_centro = db.query(models.Warehouse).filter(models.Warehouse.code == "CENTRO").first()
            wh_ecommerce = db.query(models.Warehouse).filter(models.Warehouse.code == "ECOMMERCE").first()
            
            whs = [wh_jardins, wh_centro, wh_ecommerce]
            whs = [w for w in whs if w is not None]

            if all_skus and whs:
                # Vamos distribuir vendas fictícias para simular demanda pesada em algumas categorias
                import random
                # Camisetas vendem mais, depois vestidos, depois calças e casacos (por conta de preço)
                sales_intensity = {
                    "Camisetas": 35,
                    "Vestidos": 20,
                    "Calças": 15,
                    "Casacos": 8
                }

                for sku in all_skus:
                    category = sku.product.category
                    qty_sales = sales_intensity.get(category, 5)
                    
                    # Vamos criar algumas vendas para cada SKU
                    for _ in range(random.randint(2, max(3, qty_sales // 2))):
                        sale_qty = random.choice([1, 1, 1, 2, 3]) # Maioria compra 1 unidade
                        wh_target = random.choice(whs)
                        
                        # Simula data em até 20 dias atrás
                        days_ago = random.randint(1, 20)
                        sale_date = datetime.datetime.utcnow() - datetime.timedelta(days=days_ago)

                        # Adicionar saldo temporário para poder vender (evitar erros de saldo)
                        stock = crud.get_stock_by_sku_and_wh(db, sku.id, wh_target.id)
                        if not stock:
                            stock = models.Stock(sku_id=sku.id, warehouse_id=wh_target.id, quantity=0)
                            db.add(stock)
                        stock.quantity += sale_qty
                        db.commit()

                        # Gravar venda
                        movement = models.StockMovement(
                            sku_id=sku.id,
                            warehouse_id=wh_target.id,
                            type="exit",
                            quantity=sale_qty,
                            reason="venda",
                            created_at=sale_date
                        )
                        db.add(movement)
                        
                        # Dar baixa
                        stock.quantity = max(0, stock.quantity - sale_qty)
                        db.commit()

                print("Seed: Histórico de faturamento/vendas simulado com sucesso!")

    except Exception as e:
        print(f"Erro no Seeding do Banco: {e}")
        db.rollback()
    finally:
        db.close()
