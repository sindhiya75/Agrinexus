import pytest
from datetime import date
from decimal import Decimal
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.db.session import Base
from app.models.user import User
from app.models.farm import Farm
from app.models.field import Field
from app.models.crop import Crop
from app.models.farm_budget import FarmBudget
from app.models.budget_item import BudgetItem
from app.models.farm_expense import FarmExpense
from app.models.harvest_record import HarvestRecord
from app.models.budget_revision import BudgetRevision
from app.models.crop_budget_template import CropBudgetTemplate
from app.models.market_price import MarketPriceObservation

from app.schemas.budget import (
    BudgetPreviewRequest,
    BudgetGenerateRequest,
    BudgetItemCreate,
    BudgetItemUpdate,
    BudgetUpdateRequest,
    BudgetApproveRequest,
    FarmExpenseCreate,
    HarvestRecordCreate,
)

from app.services.budget.cost_calculator_service import CostCalculatorService
from app.services.budget.crop_budget_template_service import CropBudgetTemplateService
from app.services.budget.market_price_service import MarketPriceService
from app.services.budget.budget_generator_service import BudgetGeneratorService
from app.services.budget.expense_tracker_service import ExpenseTrackerService
from app.services.budget.harvest_service import HarvestService
from app.services.budget.scenario_analyzer_service import ScenarioAnalyzerService
from app.services.budget.budget_assistant_service import BudgetAssistantService

from app.api.v1.endpoints.budgets import (
    preview_budget,
    generate_budget,
    list_budgets,
    get_budget,
    update_budget,
    approve_budget,
    add_budget_item,
    update_budget_item,
    delete_budget_item,
    record_expense,
    list_expenses,
    record_harvest,
    list_harvests,
    get_budget_summary,
    get_scenario_analysis,
    get_ai_financial_insights,
)


@pytest.fixture
def test_db():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(bind=engine)
    Session = sessionmaker(bind=engine)
    db = Session()
    yield db
    db.close()


@pytest.fixture
def seed_data(test_db):
    user1 = User(email="farmer_alice@agrinexus.ai", hashed_password="pw1", full_name="Alice Green", is_active=True)
    user2 = User(email="farmer_bob@agrinexus.ai", hashed_password="pw2", full_name="Bob Brown", is_active=True)
    test_db.add_all([user1, user2])
    test_db.commit()

    farm1 = Farm(name="Alice Greenfield", latitude=11.1, longitude=77.2, total_area_hectares=5.0, user_id=user1.id)
    farm2 = Farm(name="Bob Highland", latitude=12.0, longitude=78.0, total_area_hectares=3.0, user_id=user2.id)
    test_db.add_all([farm1, farm2])
    test_db.commit()

    field1 = Field(farm_id=farm1.id, name="Alice Paddy Lot 1", area_hectares=2.0, soil_type="Clay Loam")
    field2 = Field(farm_id=farm2.id, name="Bob Cornfield", area_hectares=2.5, soil_type="Sandy Loam")
    test_db.add_all([field1, field2])
    test_db.commit()

    crop1 = Crop(field_id=field1.id, name="Rice", planting_date=date(2026, 6, 1), status="planted")
    crop2 = Crop(field_id=field2.id, name="Maize", planting_date=date(2026, 7, 1), status="planted")
    test_db.add_all([crop1, crop2])
    test_db.commit()

    return {
        "user1": user1,
        "user2": user2,
        "farm1": farm1,
        "farm2": farm2,
        "field1": field1,
        "field2": field2,
        "crop1": crop1,
        "crop2": crop2,
    }


def test_cost_calculator_formulas():
    calc = CostCalculatorService()
    # 5 units @ 450.00 INR = 2250.00 INR
    cost = calc.calculate_item_cost(5.0, 450.0)
    assert cost == 2250.00

    # Recalculate on FarmBudget instance
    budget = FarmBudget(
        user_id="test_user",
        farm_id="test_farm",
        crop_name="Rice",
        season="Kharif",
        cultivation_area_ha=Decimal("2.0"),
        expected_yield_per_ha=Decimal("50.0"),
        expected_price_per_unit=Decimal("2300.00"),
        status="draft",
    )
    item1 = BudgetItem(category="seeds_planting", item_name="Paddy Seed", quantity=Decimal("25.0"), unit_price=Decimal("60.0"))
    item2 = BudgetItem(category="labour", item_name="Transplanting", quantity=Decimal("10.0"), unit_price=Decimal("400.0"))
    budget.items = [item1, item2]

    calc.recalculate_budget_totals(budget)

    # Item costs: 25*60 = 1500; 10*400 = 4000; total = 5500
    assert float(budget.total_estimated_cost) == 5500.00
    # Total yield: 2.0 ha * 50.0 q/ha = 100 quintals
    assert float(budget.expected_total_yield) == 100.00
    # Revenue: 100 q * 2300 INR/q = 230,000 INR
    assert float(budget.expected_revenue) == 230000.00
    # Profit: 230,000 - 5,500 = 224,500 INR
    assert float(budget.expected_profit) == 224500.00
    # Break-even price: 5,500 / 100 = 55.00 INR/q
    assert float(budget.break_even_price) == 55.00
    # ROI %: (224,500 / 5,500) * 100 = 4081.82%
    assert budget.roi_percentage == pytest.approx(4081.82, 0.05)


def test_crop_templates_and_market_prices(test_db):
    tpl_service = CropBudgetTemplateService()
    templates = tpl_service.get_templates(test_db)
    assert len(templates) >= 5
    crop_names = [t.crop_name.lower() for t in templates]
    assert "rice" in crop_names

    rice_templates = tpl_service.get_templates(test_db, crop_name="Rice")
    assert len(rice_templates) > 0

    mkt_service = MarketPriceService()
    modal_price, yield_ha, unit = mkt_service.get_crop_benchmark(test_db, "Rice")
    assert modal_price >= 2000
    assert yield_ha >= 40
    assert unit == "quintal"


def test_budget_preview_and_generation(test_db, seed_data):
    user1 = seed_data["user1"]
    farm1 = seed_data["farm1"]
    field1 = seed_data["field1"]
    crop1 = seed_data["crop1"]

    # Preview
    preview_req = BudgetPreviewRequest(
        farm_id=farm1.id,
        field_id=field1.id,
        crop_name="Rice",
        cultivation_area_ha=2.0,
        season="Kharif",
    )
    preview = preview_budget(req=preview_req, db=test_db, current_user=user1)
    assert preview.crop_name == "Rice"
    assert preview.cultivation_area_ha == 2.0
    assert preview.total_estimated_cost > 0
    assert preview.expected_revenue > 0
    assert len(preview.suggested_items) >= 8

    # Generate
    gen_req = BudgetGenerateRequest(
        farm_id=farm1.id,
        field_id=field1.id,
        crop_id=crop1.id,
        crop_name="Rice",
        cultivation_area_ha=2.0,
        season="Kharif",
        notes="First automated Kharif budget",
    )
    budget_resp = generate_budget(req=gen_req, db=test_db, current_user=user1)
    assert budget_resp.id is not None
    assert budget_resp.status == "draft"
    assert budget_resp.cultivation_area_ha == 2.0
    assert len(budget_resp.items) == len(preview.suggested_items)

    # Verify database persistence
    saved_budget = test_db.query(FarmBudget).filter(FarmBudget.id == budget_resp.id).first()
    assert saved_budget is not None
    assert saved_budget.user_id == user1.id
    assert float(saved_budget.total_estimated_cost) == budget_resp.total_estimated_cost


def test_multi_user_security_isolation(test_db, seed_data):
    user1 = seed_data["user1"]
    user2 = seed_data["user2"]
    farm1 = seed_data["farm1"]
    field1 = seed_data["field1"]

    # User 2 tries to generate budget for User 1's farm -> 404/403
    gen_req = BudgetGenerateRequest(
        farm_id=farm1.id,
        field_id=field1.id,
        crop_name="Rice",
        cultivation_area_ha=2.0,
        season="Kharif",
    )
    with pytest.raises(HTTPException) as exc_info:
        generate_budget(req=gen_req, db=test_db, current_user=user2)
    assert exc_info.value.status_code in (403, 404)

    # User 1 generates a valid budget
    b1 = generate_budget(req=gen_req, db=test_db, current_user=user1)

    # User 2 cannot view User 1's budget
    with pytest.raises(HTTPException) as exc_info:
        get_budget(budget_id=b1.id, db=test_db, current_user=user2)
    assert exc_info.value.status_code == 404

    # User 2 cannot add item to User 1's budget
    item_req = BudgetItemCreate(
        category="Labour",
        item_name="Extra weeding",
        quantity=5.0,
        unit="labour_days",
        unit_price=400.0,
    )
    with pytest.raises(HTTPException) as exc_info:
        add_budget_item(budget_id=b1.id, item_in=item_req, db=test_db, current_user=user2)
    assert exc_info.value.status_code == 404

    # User 2 cannot approve User 1's budget
    with pytest.raises(HTTPException) as exc_info:
        approve_budget(budget_id=b1.id, req=BudgetApproveRequest(), db=test_db, current_user=user2)
    assert exc_info.value.status_code == 404

    # User 2 cannot record expense on User 1's budget
    exp_req = FarmExpenseCreate(
        category="Labour",
        item_name="Weeding payment",
        quantity=1.0,
        unit="labour_days",
        unit_price=2000.0,
        expense_date=date(2026, 6, 15),
    )
    with pytest.raises(HTTPException) as exc_info:
        record_expense(budget_id=b1.id, expense_in=exp_req, db=test_db, current_user=user2)
    assert exc_info.value.status_code == 404


def test_budget_item_crud_and_recalculation(test_db, seed_data):
    user1 = seed_data["user1"]
    farm1 = seed_data["farm1"]

    gen_req = BudgetGenerateRequest(
        farm_id=farm1.id,
        crop_name="Wheat",
        cultivation_area_ha=1.5,
        season="Rabi",
    )
    budget = generate_budget(req=gen_req, db=test_db, current_user=user1)
    original_cost = budget.total_estimated_cost

    # 1. Add custom item
    custom_item_req = BudgetItemCreate(
        category="Crop Protection",
        item_name="Bio-nematicide spray",
        quantity=3.0,
        unit="litres",
        unit_price=800.0,
        notes="Organic pest control",
    )
    new_item = add_budget_item(budget_id=budget.id, item_in=custom_item_req, db=test_db, current_user=user1)
    assert new_item.is_custom is True
    assert new_item.estimated_cost == 2400.0

    # Check updated total cost on budget
    updated_b = get_budget(budget_id=budget.id, db=test_db, current_user=user1)
    assert updated_b.total_estimated_cost == pytest.approx(original_cost + 2400.0, 0.01)

    # 2. Update item quantity and price
    update_req = BudgetItemUpdate(
        quantity=5.0,
        unit_price=800.0,
    )
    mod_item = update_budget_item(budget_id=budget.id, item_id=new_item.id, item_in=update_req, db=test_db, current_user=user1)
    assert mod_item.quantity == 5.0
    assert mod_item.estimated_cost == 4000.0

    # Check budget recalculation
    updated_b = get_budget(budget_id=budget.id, db=test_db, current_user=user1)
    assert updated_b.total_estimated_cost == pytest.approx(original_cost + 4000.0, 0.01)

    # 3. Delete custom item
    delete_budget_item(budget_id=budget.id, item_id=new_item.id, db=test_db, current_user=user1)
    updated_b = get_budget(budget_id=budget.id, db=test_db, current_user=user1)
    assert updated_b.total_estimated_cost == pytest.approx(original_cost, 0.01)


def test_budget_approval_and_revision_snapshot(test_db, seed_data):
    user1 = seed_data["user1"]
    farm1 = seed_data["farm1"]

    gen_req = BudgetGenerateRequest(
        farm_id=farm1.id,
        crop_name="Maize",
        cultivation_area_ha=1.0,
        season="Kharif",
    )
    budget = generate_budget(req=gen_req, db=test_db, current_user=user1)
    assert budget.status == "draft"
    assert budget.approved_at is None

    # Approve
    approve_req = BudgetApproveRequest(notes="Approved for seasonal launch")
    approved_b = approve_budget(budget_id=budget.id, req=approve_req, db=test_db, current_user=user1)
    assert approved_b.status == "approved"
    assert approved_b.approved_total_budget == approved_b.total_estimated_cost
    assert approved_b.approved_at is not None

    # Verify revision was created
    revisions = test_db.query(BudgetRevision).filter(BudgetRevision.budget_id == budget.id).all()
    assert len(revisions) == 1
    rev = revisions[0]
    assert rev.revision_number == 1
    assert "items" in rev.snapshot_data
    assert len(rev.snapshot_data["items"]) == len(approved_b.items)


def test_expense_tracking_and_variance(test_db, seed_data):
    user1 = seed_data["user1"]
    farm1 = seed_data["farm1"]

    gen_req = BudgetGenerateRequest(
        farm_id=farm1.id,
        crop_name="Tomato",
        cultivation_area_ha=1.0,
        season="Rabi",
    )
    budget = generate_budget(req=gen_req, db=test_db, current_user=user1)
    approve_budget(budget_id=budget.id, req=BudgetApproveRequest(), db=test_db, current_user=user1)

    # Pick a budget item
    first_item = budget.items[0]

    # Add expense
    exp_in = FarmExpenseCreate(
        budget_item_id=first_item.id,
        category=first_item.category,
        item_name=f"Paid for {first_item.item_name}",
        quantity=1.0,
        unit="units",
        unit_price=3500.0,
        expense_date=date(2026, 6, 20),
        vendor_supplier="Kisan Agri Supplies",
        payment_mode="upi",
        notes="Delivered with receipt",
    )
    exp = record_expense(budget_id=budget.id, expense_in=exp_in, db=test_db, current_user=user1)
    assert exp.id is not None
    assert exp.total_amount == 3500.0

    # Check expenses listing
    exp_list = list_expenses(budget_id=budget.id, db=test_db, current_user=user1)
    assert len(exp_list) == 1

    # Check financial summary category breakdown & variance
    summary = get_budget_summary(budget_id=budget.id, db=test_db, current_user=user1)
    assert summary.total_actual_spent == 3500.0
    cat_summary = next(c for c in summary.category_breakdown if c.category == first_item.category)
    assert cat_summary.actual_spent == 3500.0
    assert cat_summary.variance == pytest.approx(cat_summary.budgeted - 3500.0, 0.01)


def test_harvest_and_actual_pnl(test_db, seed_data):
    user1 = seed_data["user1"]
    farm1 = seed_data["farm1"]

    gen_req = BudgetGenerateRequest(
        farm_id=farm1.id,
        crop_name="Rice",
        cultivation_area_ha=2.0,
        season="Kharif",
    )
    budget = generate_budget(req=gen_req, db=test_db, current_user=user1)
    approve_budget(budget_id=budget.id, req=BudgetApproveRequest(), db=test_db, current_user=user1)

    # Log 2 harvest batches
    h1_in = HarvestRecordCreate(
        harvest_date=date(2026, 10, 15),
        crop_name="Rice",
        quantity=40.0,
        unit="quintal",
        selling_price_per_unit=2350.0,
        buyer_market="APMC Mandi",
        transportation_cost=1500.0,
        other_expenses=500.0,
    )
    h1 = record_harvest(budget_id=budget.id, harvest_in=h1_in, db=test_db, current_user=user1)
    assert h1.gross_revenue == 94000.0  # 40 * 2350
    assert h1.net_revenue == 92000.0    # 94000 - 1500 - 500

    h2_in = HarvestRecordCreate(
        harvest_date=date(2026, 10, 22),
        crop_name="Rice",
        quantity=50.0,
        unit="quintal",
        selling_price_per_unit=2400.0,
        buyer_market="Direct Trader",
        transportation_cost=2000.0,
        other_expenses=0.0,
    )
    h2 = record_harvest(budget_id=budget.id, harvest_in=h2_in, db=test_db, current_user=user1)
    assert h2.gross_revenue == 120000.0
    assert h2.net_revenue == 118000.0

    # List harvests
    harvests = list_harvests(budget_id=budget.id, db=test_db, current_user=user1)
    assert len(harvests) == 2

    # Check financial summary actual revenue & P&L
    summary = get_budget_summary(budget_id=budget.id, db=test_db, current_user=user1)
    assert summary.total_harvest_quantity == 90.0
    assert summary.net_harvest_revenue == 210000.0  # 92000 + 118000
    # actual_profit_loss = net_harvest_revenue - total_actual_spent (0 expenses logged so far = 210,000)
    assert summary.actual_profit_loss == 210000.0


def test_scenario_analysis(test_db, seed_data):
    user1 = seed_data["user1"]
    farm1 = seed_data["farm1"]

    gen_req = BudgetGenerateRequest(
        farm_id=farm1.id,
        crop_name="Rice",
        cultivation_area_ha=1.0,
        season="Kharif",
    )
    budget = generate_budget(req=gen_req, db=test_db, current_user=user1)

    scenarios_resp = get_scenario_analysis(budget_id=budget.id, db=test_db, current_user=user1)
    assert scenarios_resp.budget_id == budget.id
    assert len(scenarios_resp.scenarios) == 3

    pessimistic = next(s for s in scenarios_resp.scenarios if "Pessimistic" in s.name or "Low" in s.name)
    base = next(s for s in scenarios_resp.scenarios if "Base" in s.name)
    optimistic = next(s for s in scenarios_resp.scenarios if "Optimistic" in s.name or "High" in s.name)

    assert base.yield_total == float(budget.expected_total_yield)
    assert base.selling_price_per_unit == float(budget.expected_price_per_unit)

    # Pessimistic should have lower yield and price, higher or equal cost, and lower profit
    assert pessimistic.yield_total < base.yield_total
    assert pessimistic.selling_price_per_unit < base.selling_price_per_unit
    assert pessimistic.net_profit < base.net_profit

    # Optimistic should have higher yield and price, and higher profit
    assert optimistic.yield_total > base.yield_total
    assert optimistic.selling_price_per_unit > base.selling_price_per_unit
    assert optimistic.net_profit > base.net_profit


def test_ai_financial_insights(test_db, seed_data):
    user1 = seed_data["user1"]
    farm1 = seed_data["farm1"]

    gen_req = BudgetGenerateRequest(
        farm_id=farm1.id,
        crop_name="Rice",
        cultivation_area_ha=2.0,
        season="Kharif",
    )
    budget = generate_budget(req=gen_req, db=test_db, current_user=user1)

    insights = get_ai_financial_insights(budget_id=budget.id, db=test_db, current_user=user1)
    assert insights.budget_id == budget.id
    assert insights.investment_health in ("on_track", "moderate_risk", "high_risk")
    assert len(insights.top_cost_drivers) > 0
    assert len(insights.cost_reduction_suggestions) >= 3
    assert len(insights.executive_summary) > 10
