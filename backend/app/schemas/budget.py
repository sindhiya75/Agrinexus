from datetime import date, datetime
from typing import Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field


# -------------------------------------------------------------
# Budget Item Schemas
# -------------------------------------------------------------
class BudgetItemBase(BaseModel):
    category: str = Field(..., description="Category: land_preparation, seeds_planting, fertilizers_soil, irrigation_water, crop_protection, labour, machinery_equipment, other")
    item_name: str = Field(..., min_length=1, max_length=200, description="Item name")
    description: Optional[str] = Field(None, description="Description or dosage details")
    quantity: float = Field(..., gt=0, description="Quantity")
    unit: str = Field(..., description="Unit (e.g., kg, hours, days, bags, litres)")
    unit_price: float = Field(..., ge=0, description="Unit price in INR")
    is_custom: Optional[bool] = Field(False, description="Whether farmer added manually")
    calculation_method: Optional[str] = Field(None, description="template_scaled, soil_adjusted, manual_custom")
    data_source: Optional[str] = Field(None, description="agronomy_template, market_mandi, farmer_manual")
    confidence_status: Optional[str] = Field("verified", description="verified, estimated, manual_entry, unavailable")


class BudgetItemCreate(BudgetItemBase):
    pass


class BudgetItemUpdate(BaseModel):
    category: Optional[str] = None
    item_name: Optional[str] = None
    description: Optional[str] = None
    quantity: Optional[float] = Field(None, gt=0)
    unit: Optional[str] = None
    unit_price: Optional[float] = Field(None, ge=0)
    confidence_status: Optional[str] = None


class BudgetItemResponse(BudgetItemBase):
    id: str
    budget_id: str
    estimated_cost: float
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


# -------------------------------------------------------------
# Farm Expense Schemas
# -------------------------------------------------------------
class FarmExpenseBase(BaseModel):
    budget_item_id: Optional[str] = Field(None, description="Linked budget item ID if applicable")
    category: str = Field(..., description="Expense category")
    item_name: str = Field(..., min_length=1, max_length=200, description="Expense item name")
    expense_date: date = Field(default_factory=date.today, description="Date of expenditure")
    quantity: float = Field(1.0, gt=0, description="Quantity")
    unit: str = Field("units", description="Unit")
    unit_price: float = Field(..., ge=0, description="Unit price in INR")
    vendor_supplier: Optional[str] = Field(None, max_length=200, description="Vendor or shop name")
    payment_mode: Optional[str] = Field("cash", description="cash, upi, bank_transfer, credit")
    receipt_url: Optional[str] = Field(None, description="Uploaded receipt URL or path")
    notes: Optional[str] = Field(None, description="Expense notes")


class FarmExpenseCreate(FarmExpenseBase):
    pass


class FarmExpenseUpdate(BaseModel):
    budget_item_id: Optional[str] = None
    category: Optional[str] = None
    item_name: Optional[str] = None
    expense_date: Optional[date] = None
    quantity: Optional[float] = Field(None, gt=0)
    unit: Optional[str] = None
    unit_price: Optional[float] = Field(None, ge=0)
    vendor_supplier: Optional[str] = None
    payment_mode: Optional[str] = None
    receipt_url: Optional[str] = None
    notes: Optional[str] = None


class FarmExpenseResponse(FarmExpenseBase):
    id: str
    budget_id: str
    user_id: str
    total_amount: float
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


# -------------------------------------------------------------
# Harvest Record Schemas
# -------------------------------------------------------------
class HarvestRecordBase(BaseModel):
    harvest_date: date = Field(default_factory=date.today, description="Harvest date")
    crop_name: str = Field(..., min_length=1, max_length=150, description="Crop name")
    field_name: Optional[str] = Field(None, max_length=200, description="Field name")
    quantity: float = Field(..., gt=0, description="Harvested production quantity")
    unit: str = Field("quintal", description="Unit (kg, quintal, ton)")
    selling_price_per_unit: float = Field(..., ge=0, description="Selling price per unit in INR")
    buyer_market: Optional[str] = Field(None, max_length=200, description="Buyer, mandi, or merchant")
    transportation_cost: float = Field(0.0, ge=0, description="Transport / cartage fee in INR")
    other_expenses: float = Field(0.0, ge=0, description="Weighing, commission or handling costs in INR")
    notes: Optional[str] = Field(None, description="Harvest notes")


class HarvestRecordCreate(HarvestRecordBase):
    pass


class HarvestRecordUpdate(BaseModel):
    harvest_date: Optional[date] = None
    crop_name: Optional[str] = None
    field_name: Optional[str] = None
    quantity: Optional[float] = Field(None, gt=0)
    unit: Optional[str] = None
    selling_price_per_unit: Optional[float] = Field(None, ge=0)
    buyer_market: Optional[str] = None
    transportation_cost: Optional[float] = Field(None, ge=0)
    other_expenses: Optional[float] = Field(None, ge=0)
    notes: Optional[str] = None


class HarvestRecordResponse(HarvestRecordBase):
    id: str
    budget_id: str
    user_id: str
    gross_revenue: float
    net_revenue: float
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


# -------------------------------------------------------------
# Farm Budget Core Schemas
# -------------------------------------------------------------
class BudgetPreviewRequest(BaseModel):
    farm_id: str
    field_id: Optional[str] = None
    crop_id: Optional[str] = None
    crop_name: str = Field(..., min_length=1, max_length=150)
    variety: Optional[str] = None
    season: str = Field("Kharif", description="Kharif, Rabi, Zaid, Year-round")
    cultivation_area_ha: float = Field(..., gt=0, description="Cultivation area in hectares")
    sowing_date: Optional[date] = None


class BudgetGenerateRequest(BudgetPreviewRequest):
    harvest_date: Optional[date] = None
    notes: Optional[str] = None


class BudgetUpdateRequest(BaseModel):
    season: Optional[str] = None
    cultivation_area_ha: Optional[float] = Field(None, gt=0)
    sowing_date: Optional[date] = None
    harvest_date: Optional[date] = None
    expected_yield_per_ha: Optional[float] = Field(None, ge=0)
    yield_unit: Optional[str] = None
    expected_price_per_unit: Optional[float] = Field(None, ge=0)
    notes: Optional[str] = None


class BudgetApproveRequest(BaseModel):
    notes: Optional[str] = Field(None, description="Approval notes or change summary")


class FarmBudgetResponse(BaseModel):
    id: str
    user_id: str
    farm_id: str
    field_id: Optional[str] = None
    crop_id: Optional[str] = None
    crop_name: str
    variety: Optional[str] = None
    season: str
    cultivation_area_ha: float
    sowing_date: Optional[date] = None
    harvest_date: Optional[date] = None
    currency: str
    status: str
    approved_at: Optional[datetime] = None

    total_estimated_cost: float = 0.0
    approved_total_budget: Optional[float] = None

    expected_yield_per_ha: Optional[float] = None
    expected_total_yield: Optional[float] = None
    yield_unit: str
    expected_price_per_unit: Optional[float] = None
    expected_revenue: Optional[float] = None
    expected_profit: Optional[float] = None
    break_even_price: Optional[float] = None
    roi_percentage: Optional[float] = None

    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    # Associated names if joined
    farm_name: Optional[str] = None
    field_name: Optional[str] = None

    items: List[BudgetItemResponse] = []

    model_config = ConfigDict(from_attributes=True)


class BudgetPreviewResponse(BaseModel):
    crop_name: str
    variety: Optional[str] = None
    season: str
    cultivation_area_ha: float
    currency: str
    total_estimated_cost: float
    expected_yield_per_ha: float
    expected_total_yield: float
    yield_unit: str
    expected_price_per_unit: float
    expected_revenue: float
    expected_profit: float
    break_even_price: float
    roi_percentage: float
    category_summary: Dict[str, float]
    suggested_items: List[BudgetItemBase]


# -------------------------------------------------------------
# Financial Summary & Variance Schemas
# -------------------------------------------------------------
class CategorySpending(BaseModel):
    category: str
    budgeted: float
    actual_spent: float
    variance: float  # budgeted - actual
    percentage_spent: float


class BudgetFinancialSummary(BaseModel):
    budget_id: str
    crop_name: str
    variety: Optional[str] = None
    cultivation_area_ha: float
    currency: str
    status: str

    # Budgeted / Planned
    approved_budget: float
    total_estimated_cost: float
    expected_revenue: float
    expected_profit: float
    break_even_price: float
    roi_percentage: float

    # Actual Spend
    total_actual_spent: float
    remaining_balance: float
    overspent_amount: float
    spending_percentage: float
    category_breakdown: List[CategorySpending]

    # Harvest Performance
    total_harvest_quantity: float
    yield_unit: str
    gross_harvest_revenue: float
    total_harvest_expenses: float
    net_harvest_revenue: float
    actual_profit_loss: float
    actual_roi_percentage: float


# -------------------------------------------------------------
# Scenario Analysis Schemas
# -------------------------------------------------------------
class ScenarioDetail(BaseModel):
    name: str
    description: str
    yield_total: float
    selling_price_per_unit: float
    total_expenses: float
    gross_revenue: float
    net_profit: float
    break_even_price: float
    roi_percentage: float


class ScenarioAnalysisResponse(BaseModel):
    budget_id: str
    crop_name: str
    cultivation_area_ha: float
    yield_unit: str
    currency: str
    base_budget: float
    scenarios: List[ScenarioDetail]


# -------------------------------------------------------------
# AI Financial Insights Schemas
# -------------------------------------------------------------
class FinancialCostDriver(BaseModel):
    category: str
    item_name: str
    amount: float
    percentage_of_budget: float
    assessment: str


class CostReductionTip(BaseModel):
    category: str
    tip: str
    potential_savings: str


class AIFinancialInsightsResponse(BaseModel):
    budget_id: str
    crop_name: str
    executive_summary: str
    investment_health: str  # on_track, moderate_risk, high_risk
    top_cost_drivers: List[FinancialCostDriver]
    price_sensitivity_analysis: str
    cost_reduction_suggestions: List[CostReductionTip]
    projected_roi_commentary: str
