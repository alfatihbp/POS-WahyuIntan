import { Product } from './product.model';
import { Transaction } from './transaction.model';

export type DashboardRange = 'today' | '7days' | '30days';

export interface DashboardKpi {
  total_revenue: number;
  estimated_profit: number;
  total_transactions: number;
  average_order_value: number;
}

export interface SalesChartPoint {
  date: string;
  revenue: number;
  transactions_count: number;
}

export interface TopProductMetric {
  product_id: number;
  product_name: string;
  sku: string | null;
  stock: number | null;
  total_quantity: number;
  total_revenue: number;
}

export interface DashboardResponseData {
  range: string;
  period: {
    start_date: string;
    end_date: string;
    group_by: 'hour' | 'day';
  };
  kpi: DashboardKpi;
  sales_chart: SalesChartPoint[];
  top_products: TopProductMetric[];
  low_stock_alerts: Product[];
  recent_transactions: Transaction[];
}
