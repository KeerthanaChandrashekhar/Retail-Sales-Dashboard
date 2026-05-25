export interface OrderItem {
  order_id: string;
  order_date: string;
  customer_id: string;
  customer_name: string;
  segment: 'Consumer' | 'Corporate' | 'Home Office';
  product_id: string;
  product_name: string;
  category: string;
  sub_category: string;
  sales: number;
  profit: number;
  quantity: number;
  discount: number;
  region: string;
  state: string;
  [key: string]: any;
}

export interface SQLTask {
  id: string;
  title: string;
  description: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  schemaRef: string;
  defaultSQL: string;
  expectedExplanation: string;
}

export interface SQLResult {
  columns: string[];
  rows: Record<string, any>[];
  explanation?: string;
  daxAlternative?: string;
  excelFormula?: string;
  interviewTip?: string;
  error?: string;
}

export interface QAItem {
  id: string;
  question: string;
  concept: string;
  bestPractice: string;
}

export interface KPIValues {
  totalSales: number;
  totalProfit: number;
  totalOrders: number;
  avgOrderValue: number;
  profitMargin: number;
  growthYoY: number;
}
