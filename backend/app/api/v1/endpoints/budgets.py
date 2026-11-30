import logging
import os
import uuid
from decimal import Decimal
from typing import List, Optional
from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    Query,
    UploadFile,
    status,
)
from sqlalchemy.orm import Session

logger = logging.getLogger(__name__)

from app.api.deps import get_db, get_current_active_user
from app.models.user import User
from app.models.farm_budget import FarmBudget
from app.models.budget_item import BudgetItem
from app.models.farm_expense import FarmExpense
from app.models.harvest_record import HarvestRecord
from app.schemas.budget import (
    BudgetPreviewRequest,
    BudgetPreviewResponse,
    BudgetGenerateRequest,
    BudgetUpdateRequest,
    BudgetApproveRequest,
    FarmBudgetResponse,
    BudgetItemCreate,
    BudgetItemUpdate,
    BudgetItemResponse,
    FarmExpenseCreate,
    FarmExpenseUpdate,
    FarmExpenseResponse,
    HarvestRecordCreate,
    HarvestRecordUpdate,
    HarvestRecordResponse,
    BudgetFinancialSummary,
    CategorySpending,
    ScenarioAnalysisResponse,
    AIFinancialInsightsResponse,
)
from app.services.budget.budget_generator_service import BudgetGeneratorService
from app.services.budget.cost_calculator_service import CostCalculatorService
from app.services.budget.expense_tracker_service import ExpenseTrackerService
from app.services.budget.harvest_service import HarvestService
from app.services.budget.scenario_analyzer_service import ScenarioAnalyzerService
from app.services.budget.budget_assistant_service import BudgetAssistantService

router = APIRouter()


def _get_user_budget(db: Session, budget_id: str, user_id: str) -> FarmBudget:
    """Helper ensuring strict multi-tenant ownership of the requested farm budget."""
    budget = db.query(FarmBudget).filter(
        FarmBudget.id == budget_id,
        FarmBudget.user_id == user_id,
    ).first()
    if not budget:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Farm budget not found or you do not have permission to access it.",
        )
    return budget


# =============================================================
# 1. Budget Management Endpoints
# =============================================================
@router.post(
    "/preview",
    response_model=BudgetPreviewResponse,
    summary="Preview Cultivation Budget Estimates Without Saving",
)
def preview_budget(
    req: BudgetPreviewRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Generate in-memory preview of cultivation expenses, revenue, and profit without saving."""
    BudgetGeneratorService._validate_hierarchy(db, current_user.id, req.farm_id, req.field_id, req.crop_id)
    return BudgetGeneratorService.preview_budget(db=db, req=req)


@router.post(
    "/generate",
    response_model=FarmBudgetResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Generate & Save New Crop Budget Plan",
)
def generate_budget(
    req: BudgetGenerateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Automatically calculate and persist an agronomic baseline budget plan for a crop."""
    budget = BudgetGeneratorService.generate_budget(db=db, user_id=current_user.id, req=req)
    return _populate_names_and_return(budget)


@router.get(
    "/",
    response_model=List[FarmBudgetResponse],
    summary="List Authenticated Farmer's Budgets",
)
def list_budgets(
    farm_id: Optional[str] = Query(None, description="Filter by farm ID"),
    field_id: Optional[str] = Query(None, description="Filter by field ID"),
    status_filter: Optional[str] = Query(None, alias="status", description="Filter by status (draft, approved, archived)"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Retrieve all farm cultivation budgets for the authenticated user."""
    try:
        query = db.query(FarmBudget).filter(FarmBudget.user_id == current_user.id)
        if farm_id and isinstance(farm_id, str):
            query = query.filter(FarmBudget.farm_id == farm_id)
        if field_id and isinstance(field_id, str):
            query = query.filter(FarmBudget.field_id == field_id)
        if status_filter and isinstance(status_filter, str):
            query = query.filter(FarmBudget.status == status_filter.lower().strip())

        budgets = query.order_by(FarmBudget.created_at.desc()).all()
        return [_populate_names_and_return(b) for b in budgets]
    except Exception as e:
        logger.error(f"Error fetching budgets: {e}", exc_info=True)
        try:
            db.rollback()
            from app.db.session import Base, engine
            import app.models
            Base.metadata.create_all(bind=engine)
            budgets = db.query(FarmBudget).filter(FarmBudget.user_id == current_user.id).order_by(FarmBudget.created_at.desc()).all()
            return [_populate_names_and_return(b) for b in budgets]
        except Exception as retry_err:
            logger.error(f"Fallback budget retrieval failed: {retry_err}", exc_info=True)
            db.rollback()
            return []


@router.get(
    "/{budget_id}",
    response_model=FarmBudgetResponse,
    summary="Get Budget Details with Line Items",
)
def get_budget(
    budget_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Fetch complete budget plan, items, forecasts, and associations."""
    budget = _get_user_budget(db, budget_id, current_user.id)
    return _populate_names_and_return(budget)


@router.put(
    "/{budget_id}",
    response_model=FarmBudgetResponse,
    summary="Update Budget Parameters & Recalculate",
)
def update_budget(
    budget_id: str,
    req: BudgetUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Update budget cultivation parameters, area, expected yield or selling price."""
    budget = _get_user_budget(db, budget_id, current_user.id)
    update_data = req.model_dump(exclude_unset=True)

    for field, val in update_data.items():
        if field == "expected_price_per_unit" and val is not None:
            setattr(budget, field, Decimal(str(val)))
        else:
            setattr(budget, field, val)

    CostCalculatorService.recalculate_budget_totals(budget)
    db.commit()
    db.refresh(budget)
    return _populate_names_and_return(budget)


@router.delete(
    "/{budget_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete Cultivation Budget Plan",
)
def delete_budget(
    budget_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Delete a budget plan and all associated items and records."""
    budget = _get_user_budget(db, budget_id, current_user.id)
    db.delete(budget)
    db.commit()
    return None


@router.post(
    "/{budget_id}/approve",
    response_model=FarmBudgetResponse,
    summary="Approve Budget & Freeze Approved Investment",
)
def approve_budget(
    budget_id: str,
    req: Optional[BudgetApproveRequest] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Farmer approves budget, locking approved investment and storing a versioned snapshot."""
    budget = _get_user_budget(db, budget_id, current_user.id)
    change_summary = req.notes if req else None
    approved_budget = BudgetGeneratorService.approve_budget(db, budget, change_summary)
    return _populate_names_and_return(approved_budget)


@router.post(
    "/{budget_id}/regenerate",
    response_model=FarmBudgetResponse,
    summary="Regenerate Default Items from Agronomic Templates",
)
@router.post(
    "/{budget_id}/regenerate-items",
    response_model=FarmBudgetResponse,
    include_in_schema=False,
)
def regenerate_budget(
    budget_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Reset non-custom items back to agronomic template defaults and recalculate."""
    budget = _get_user_budget(db, budget_id, current_user.id)
    regenerated = BudgetGeneratorService.regenerate_budget_items(db, budget)
    return _populate_names_and_return(regenerated)


@router.get(
    "/{budget_id}/summary",
    response_model=BudgetFinancialSummary,
    summary="Get Financial Summary, Variance, and Harvest Performance",
)
def get_budget_summary(
    budget_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Aggregated financial KPIs comparing approved budget, actual spending, and harvest return."""
    budget = _get_user_budget(db, budget_id, current_user.id)
    CostCalculatorService.recalculate_budget_totals(budget)

    total_actual = sum(float(e.total_amount) for e in budget.expenses)
    appr_budget = float(budget.approved_total_budget or budget.total_estimated_cost or 0.0)
    remaining = appr_budget - total_actual
    overspent = max(0.0, total_actual - appr_budget)
    spending_pct = (total_actual / appr_budget * 100.0) if appr_budget > 0 else (100.0 if total_actual > 0 else 0.0)

    category_breakdown = ExpenseTrackerService.compute_category_spending(budget)

    # Harvest performance
    total_harvest_qty = sum(float(h.quantity) for h in budget.harvests)
    gross_harvest_rev = sum(float(h.gross_revenue) for h in budget.harvests)
    harvest_exp = sum(float(h.transportation_cost + h.other_expenses) for h in budget.harvests)
    net_harvest_rev = sum(float(h.net_revenue) for h in budget.harvests)
    actual_profit = net_harvest_rev - total_actual
    actual_roi = (actual_profit / total_actual * 100.0) if total_actual > 0 else 0.0

    return BudgetFinancialSummary(
        budget_id=budget.id,
        crop_name=budget.crop_name,
        variety=budget.variety,
        cultivation_area_ha=float(budget.cultivation_area_ha or 1.0),
        currency=budget.currency,
        status=budget.status,
        approved_budget=appr_budget,
        total_estimated_cost=float(budget.total_estimated_cost),
        expected_revenue=float(budget.expected_revenue or 0.0),
        expected_profit=float(budget.expected_profit or 0.0),
        break_even_price=float(budget.break_even_price or 0.0),
        roi_percentage=budget.roi_percentage or 0.0,
        total_actual_spent=round(total_actual, 2),
        remaining_balance=round(remaining, 2),
        overspent_amount=round(overspent, 2),
        spending_percentage=round(spending_pct, 1),
        category_breakdown=category_breakdown,
        total_harvest_quantity=round(total_harvest_qty, 2),
        yield_unit=budget.yield_unit,
        gross_harvest_revenue=round(gross_harvest_rev, 2),
        total_harvest_expenses=round(harvest_exp, 2),
        net_harvest_revenue=round(net_harvest_rev, 2),
        actual_profit_loss=round(actual_profit, 2),
        actual_roi_percentage=round(actual_roi, 2),
    )


# =============================================================
# 2. Budget Item Management Endpoints
# =============================================================
@router.post(
    "/{budget_id}/items",
    response_model=BudgetItemResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Add Custom or New Budget Item",
)
def add_budget_item(
    budget_id: str,
    item_in: BudgetItemCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Add a new item to the cultivation budget and recalculate totals."""
    budget = _get_user_budget(db, budget_id, current_user.id)
    estimated_cost = CostCalculatorService.calculate_item_cost(item_in.quantity, item_in.unit_price)

    item = BudgetItem(
        budget_id=budget.id,
        category=item_in.category,
        item_name=item_in.item_name,
        description=item_in.description,
        quantity=item_in.quantity,
        unit=item_in.unit,
        unit_price=Decimal(str(item_in.unit_price)),
        estimated_cost=Decimal(str(estimated_cost)),
        is_custom=True,
        calculation_method=item_in.calculation_method or "manual_custom",
        data_source=item_in.data_source or "farmer_manual",
        confidence_status=item_in.confidence_status or "manual_entry",
    )
    db.add(item)
    db.flush()

    CostCalculatorService.recalculate_budget_totals(budget)
    db.commit()
    db.refresh(item)
    return item


@router.patch(
    "/{budget_id}/items/{item_id}",
    response_model=BudgetItemResponse,
    summary="Edit Quantity or Unit Price of Budget Item",
)
def update_budget_item(
    budget_id: str,
    item_id: str,
    item_in: BudgetItemUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Update item quantities, unit price, or description and auto-recalculate budget."""
    budget = _get_user_budget(db, budget_id, current_user.id)
    item = db.query(BudgetItem).filter(BudgetItem.id == item_id, BudgetItem.budget_id == budget.id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Budget item not found.")

    update_data = item_in.model_dump(exclude_unset=True)
    for field, val in update_data.items():
        if field == "unit_price" and val is not None:
            setattr(item, field, Decimal(str(val)))
        else:
            setattr(item, field, val)

    item.estimated_cost = Decimal(str(CostCalculatorService.calculate_item_cost(item.quantity, float(item.unit_price))))

    CostCalculatorService.recalculate_budget_totals(budget)
    db.commit()
    db.refresh(item)
    return item


@router.delete(
    "/{budget_id}/items/{item_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Remove Budget Item",
)
def delete_budget_item(
    budget_id: str,
    item_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Remove a line item from the budget and recalculate totals."""
    budget = _get_user_budget(db, budget_id, current_user.id)
    item = db.query(BudgetItem).filter(BudgetItem.id == item_id, BudgetItem.budget_id == budget.id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Budget item not found.")

    db.delete(item)
    db.flush()

    CostCalculatorService.recalculate_budget_totals(budget)
    db.commit()
    return None


# =============================================================
# 3. Actual Expense Tracking Endpoints
# =============================================================
@router.post(
    "/{budget_id}/expenses",
    response_model=FarmExpenseResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Record Actual Cultivation Expense",
)
def record_expense(
    budget_id: str,
    expense_in: FarmExpenseCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Log an actual expense incurred during cultivation."""
    budget = _get_user_budget(db, budget_id, current_user.id)
    return ExpenseTrackerService.add_expense(db, budget, current_user.id, expense_in)


@router.get(
    "/{budget_id}/expenses",
    response_model=List[FarmExpenseResponse],
    summary="List Recorded Expenses for Budget",
)
def list_expenses(
    budget_id: str,
    category: Optional[str] = Query(None, description="Filter by category"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Retrieve all actual expenses logged for this cultivation budget."""
    budget = _get_user_budget(db, budget_id, current_user.id)
    query = db.query(FarmExpense).filter(FarmExpense.budget_id == budget.id)
    if category and isinstance(category, str):
        query = query.filter(FarmExpense.category == category.lower().strip())
    return query.order_by(FarmExpense.expense_date.desc(), FarmExpense.created_at.desc()).all()


@router.put(
    "/{budget_id}/expenses/{expense_id}",
    response_model=FarmExpenseResponse,
    summary="Update Recorded Expense",
)
def update_expense(
    budget_id: str,
    expense_id: str,
    expense_in: FarmExpenseUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Update an existing actual expense record."""
    budget = _get_user_budget(db, budget_id, current_user.id)
    expense = db.query(FarmExpense).filter(
        FarmExpense.id == expense_id,
        FarmExpense.budget_id == budget.id,
    ).first()
    if not expense:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Expense record not found.")

    return ExpenseTrackerService.update_expense(db, expense, expense_in)


@router.delete(
    "/{budget_id}/expenses/{expense_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete Recorded Expense",
)
def delete_expense(
    budget_id: str,
    expense_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Delete an actual expense record."""
    budget = _get_user_budget(db, budget_id, current_user.id)
    expense = db.query(FarmExpense).filter(
        FarmExpense.id == expense_id,
        FarmExpense.budget_id == budget.id,
    ).first()
    if not expense:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Expense record not found.")

    ExpenseTrackerService.delete_expense(db, expense)
    return None


# =============================================================
# 4. Harvest & Sales Revenue Endpoints
# =============================================================
@router.post(
    "/{budget_id}/harvests",
    response_model=HarvestRecordResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Record Harvest Production & Sales Revenue",
)
def record_harvest(
    budget_id: str,
    harvest_in: HarvestRecordCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Record a harvest batch, selling price, and transportation/handling costs."""
    budget = _get_user_budget(db, budget_id, current_user.id)
    return HarvestService.record_harvest(db, budget, current_user.id, harvest_in)


@router.get(
    "/{budget_id}/harvests",
    response_model=List[HarvestRecordResponse],
    summary="List Harvest Records for Budget",
)
def list_harvests(
    budget_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Retrieve all harvest production and sales records for this cultivation cycle."""
    budget = _get_user_budget(db, budget_id, current_user.id)
    return db.query(HarvestRecord).filter(
        HarvestRecord.budget_id == budget.id
    ).order_by(HarvestRecord.harvest_date.desc()).all()


@router.put(
    "/{budget_id}/harvests/{harvest_id}",
    response_model=HarvestRecordResponse,
    summary="Update Harvest Record",
)
def update_harvest(
    budget_id: str,
    harvest_id: str,
    harvest_in: HarvestRecordUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Update a harvest sales record."""
    budget = _get_user_budget(db, budget_id, current_user.id)
    record = db.query(HarvestRecord).filter(
        HarvestRecord.id == harvest_id,
        HarvestRecord.budget_id == budget.id,
    ).first()
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Harvest record not found.")

    return HarvestService.update_harvest(db, record, harvest_in)


@router.delete(
    "/{budget_id}/harvests/{harvest_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete Harvest Record",
)
def delete_harvest(
    budget_id: str,
    harvest_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Delete a harvest record."""
    budget = _get_user_budget(db, budget_id, current_user.id)
    record = db.query(HarvestRecord).filter(
        HarvestRecord.id == harvest_id,
        HarvestRecord.budget_id == budget.id,
    ).first()
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Harvest record not found.")

    HarvestService.delete_harvest(db, record)
    return None


# =============================================================
# 5. Scenario Analysis & AI Financial Insights
# =============================================================
@router.post(
    "/{budget_id}/scenarios",
    response_model=ScenarioAnalysisResponse,
    summary="Compute Low, Base, and High Financial Scenarios",
)
def get_scenario_analysis(
    budget_id: str,
    yield_variation_pct: float = Query(20.0, ge=5.0, le=50.0, description="Yield fluctuation %"),
    price_variation_pct: float = Query(15.0, ge=5.0, le=50.0, description="Price fluctuation %"),
    cost_overrun_pct: float = Query(10.0, ge=0.0, le=50.0, description="Cost inflation %"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Simulate Low, Base, and High financial scenarios under fluctuating yield, market price, and input costs."""
    budget = _get_user_budget(db, budget_id, current_user.id)
    y_pct = float(yield_variation_pct) if isinstance(yield_variation_pct, (int, float)) else 20.0
    p_pct = float(price_variation_pct) if isinstance(price_variation_pct, (int, float)) else 15.0
    c_pct = float(cost_overrun_pct) if isinstance(cost_overrun_pct, (int, float)) else 10.0
    return ScenarioAnalyzerService.analyze_scenarios(
        budget=budget,
        yield_variation_pct=y_pct,
        price_variation_pct=p_pct,
        cost_overrun_pct=c_pct,
    )


@router.get(
    "/{budget_id}/ai-insights",
    response_model=AIFinancialInsightsResponse,
    summary="Get Deterministic AI Budget Explanations & Savings Advice",
)
def get_ai_financial_insights(
    budget_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """AI budget advisor explaining cost drivers, break-even price sensitivity, and agronomic savings tips."""
    budget = _get_user_budget(db, budget_id, current_user.id)
    return BudgetAssistantService.generate_financial_insights(budget)


@router.post(
    "/{budget_id}/upload-receipt",
    summary="Upload Expense Bill / Receipt Image or PDF",
)
async def upload_receipt(
    budget_id: str,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Store an expense receipt image or invoice securely."""
    _get_user_budget(db, budget_id, current_user.id)

    # Allowed extensions
    allowed_exts = {".jpg", ".jpeg", ".png", ".webp", ".pdf"}
    _, ext = os.path.splitext(file.filename or "")
    if ext.lower() not in allowed_exts:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only image files (.jpg, .jpeg, .png, .webp) or PDF documents are permitted for receipts.",
        )

    upload_dir = os.path.abspath("uploads/receipts")
    os.makedirs(upload_dir, exist_ok=True)
    filename = f"receipt_{budget_id}_{uuid.uuid4().hex[:8]}{ext.lower()}"
    file_path = os.path.join(upload_dir, filename)

    contents = await file.read()
    with open(file_path, "wb") as f:
        f.write(contents)

    receipt_url = f"/uploads/receipts/{filename}"
    return {"filename": filename, "receipt_url": receipt_url}


def _populate_names_and_return(b: FarmBudget) -> FarmBudgetResponse:
    """Helper mapping database relationships to response schema."""
    farm_name = b.farm.name if b.farm else None
    field_name = b.field.name if b.field else None
    return FarmBudgetResponse(
        id=b.id,
        user_id=b.user_id,
        farm_id=b.farm_id,
        field_id=b.field_id,
        crop_id=b.crop_id,
        crop_name=b.crop_name,
        variety=b.variety,
        season=b.season,
        cultivation_area_ha=float(b.cultivation_area_ha or 1.0),
        sowing_date=b.sowing_date,
        harvest_date=b.harvest_date,
        currency=b.currency,
        status=b.status,
        approved_at=b.approved_at,
        total_estimated_cost=float(b.total_estimated_cost or 0.0),
        approved_total_budget=float(b.approved_total_budget or 0.0),
        expected_yield_per_ha=float(b.expected_yield_per_ha) if b.expected_yield_per_ha is not None else None,
        expected_total_yield=float(b.expected_total_yield) if b.expected_total_yield is not None else None,
        yield_unit=b.yield_unit,
        expected_price_per_unit=float(b.expected_price_per_unit) if b.expected_price_per_unit is not None else None,
        expected_revenue=float(b.expected_revenue) if b.expected_revenue is not None else None,
        expected_profit=float(b.expected_profit) if b.expected_profit is not None else None,
        break_even_price=float(b.break_even_price) if b.break_even_price is not None else None,
        roi_percentage=float(b.roi_percentage) if b.roi_percentage is not None else None,
        notes=b.notes,
        created_at=b.created_at,
        updated_at=b.updated_at,
        farm_name=farm_name,
        field_name=field_name,
        items=[BudgetItemResponse.model_validate(it) for it in b.items],
    )
