export interface Collection {
  id: number;
  name: string;
  season: string;
  year: number;
  discount_percentage: number;
  status: 'active' | 'clearance' | 'archived';
  created_at: string;
}

export interface SKU {
  id: number;
  product_id: number;
  sku_code: string;
  color: string;
  size: string;
  barcode: string;
  price: number;
  promotional_price: number | null;
  min_stock: number;
  max_stock: number;
  created_at: string;
}

export interface Product {
  id: number;
  name: string;
  code: string;
  description: string | null;
  category: string;
  unit_of_measure: string;
  active: boolean;
  collection_id: number | null;
  created_at: string;
  skus: SKU[];
  collection?: Collection | null;
}

export interface Warehouse {
  id: number;
  name: string;
  code: string;
  description: string | null;
}

export interface Stock {
  id: number;
  sku_id: number;
  warehouse_id: number;
  quantity: number;
}

export interface StockMatrixItem {
  sku_id: number;
  sku_code: string;
  product_name: string;
  color: string;
  size: string;
  price: number;
  promotional_price: number | null;
  stocks: { [warehouseCode: string]: number };
  total_stock: number;
}

export interface Supplier {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  lead_time_days: number;
  min_order_value: number;
  performance_score: number;
}

export interface Transfer {
  id: number;
  origin_warehouse_id: number;
  dest_warehouse_id: number;
  sku_id: number;
  quantity: number;
  status: 'pending' | 'in_transit' | 'completed';
  requested_date: string;
  received_date: string | null;
}

export interface Reservation {
  id: number;
  sku_id: number;
  warehouse_id: number;
  customer_name: string;
  quantity: number;
  type: string;
  status: 'active' | 'completed' | 'cancelled' | 'expired';
  created_at: string;
  expires_at: string;
}

export interface CurvaABCItem {
  category: string;
  units_sold: number;
  revenue: number;
  percentage: number;
  accumulated_percentage: number;
  classification: 'A' | 'B' | 'C';
}

export interface SizeHeatmapRow {
  product_id: number;
  product_name: string;
  PP: number;
  P: number;
  M: number;
  G: number;
  GG: number;
}

export interface RupturaItem {
  sku_id: number;
  sku_code: string;
  product_name: string;
  color: string;
  size: string;
  estimated_lost_sales_units: number;
  potential_revenue_loss: number;
}

export interface StockCoverageItem {
  sku_id: number;
  sku_code: string;
  product_name: string;
  color: string;
  size: string;
  current_stock: number;
  avg_daily_sales: number;
  days_coverage: number;
}

export interface ReplenishmentSupplierGroup {
  supplier_id: number;
  supplier_name: string;
  min_order_value: number;
  total_estimated_cost: number;
  meets_minimum: boolean;
  items: {
    sku_id: number;
    sku_code: string;
    product_name: string;
    color: string;
    size: string;
    current_stock: number;
    min_stock: number;
    max_stock: number;
    suggested_quantity: number;
    estimated_cost: number;
    supplier_id: number;
    supplier_name: string;
    lead_time_days: number;
  }[];
}
