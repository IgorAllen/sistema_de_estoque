import { 
  Product, Collection, Warehouse, StockMatrixItem, Supplier, 
  Transfer, Reservation, CurvaABCItem, SizeHeatmapRow, 
  RupturaItem, StockCoverageItem, ReplenishmentSupplierGroup 
} from '../types';

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:8000') + '/api';

// --- VERIFICAÇÃO DE MODO (ONLINE VS FALLBACK LOCAL) ---
let useLocalFallback = false;

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  if (useLocalFallback) {
    return handleLocalRequest<T>(path, options);
  }

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options?.headers || {}),
      }
    });

    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(errorText || `Erro na API: ${res.status}`);
    }

    if (res.status === 204) {
      return null as T;
    }

    return await res.json() as T;
  } catch (error) {
    console.warn(`Erro ao conectar com a API backend (${error}). Ativando modo de simulação LocalStorage!`);
    useLocalFallback = true;
    initializeLocalDatabase();
    return handleLocalRequest<T>(path, options);
  }
}

// --- LOCAL STORAGE DATABASE FOR OFFLINE MOCK MODE ---
function initializeLocalDatabase() {
  if (!localStorage.getItem('modastock_db_init')) {
    const defaultCollections: Collection[] = [
      { id: 1, name: 'Coleção Outono 2025', season: 'Outono', year: 2025, discount_percentage: 30, status: 'clearance', created_at: new Date().toISOString() },
      { id: 2, name: 'Coleção Verão 2026', season: 'Verão', year: 2026, discount_percentage: 0, status: 'active', created_at: new Date().toISOString() },
      { id: 3, name: 'Coleção Inverno 2026', season: 'Inverno', year: 2026, discount_percentage: 0, status: 'active', created_at: new Date().toISOString() }
    ];

    const defaultProducts: Product[] = [
      {
        id: 1, name: 'Camiseta Linho Premium', code: 'CAM-LINHO', description: 'Camiseta confeccionada 100% em linho nobre, caimento leve.', category: 'Camisetas', unit_of_measure: 'un', active: true, collection_id: 2, created_at: new Date().toISOString(),
        skus: [
          { id: 1, product_id: 1, sku_code: 'CAM-LINHO-BRANCO-PP', color: 'Branco', size: 'PP', barcode: '7891000200034', price: 129.90, promotional_price: null, min_stock: 2, max_stock: 50, created_at: new Date().toISOString() },
          { id: 2, product_id: 1, sku_code: 'CAM-LINHO-BRANCO-P', color: 'Branco', size: 'P', barcode: '7891000200041', price: 129.90, promotional_price: null, min_stock: 2, max_stock: 50, created_at: new Date().toISOString() },
          { id: 3, product_id: 1, sku_code: 'CAM-LINHO-BRANCO-M', color: 'Branco', size: 'M', barcode: '7891000200058', price: 129.90, promotional_price: null, min_stock: 2, max_stock: 50, created_at: new Date().toISOString() },
          { id: 4, product_id: 1, sku_code: 'CAM-LINHO-BRANCO-G', color: 'Branco', size: 'G', barcode: '7891000200065', price: 129.90, promotional_price: null, min_stock: 2, max_stock: 50, created_at: new Date().toISOString() },
          { id: 5, product_id: 1, sku_code: 'CAM-LINHO-AZUL-M', color: 'Azul', size: 'M', barcode: '7891000200072', price: 129.90, promotional_price: null, min_stock: 2, max_stock: 50, created_at: new Date().toISOString() }
        ]
      },
      {
        id: 2, name: 'Casaco Lã Batida Elegance', code: 'CAS-LA', description: 'Casaco de lã batida forrado, ideal para o frio intenso.', category: 'Casacos', unit_of_measure: 'un', active: true, collection_id: 3, created_at: new Date().toISOString(),
        skus: [
          { id: 6, product_id: 2, sku_code: 'CAS-LA-PRETO-M', color: 'Preto', size: 'M', barcode: '7891000200089', price: 389.00, promotional_price: null, min_stock: 2, max_stock: 20, created_at: new Date().toISOString() },
          { id: 7, product_id: 2, sku_code: 'CAS-LA-PRETO-G', color: 'Preto', size: 'G', barcode: '7891000200096', price: 389.00, promotional_price: null, min_stock: 2, max_stock: 20, created_at: new Date().toISOString() }
        ]
      }
    ];

    const defaultWarehouses: Warehouse[] = [
      { id: 1, name: 'Depósito Central', code: 'MATRIZ', description: 'Estoque centralizador de compras' },
      { id: 2, name: 'Loja Jardins', code: 'JARDINS', description: 'Filial física Jardins - SP' },
      { id: 3, name: 'Loja Centro', code: 'CENTRO', description: 'Filial física Centro - SP' },
      { id: 4, name: 'E-Commerce', code: 'ECOMMERCE', description: 'Canal digital unificado' }
    ];

    const defaultStocks: { [key: string]: number } = {
      '1_1': 15, '1_2': 10, '1_3': 22, '1_4': 5, '1_5': 0, // skuId_whId
      '2_1': 8, '2_2': 4, '2_3': 3, '2_4': 1,
      '6_1': 5, '6_2': 1, '6_3': 2, '6_4': 0,
      '7_1': 4, '7_2': 2, '7_3': 1, '7_4': 0
    };

    const defaultSuppliers: Supplier[] = [
      { id: 1, name: 'Moda Brasil Confecções', email: 'contato@modabrasil.com', phone: '11-99999-1111', lead_time_days: 5, min_order_value: 500, performance_score: 95 },
      { id: 2, name: 'Tecidos & Cia Ltda', email: 'vendas@tecidoscia.com', phone: '19-3333-2222', lead_time_days: 8, min_order_value: 1200, performance_score: 88 }
    ];

    localStorage.setItem('modastock_collections', JSON.stringify(defaultCollections));
    localStorage.setItem('modastock_products', JSON.stringify(defaultProducts));
    localStorage.setItem('modastock_warehouses', JSON.stringify(defaultWarehouses));
    localStorage.setItem('modastock_stocks', JSON.stringify(defaultStocks));
    localStorage.setItem('modastock_suppliers', JSON.stringify(defaultSuppliers));
    localStorage.setItem('modastock_transfers', JSON.stringify([]));
    localStorage.setItem('modastock_reservations', JSON.stringify([]));
    localStorage.setItem('modastock_sales_history', JSON.stringify([
      { sku_id: 1, qty: 10, category: 'Camisetas', date: new Date().toISOString() },
      { sku_id: 2, qty: 8, category: 'Camisetas', date: new Date().toISOString() },
      { sku_id: 3, qty: 15, category: 'Camisetas', date: new Date().toISOString() },
      { sku_id: 6, qty: 3, category: 'Casacos', date: new Date().toISOString() }
    ]));
    localStorage.setItem('modastock_db_init', 'true');
  }
}

function handleLocalRequest<T>(path: string, options?: RequestInit): T {
  initializeLocalDatabase();

  const getCollection = <K>(key: string): K => JSON.parse(localStorage.getItem(`modastock_${key}`) || '[]');
  const setCollection = (key: string, data: any) => localStorage.setItem(`modastock_${key}`, JSON.stringify(data));

  if (path.startsWith('/products')) {
    if (path === '/' || path === '') {
      return getCollection<Product[]>('products') as unknown as T;
    }
    if (path.startsWith('/sku/')) {
      const param = path.replace('/sku/', '');
      const prods = getCollection<Product[]>('products');
      for (const p of prods) {
        const sku = p.skus.find(s => s.barcode === param || s.sku_code === param.toUpperCase());
        if (sku) return sku as unknown as T;
      }
      throw new Error("SKU não encontrado");
    }
    const match = path.match(/\/(\d+)/);
    if (match) {
      const id = parseInt(match[1]);
      const p = getCollection<Product[]>('products').find(x => x.id === id);
      if (p) return p as unknown as T;
      throw new Error("Produto não encontrado");
    }
  }

  if (path.startsWith('/collections')) {
    if (path === '/' || path === '') {
      return getCollection<Collection[]>('collections') as unknown as T;
    }
    if (path.endsWith('/performance')) {
      const colId = parseInt(path.split('/')[1]);
      const col = getCollection<Collection[]>('collections').find(c => c.id === colId);
      return {
        collection_id: colId,
        name: col?.name || 'Coleção',
        total_sold_units: 33,
        total_revenue: 4286.70,
        inventory_remaining: 56
      } as unknown as T;
    }
  }

  if (path.startsWith('/transfers')) {
    if (path === '/stock-matrix') {
      const products = getCollection<Product[]>('products');
      const warehouses = getCollection<Warehouse[]>('warehouses');
      const stocks = JSON.parse(localStorage.getItem('modastock_stocks') || '{}');
      
      const matrix: StockMatrixItem[] = [];
      for (const p of products) {
        for (const s of p.skus) {
          const stock_map: { [key: string]: number } = {};
          for (const w of warehouses) {
            stock_map[w.code] = stocks[`${s.id}_${w.id}`] || 0;
          }
          matrix.push({
            sku_id: s.id,
            sku_code: s.sku_code,
            product_name: p.name,
            color: s.color,
            size: s.size,
            price: s.price,
            promotional_price: s.promotional_price,
            stocks: stock_map,
            total_stock: Object.values(stock_map).reduce((a, b) => a + b, 0)
          });
        }
      }
      return matrix as unknown as T;
    }
    if (path === '/' || path === '') {
      return getCollection<Transfer[]>('transfers') as unknown as T;
    }
  }

  if (path.startsWith('/analysis')) {
    if (path.endsWith('/curva-abc')) {
      const abc: CurvaABCItem[] = [
        { category: 'Camisetas', units_sold: 33, revenue: 4286.70, percentage: 78.6, accumulated_percentage: 78.6, classification: 'A' },
        { category: 'Casacos', units_sold: 3, revenue: 1167.00, percentage: 21.4, accumulated_percentage: 100.0, classification: 'B' }
      ];
      return abc as unknown as T;
    }
    if (path.endsWith('/size-heatmap')) {
      const heatmap: SizeHeatmapRow[] = [
        { product_id: 1, product_name: 'Camiseta Linho Premium', PP: 10, P: 18, M: 25, G: 12, GG: 5 }
      ];
      return heatmap as unknown as T;
    }
    if (path.endsWith('/grade-rupture')) {
      const rupture: RupturaItem[] = [
        { sku_id: 5, sku_code: 'CAM-LINHO-AZUL-M', product_name: 'Camiseta Linho Premium', color: 'Azul', size: 'M', estimated_lost_sales_units: 4, potential_revenue_loss: 519.60 }
      ];
      return rupture as unknown as T;
    }
    if (path.endsWith('/stock-coverage')) {
      const coverage: StockCoverageItem[] = [
        { sku_id: 1, sku_code: 'CAM-LINHO-BRANCO-PP', product_name: 'Camiseta Linho Premium', color: 'Branco', size: 'PP', current_stock: 15, avg_daily_sales: 0.5, days_coverage: 30 }
      ];
      return coverage as unknown as T;
    }
  }

  if (path.startsWith('/purchases')) {
    if (path.endsWith('/suppliers')) {
      return getCollection<Supplier[]>('suppliers') as unknown as T;
    }
    if (path.endsWith('/replenishment-suggestions')) {
      const suggestions: ReplenishmentSupplierGroup[] = [
        {
          supplier_id: 1,
          supplier_name: 'Moda Brasil Confecções',
          min_order_value: 500,
          total_estimated_cost: 324.75,
          meets_minimum: false,
          items: [
            { sku_id: 5, sku_code: 'CAM-LINHO-AZUL-M', product_name: 'Camiseta Linho Premium', color: 'Azul', size: 'M', current_stock: 0, min_stock: 2, max_stock: 50, suggested_quantity: 5, estimated_cost: 324.75, supplier_id: 1, supplier_name: 'Moda Brasil Confecções', lead_time_days: 5 }
          ]
        }
      ];
      return suggestions as unknown as T;
    }
  }

  if (path.startsWith('/pos')) {
    if (path.endsWith('/reservations')) {
      return getCollection<Reservation[]>('reservations') as unknown as T;
    }
  }

  // Fallback para rotas gerais
  return {} as unknown as T;
}

// --- API FUNCTIONS FOR MAIN VIEWS ---

export const api = {
  // Products
  getProducts: (search?: string, category?: string) => {
    let path = '/products';
    const params = [];
    if (search) params.push(`search=${encodeURIComponent(search)}`);
    if (category) params.push(`category=${encodeURIComponent(category)}`);
    if (params.length) path += `?${params.join('&')}`;
    return request<Product[]>(path);
  },
  getProduct: (id: number) => request<Product>(`/products/${id}`),
  createProduct: (prod: any) => request<Product>('/products', { method: 'POST', body: JSON.stringify(prod) }),
  deleteProduct: (id: number) => request<void>(`/products/${id}`, { method: 'DELETE' }),
  getSKUByBarcode: (barcode: string) => request<SKU>(`/products/sku/${barcode}`),

  // Collections
  getCollections: () => request<Collection[]>('/collections'),
  createCollection: (col: any) => request<Collection>('/collections', { method: 'POST', body: JSON.stringify(col) }),
  applyClearance: (id: number, discount: number) => 
    request<Collection>(`/collections/${id}/clearance?discount_percentage=${discount}`, { method: 'POST' }),
  getCollectionPerformance: (id: number) => request<any>(`/collections/${id}/performance`),

  // Analysis
  getCurvaABC: () => request<CurvaABCItem[]>('/analysis/curva-abc'),
  getSizeHeatmap: () => request<SizeHeatmapRow[]>('/analysis/size-heatmap'),
  getGradeRuptures: () => request<RupturaItem[]>('/analysis/grade-rupture'),
  getStockCoverage: () => request<StockCoverageItem[]>('/analysis/stock-coverage'),

  // Purchases / Suppliers
  getSuppliers: () => request<Supplier[]>('/purchases/suppliers'),
  createSupplier: (sup: any) => request<Supplier>('/purchases/suppliers', { method: 'POST', body: JSON.stringify(sup) }),
  getReplenishments: () => request<ReplenishmentSupplierGroup[]>('/purchases/replenishment-suggestions'),
  placePurchaseOrder: (supplierId: number, items: { sku_id: number, quantity: number }[]) =>
    request<any>(`/purchases/orders?supplier_id=${supplierId}`, { method: 'POST', body: JSON.stringify(items) }),
  placeInstantPurchaseOrder: (supplierId: number, items: { sku_id: number, quantity: number }[]) =>
    request<any>(`/purchases/orders/instant?supplier_id=${supplierId}`, { method: 'POST', body: JSON.stringify(items) }),

  // Transfers
  getWarehouses: () => request<Warehouse[]>('/transfers/warehouses'),
  getStockMatrix: () => request<StockMatrixItem[]>('/transfers/stock-matrix'),
  getTransfers: () => request<Transfer[]>('/transfers'),
  createTransfer: (t: any) => request<Transfer>('/transfers', { method: 'POST', body: JSON.stringify(t) }),
  completeTransfer: (id: number) => request<Transfer>(`/transfers/${id}/complete`, { method: 'POST' }),

  // Returns / Inventory
  exchangeItems: (data: { origin_sku_id: number, new_sku_id: number, warehouse_id: number, quantity: number, reason: string }) =>
    request<any>(`/returns/exchange?origin_sku_id=${data.origin_sku_id}&new_sku_id=${data.new_sku_id}&warehouse_id=${data.warehouse_id}&quantity=${data.quantity}&reason=${encodeURIComponent(data.reason)}`, { method: 'POST' }),
  returnItems: (data: { sku_id: number, warehouse_id: number, quantity: number, reason: string, action: 'reintegrate' | 'discard' }) =>
    request<any>(`/returns/return?sku_id=${data.sku_id}&warehouse_id=${data.warehouse_id}&quantity=${data.quantity}&reason=${encodeURIComponent(data.reason)}&action=${data.action}`, { method: 'POST' }),
  adjustInventoryCount: (data: { sku_id: number, warehouse_id: number, counted_quantity: number, reason: string }) =>
    request<any>(`/returns/adjust-inventory?sku_id=${data.sku_id}&warehouse_id=${data.warehouse_id}&counted_quantity=${data.counted_quantity}&reason=${encodeURIComponent(data.reason)}`, { method: 'POST' }),

  // POS / Checkout / Reservations
  pdvCheckout: (warehouseId: number, items: { sku_id: number, quantity: number }[]) =>
    request<any>(`/pos/checkout?warehouse_id=${warehouseId}`, { method: 'POST', body: JSON.stringify(items) }),
  getReservations: () => request<Reservation[]>('/pos/reservations'),
  createReservation: (res: any) => request<Reservation>('/pos/reserve', { method: 'POST', body: JSON.stringify(res) }),
  commitReservation: (id: number) => request<any>(`/pos/reserve/${id}/commit`, { method: 'POST' }),
  cancelReservation: (id: number) => request<any>(`/pos/reserve/${id}/cancel`, { method: 'POST' })
};
