export type ExpenseCategory =
  | 'land_preparation'
  | 'seeds_planting'
  | 'fertilizers_soil'
  | 'irrigation_water'
  | 'crop_protection'
  | 'labour'
  | 'machinery_equipment'
  | 'other';

export const EXPENSE_CATEGORIES: { key: ExpenseCategory; label: string; icon: string; color: string }[] = [
  { key: 'land_preparation', label: 'Land Preparation', icon: 'Tractor', color: 'text-amber-700 bg-amber-50 border-amber-200' },
  { key: 'seeds_planting', label: 'Seeds & Planting', icon: 'Sprout', color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
  { key: 'fertilizers_soil', label: 'Fertilizers & Soil', icon: 'Leaf', color: 'text-green-700 bg-green-50 border-green-200' },
  { key: 'irrigation_water', label: 'Irrigation & Water', icon: 'Droplets', color: 'text-blue-700 bg-blue-50 border-blue-200' },
  { key: 'crop_protection', label: 'Crop Protection', icon: 'Shield', color: 'text-purple-700 bg-purple-50 border-purple-200' },
  { key: 'labour', label: 'Labour', icon: 'Users', color: 'text-orange-700 bg-orange-50 border-orange-200' },
  { key: 'machinery_equipment', label: 'Machinery & Equipment', icon: 'Wrench', color: 'text-slate-700 bg-slate-50 border-slate-200' },
  { key: 'other', label: 'Other Expenses', icon: 'Coins', color: 'text-gray-700 bg-gray-50 border-gray-200' },
];

export interface BudgetItem {
  id: string;
  budget_id: string;
  category: ExpenseCategory;
  item_name: string;
  description?: string | null;
  quantity: number;
  unit: string;
  unit_price: number;
  estimated_cost: number;
  is_custom: boolean;
  calculation_method: string;
  data_source: string;
  confidence_status: 'verified' | 'estimated' | 'user_defined';
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface BudgetItemCreate {
  category: ExpenseCategory;
  item_name: string;
  description?: string;
  quantity: number;
  unit?: string;
  unit_price: number;
  notes?: string;
}

export interface BudgetItemUpdate {
  category?: ExpenseCategory;
  item_name?: string;
  description?: string;
  quantity?: number;
  unit?: string;
  unit_price?: number;
  notes?: string;
}

export interface FarmBudget {
  id: string;
  user_id: string;
  farm_id: string;
  field_id?: string | null;
  crop_id?: string | null;
  crop_name: string;
  variety?: string | null;
  season: string;
  cultivation_area_ha: number;
  sowing_date?: string | null;
  harvest_date?: string | null;
  currency: string;
  status: 'draft' | 'approved' | 'archived';
  approved_at?: string | null;
  total_estimated_cost: number;
  approved_total_budget?: number | null;
  expected_yield_per_ha?: number | null;
  expected_total_yield?: number | null;
  yield_unit: string;
  expected_price_per_unit?: number | null;
  expected_revenue?: number | null;
  expected_profit?: number | null;
  break_even_price?: number | null;
  roi_percentage?: number | null;
  notes?: string | null;
  farm_name?: string | null;
  field_name?: string | null;
  items: BudgetItem[];
  created_at: string;
  updated_at: string;
}

export interface BudgetPreviewRequest {
  farm_id: string;
  field_id?: string;
  crop_id?: string;
  crop_name: string;
  variety?: string;
  season: string;
  cultivation_area_ha: number;
  sowing_date?: string;
}

export interface BudgetPreviewResponse {
  crop_name: string;
  variety?: string | null;
  season: string;
  cultivation_area_ha: number;
  currency: string;
  total_estimated_cost: number;
  expected_yield_per_ha: number;
  expected_total_yield: number;
  yield_unit: string;
  expected_price_per_unit: number;
  expected_revenue: number;
  expected_profit: number;
  break_even_price: number;
  roi_percentage: number;
  category_summary: Record<string, number>;
  suggested_items: Array<{
    category: ExpenseCategory;
    item_name: string;
    description?: string;
    quantity: number;
    unit: string;
    unit_price: number;
    estimated_cost: number;
    is_custom: boolean;
    calculation_method: string;
    data_source: string;
    confidence_status: string;
  }>;
}

export interface BudgetGenerateRequest extends BudgetPreviewRequest {
  harvest_date?: string;
  notes?: string;
}

export interface BudgetUpdateRequest {
  season?: string;
  cultivation_area_ha?: number;
  sowing_date?: string;
  harvest_date?: string;
  expected_yield_per_ha?: number;
  yield_unit?: string;
  expected_price_per_unit?: number;
  notes?: string;
}

export interface FarmExpense {
  id: string;
  budget_id: string;
  budget_item_id?: string | null;
  user_id: string;
  category: ExpenseCategory;
  item_name: string;
  expense_date: string;
  quantity: number;
  unit: string;
  unit_price: number;
  total_amount: number;
  vendor_supplier?: string | null;
  payment_mode: string;
  receipt_url?: string | null;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface FarmExpenseCreate {
  budget_item_id?: string;
  category: ExpenseCategory;
  item_name: string;
  expense_date?: string;
  quantity?: number;
  unit?: string;
  unit_price: number;
  vendor_supplier?: string;
  payment_mode?: string;
  receipt_url?: string;
  notes?: string;
}

export interface HarvestRecord {
  id: string;
  budget_id: string;
  user_id: string;
  harvest_date: string;
  crop_name: string;
  field_name?: string | null;
  quantity: number;
  unit: string;
  selling_price_per_unit: number;
  gross_revenue: number;
  buyer_market?: string | null;
  transportation_cost: number;
  other_expenses: number;
  net_revenue: number;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface HarvestRecordCreate {
  harvest_date?: string;
  crop_name: string;
  field_name?: string;
  quantity: number;
  unit?: string;
  selling_price_per_unit: number;
  buyer_market?: string;
  transportation_cost?: number;
  other_expenses?: number;
  notes?: string;
}

export interface CategorySpending {
  category: string;
  budgeted: number;
  actual_spent: number;
  variance: number;
  percentage_spent: number;
}

export interface BudgetFinancialSummary {
  budget_id: string;
  crop_name: string;
  variety?: string | null;
  cultivation_area_ha: number;
  currency: string;
  status: string;

  approved_budget: number;
  total_estimated_cost: number;
  expected_revenue: number;
  expected_profit: number;
  break_even_price: number;
  roi_percentage: number;

  total_actual_spent: number;
  remaining_balance: number;
  overspent_amount: number;
  spending_percentage: number;
  category_breakdown: CategorySpending[];

  total_harvest_quantity: number;
  yield_unit: string;
  gross_harvest_revenue: number;
  total_harvest_expenses: number;
  net_harvest_revenue: number;
  actual_profit_loss: number;
  actual_roi_percentage: number;
}

export interface ScenarioDetail {
  name: string;
  description: string;
  yield_total: number;
  selling_price_per_unit: number;
  total_expenses: number;
  gross_revenue: number;
  net_profit: number;
  break_even_price: number;
  roi_percentage: number;
}

export interface ScenarioAnalysisResponse {
  budget_id: string;
  crop_name: string;
  cultivation_area_ha: number;
  yield_unit: string;
  currency: string;
  base_budget: number;
  scenarios: ScenarioDetail[];
}

export interface FinancialCostDriver {
  category: string;
  item_name: string;
  amount: number;
  percentage_of_budget: number;
  assessment: string;
}

export interface CostReductionTip {
  category: string;
  tip: string;
  potential_savings: string;
}

export interface AIFinancialInsightsResponse {
  budget_id: string;
  crop_name: string;
  executive_summary: string;
  investment_health: 'on_track' | 'moderate_risk' | 'high_risk';
  top_cost_drivers: FinancialCostDriver[];
  price_sensitivity_analysis: string;
  cost_reduction_suggestions: CostReductionTip[];
  projected_roi_commentary: string;
}
