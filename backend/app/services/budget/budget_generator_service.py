from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Dict, List, Optional
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.farm_budget import FarmBudget
from app.models.budget_item import BudgetItem
from app.models.budget_revision import BudgetRevision
from app.models.farm import Farm
from app.models.field import Field
from app.models.crop import Crop
from app.schemas.budget import (
    BudgetPreviewRequest,
    BudgetPreviewResponse,
    BudgetGenerateRequest,
    BudgetItemBase,
)
from app.services.budget.crop_budget_template_service import CropBudgetTemplateService
from app.services.budget.market_price_service import MarketPriceService
from app.services.budget.cost_calculator_service import CostCalculatorService


class BudgetGeneratorService:
    """Service to generate, preview, adjust, and approve farming budgets."""

    @staticmethod
    def _validate_hierarchy(
        db: Session,
        user_id: str,
        farm_id: str,
        field_id: Optional[str] = None,
        crop_id: Optional[str] = None,
    ) -> Farm:
        """Enforce strict multi-tenant ownership of farm, field, and crop."""
        farm = db.query(Farm).filter(Farm.id == farm_id, Farm.user_id == user_id).first()
        if not farm:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Farm not found or you do not have permission to access it.",
            )

        if field_id:
            field = db.query(Field).filter(Field.id == field_id, Field.farm_id == farm.id).first()
            if not field:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Field not found or does not belong to this farm holding.",
                )

        if crop_id:
            crop = db.query(Crop).filter(Crop.id == crop_id).first()
            if not crop or (field_id and crop.field_id != field_id):
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Crop not found or does not match the specified field.",
                )

        return farm

    @staticmethod
    def preview_budget(db: Session, req: BudgetPreviewRequest) -> BudgetPreviewResponse:
        """Generate in-memory preview of cultivation expenses, revenue, and profit without saving."""
        templates = CropBudgetTemplateService.get_templates(db, crop_name=req.crop_name)
        price_modal, yield_per_ha, yield_unit = MarketPriceService.get_crop_benchmark(db, req.crop_name)

        area = float(req.cultivation_area_ha or 1.0)
        total_cost = 0.0
        category_summary: Dict[str, float] = {}
        suggested_items: List[BudgetItemBase] = []

        for tmpl in templates:
            # Scale quantity by area if per_ha
            if tmpl.calculation_basis == "per_ha":
                scaled_qty = round(tmpl.default_quantity_per_ha * area, 2)
            else:
                scaled_qty = float(tmpl.default_quantity_per_ha)

            item_cost = CostCalculatorService.calculate_item_cost(scaled_qty, float(tmpl.default_price_per_unit))
            total_cost += item_cost
            category_summary[tmpl.category] = category_summary.get(tmpl.category, 0.0) + item_cost

            suggested_items.append(
                BudgetItemBase(
                    category=tmpl.category,
                    item_name=tmpl.item_name,
                    description=tmpl.description,
                    quantity=scaled_qty,
                    unit=tmpl.unit,
                    unit_price=float(tmpl.default_price_per_unit),
                    is_custom=False,
                    calculation_method="template_scaled",
                    data_source="agronomy_template",
                    confidence_status="verified",
                )
            )

        total_yield = round(yield_per_ha * area, 2)
        expected_revenue = round(total_yield * price_modal, 2)
        expected_profit = round(expected_revenue - total_cost, 2)
        break_even_price = round(total_cost / total_yield, 2) if total_yield > 0 else 0.0
        roi = round((expected_profit / total_cost) * 100.0, 2) if total_cost > 0 else 0.0

        return BudgetPreviewResponse(
            crop_name=req.crop_name,
            variety=req.variety,
            season=req.season,
            cultivation_area_ha=area,
            currency="INR",
            total_estimated_cost=round(total_cost, 2),
            expected_yield_per_ha=yield_per_ha,
            expected_total_yield=total_yield,
            yield_unit=yield_unit,
            expected_price_per_unit=price_modal,
            expected_revenue=expected_revenue,
            expected_profit=expected_profit,
            break_even_price=break_even_price,
            roi_percentage=roi,
            category_summary={k: round(v, 2) for k, v in category_summary.items()},
            suggested_items=suggested_items,
        )

    @staticmethod
    def generate_budget(
        db: Session,
        user_id: str,
        req: BudgetGenerateRequest,
    ) -> FarmBudget:
        """Create and persist a complete crop cultivation budget with line items and forecasts."""
        BudgetGeneratorService._validate_hierarchy(
            db, user_id, req.farm_id, req.field_id, req.crop_id
        )

        templates = CropBudgetTemplateService.get_templates(db, crop_name=req.crop_name)
        price_modal, yield_per_ha, yield_unit = MarketPriceService.get_crop_benchmark(db, req.crop_name)

        area = float(req.cultivation_area_ha or 1.0)

        budget = FarmBudget(
            user_id=user_id,
            farm_id=req.farm_id,
            field_id=req.field_id,
            crop_id=req.crop_id,
            crop_name=req.crop_name,
            variety=req.variety,
            season=req.season or "Kharif",
            cultivation_area_ha=area,
            sowing_date=req.sowing_date,
            harvest_date=req.harvest_date,
            currency="INR",
            status="draft",
            expected_yield_per_ha=yield_per_ha,
            yield_unit=yield_unit,
            expected_price_per_unit=Decimal(str(price_modal)),
            notes=req.notes,
        )
        db.add(budget)
        db.flush()  # Generate budget.id

        # Create budget line items
        for tmpl in templates:
            if tmpl.calculation_basis == "per_ha":
                scaled_qty = round(tmpl.default_quantity_per_ha * area, 2)
            else:
                scaled_qty = float(tmpl.default_quantity_per_ha)

            item = BudgetItem(
                budget_id=budget.id,
                category=tmpl.category,
                item_name=tmpl.item_name,
                description=tmpl.description,
                quantity=scaled_qty,
                unit=tmpl.unit,
                unit_price=Decimal(str(tmpl.default_price_per_unit)),
                estimated_cost=Decimal(str(CostCalculatorService.calculate_item_cost(scaled_qty, float(tmpl.default_price_per_unit)))),
                is_custom=False,
                calculation_method="template_scaled",
                data_source="agronomy_template",
                confidence_status="verified",
            )
            db.add(item)

        # Recalculate totals and forecasts
        CostCalculatorService.recalculate_budget_totals(budget)

        db.commit()
        db.refresh(budget)
        return budget

    @staticmethod
    def approve_budget(
        db: Session,
        budget: FarmBudget,
        change_summary: Optional[str] = None,
    ) -> FarmBudget:
        """
        Approve the draft budget, locking approved investment and recording an immutable snapshot revision.
        """
        # Ensure latest totals are calculated
        CostCalculatorService.recalculate_budget_totals(budget)

        budget.status = "approved"
        budget.approved_at = datetime.now(timezone.utc)
        budget.approved_total_budget = budget.total_estimated_cost

        # Determine revision number
        next_rev_num = len(budget.revisions) + 1

        # Snapshot data
        items_snapshot = [
            {
                "id": it.id,
                "category": it.category,
                "item_name": it.item_name,
                "quantity": float(it.quantity),
                "unit": it.unit,
                "unit_price": float(it.unit_price),
                "estimated_cost": float(it.estimated_cost),
                "is_custom": it.is_custom,
            }
            for it in budget.items
        ]

        snapshot = {
            "budget_id": budget.id,
            "crop_name": budget.crop_name,
            "variety": budget.variety,
            "season": budget.season,
            "cultivation_area_ha": budget.cultivation_area_ha,
            "approved_total_budget": float(budget.approved_total_budget),
            "expected_yield_per_ha": budget.expected_yield_per_ha,
            "expected_total_yield": budget.expected_total_yield,
            "yield_unit": budget.yield_unit,
            "expected_price_per_unit": float(budget.expected_price_per_unit or 0.0),
            "expected_revenue": float(budget.expected_revenue or 0.0),
            "expected_profit": float(budget.expected_profit or 0.0),
            "break_even_price": float(budget.break_even_price or 0.0),
            "roi_percentage": budget.roi_percentage,
            "items": items_snapshot,
        }

        revision = BudgetRevision(
            budget_id=budget.id,
            revision_number=next_rev_num,
            change_summary=change_summary or f"Revision {next_rev_num}: Farmer approved cultivation budget.",
            snapshot_data=snapshot,
        )
        db.add(revision)

        db.commit()
        db.refresh(budget)
        return budget

    @staticmethod
    def regenerate_budget_items(
        db: Session,
        budget: FarmBudget,
    ) -> FarmBudget:
        """Regenerate default items from template, removing non-custom items and recalculating totals."""
        if budget.status == "archived":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Archived budgets cannot be regenerated.",
            )

        # Remove existing non-custom items
        for item in list(budget.items):
            if not item.is_custom:
                db.delete(item)
        db.flush()

        templates = CropBudgetTemplateService.get_templates(db, crop_name=budget.crop_name)
        area = float(budget.cultivation_area_ha or 1.0)

        for tmpl in templates:
            scaled_qty = round(tmpl.default_quantity_per_ha * area, 2) if tmpl.calculation_basis == "per_ha" else float(tmpl.default_quantity_per_ha)
            item = BudgetItem(
                budget_id=budget.id,
                category=tmpl.category,
                item_name=tmpl.item_name,
                description=tmpl.description,
                quantity=scaled_qty,
                unit=tmpl.unit,
                unit_price=Decimal(str(tmpl.default_price_per_unit)),
                estimated_cost=Decimal(str(CostCalculatorService.calculate_item_cost(scaled_qty, float(tmpl.default_price_per_unit)))),
                is_custom=False,
                calculation_method="template_scaled",
                data_source="agronomy_template",
                confidence_status="verified",
            )
            db.add(item)

        CostCalculatorService.recalculate_budget_totals(budget)
        db.commit()
        db.refresh(budget)
        return budget
