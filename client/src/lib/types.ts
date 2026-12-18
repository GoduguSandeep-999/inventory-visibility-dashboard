/**
 * lib/types.ts
 * TypeScript shapes of the API responses, mirroring the server (see docs/API.md).
 * The client and server are separate packages, so these are kept in sync by hand.
 * Dates arrive as ISO strings in JSON, so they are typed as `string` here.
 */

export type Role = 'Planner' | 'Manager' | 'OpsHead';
export type LocationType = 'Warehouse' | 'Store';
export type StockStatus = 'Healthy' | 'Low' | 'OutOfStock' | 'Overstock';
export type MovementType = 'Inbound' | 'Outbound' | 'Transfer' | 'Adjustment';
export type AlertType = 'LowStock' | 'OutOfStock' | 'Overstock';
export type AlertSeverity = 'High' | 'Medium' | 'Low';
export type AlertStatus = 'Open' | 'Acknowledged' | 'Resolved';
export type SortOrder = 'asc' | 'desc';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  locationId: number | null;
}

export interface LoginResponse {
  token: string;
  user: User;
}

export interface Location {
  id: number;
  name: string;
  type: LocationType;
  city: string;
  region: string;
}

export interface InventoryRow {
  id: number;
  productId: number;
  sku: string;
  productName: string;
  category: string;
  supplier: string;
  locationId: number;
  locationName: string;
  locationType: LocationType;
  quantityOnHand: number;
  quantityReserved: number;
  available: number;
  reorderPoint: number;
  maxStock: number;
  unitCost: number;
  unitPrice: number;
  stockValue: number;
  status: StockStatus;
  avgDailyOutbound: number;
  daysOfCover: number | null;
  suggestedReorderQty: number;
  lastUpdated: string;
}

export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface KpiValue {
  value: number;
  previous: number;
  change: number;
  changePercent: number | null;
}

export interface DashboardKpis {
  asOf: string;
  periodDays: number;
  kpis: {
    totalSkus: KpiValue;
    totalStockValue: KpiValue;
    lowStockItems: KpiValue;
    outOfStockItems: KpiValue;
    overstockItems: KpiValue;
    inventoryTurnover: KpiValue;
    /** Phase 2: out-of-stock positions as a % of all positions. */
    stockoutRate: KpiValue;
  };
  topAtRisk: InventoryRow[];
}

export interface DailyStockPoint {
  date: string;
  value: number;
  units: number;
}

export type CategoryHealth = { category: string } & Record<StockStatus, number>;

export interface LocationStock {
  locationId: number;
  locationName: string;
  locationType: LocationType;
  units: number;
  value: number;
}

/** The period a chart covers: the last N days, or a custom from/to range (Phase 2). */
export interface ChartRange {
  from: string;
  to: string;
  days?: number;
  custom: boolean;
}

export interface DashboardTrends {
  range: ChartRange;
  stockValueTrend: DailyStockPoint[];
  healthByCategory: CategoryHealth[];
  stockByLocation: LocationStock[];
}

export interface ProductDetail {
  product: {
    id: number;
    sku: string;
    name: string;
    category: string;
    supplier: string;
    unitCost: number;
    unitPrice: number;
  };
  totals: {
    quantityOnHand: number;
    quantityReserved: number;
    available: number;
    stockValue: number;
    avgDailyOutbound: number;
    daysOfCover: number | null;
    suggestedReorderQty: number;
  };
  locations: InventoryRow[];
}

export interface DailyMovementPoint {
  date: string;
  inbound: number;
  outbound: number;
  transferIn: number;
  transferOut: number;
  adjustment: number;
  stockLevel: number;
}

export interface RecentMovement {
  id: number;
  type: MovementType;
  quantity: number;
  timestamp: string;
  reference: string;
  locationId: number;
  locationName: string;
}

export interface ProductMovements {
  days: number;
  range: ChartRange;
  daily: DailyMovementPoint[];
  recent: RecentMovement[];
}

export interface AlertView {
  id: number;
  type: AlertType;
  severity: AlertSeverity;
  status: AlertStatus;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  inventoryItemId: number;
  productId: number;
  sku: string;
  productName: string;
  category: string;
  locationId: number;
  locationName: string;
  quantityOnHand: number;
  available: number;
  reorderPoint: number;
  maxStock: number;
}

export interface AlertSummary {
  open: number;
  acknowledged: number;
  resolved: number;
  high: number;
  medium: number;
  low: number;
}

export interface AlertList {
  summary: AlertSummary;
  alerts: AlertView[];
}

/** The standard error body every failed API call returns. */
export interface ApiErrorBody {
  error: { code: string; message: string };
}

// â”€â”€â”€ AI Insights â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

/** One inventory row the AI was allowed to use. */
export interface GroundingItem {
  productId: number;
  sku: string;
  productName: string;
  category: string;
  locationName: string;
  status: StockStatus;
  onHand: number;
  available: number;
  reorderPoint: number;
  maxStock: number;
  avgDailySales: number;
  daysOfCover: number | null;
  suggestedReorderQty: number;
  stockValue: number;
  unitPrice?: number;
  excessUnits?: number;
  excessValue?: number;
  alertSeverity?: 'High' | 'Medium' | 'Low';
  alertStatus?: 'Open' | 'Acknowledged' | 'Resolved';
}

export interface InsightMetric {
  label: string;
  value: string;
}

export interface AIInsightResponse {
  answer: string;
  provider: 'mock' | 'llm';
  model: string | null;
  usedFallback: boolean;
  notice: string | null;
  basedOn: {
    description: string;
    scope: string;
    itemCount: number;
    totalMatching: number;
    metrics: InsightMetric[];
    items: GroundingItem[];
  };
  generatedAt: string;
  disclaimer: string;
  /** How the question was read, e.g. "Low stock · Grocery · Pune Koregaon Park Store" (ask only). */
  understoodAs?: string | null;
  /** True when the question continued the previous one ("what about Pune?"). */
  followUp?: boolean;
  /** Suggested next questions, always answerable from the data. */
  suggestions?: string[];
}

export interface AIStatus {
  provider: 'mock' | 'llm';
  model: string | null;
  warning: string | null;
}
