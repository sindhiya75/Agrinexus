from decimal import Decimal
from typing import List, Optional
from app.models.farm_budget import FarmBudget
from app.schemas.budget import (
    ScenarioAnalysisResponse,
    ScenarioDetail,
)


class ScenarioAnalyzerService:
    """Computes configurable Low, Base, and High financial cultivation scenarios."""

    @staticmethod
    def analyze_scenarios(
        budget: FarmBudget,
        yield_variation_pct: float = 20.0,
        price_variation_pct: float = 15.0,
        cost_overrun_pct: float = 10.0,
    ) -> ScenarioAnalysisResponse:
        """
        Generate 3 deterministic financial scenarios:
        1. Low Scenario: -yield%, -price%, +cost%
        2. Base Scenario: planned targets
        3. High Scenario: +yield%, +price%, planned cost
        """
        base_yield = float(budget.expected_total_yield or 0.0)
        base_price = float(budget.expected_price_per_unit or 0.0)
        base_cost = float(budget.approved_total_budget or budget.total_estimated_cost or 0.0)

        # 1. Low Scenario (Conservative / Stress Test)
        low_yield = max(0.0, base_yield * (1.0 - (yield_variation_pct / 100.0)))
        low_price = max(0.0, base_price * (1.0 - (price_variation_pct / 100.0)))
        low_cost = base_cost * (1.0 + (cost_overrun_pct / 100.0))
        low_revenue = low_yield * low_price
        low_profit = low_revenue - low_cost
        low_be = (low_cost / low_yield) if low_yield > 0 else 0.0
        low_roi = (low_profit / low_cost * 100.0) if low_cost > 0 else 0.0

        low_detail = ScenarioDetail(
            name="Low (Pessimistic)",
            description=f"-{yield_variation_pct:.0f}% yield loss, -{price_variation_pct:.0f}% mandi price dip, +{cost_overrun_pct:.0f}% input cost inflation",
            yield_total=round(low_yield, 2),
            selling_price_per_unit=round(low_price, 2),
            total_expenses=round(low_cost, 2),
            gross_revenue=round(low_revenue, 2),
            net_profit=round(low_profit, 2),
            break_even_price=round(low_be, 2),
            roi_percentage=round(low_roi, 2),
        )

        # 2. Base Scenario (Planned)
        base_rev = base_yield * base_price
        base_profit = base_rev - base_cost
        base_be = (base_cost / base_yield) if base_yield > 0 else 0.0
        base_roi = (base_profit / base_cost * 100.0) if base_cost > 0 else 0.0

        base_detail = ScenarioDetail(
            name="Base (Target Plan)",
            description="Planned cultivation target at expected yield and current benchmark modal price",
            yield_total=round(base_yield, 2),
            selling_price_per_unit=round(base_price, 2),
            total_expenses=round(base_cost, 2),
            gross_revenue=round(base_rev, 2),
            net_profit=round(base_profit, 2),
            break_even_price=round(base_be, 2),
            roi_percentage=round(base_roi, 2),
        )

        # 3. High Scenario (Optimistic)
        high_yield = base_yield * (1.0 + (yield_variation_pct / 100.0))
        high_price = base_price * (1.0 + (price_variation_pct / 100.0))
        high_cost = base_cost  # Standard planned cost
        high_revenue = high_yield * high_price
        high_profit = high_revenue - high_cost
        high_be = (high_cost / high_yield) if high_yield > 0 else 0.0
        high_roi = (high_profit / high_cost * 100.0) if high_cost > 0 else 0.0

        high_detail = ScenarioDetail(
            name="High (Optimistic)",
            description=f"+{yield_variation_pct:.0f}% bumper harvest yield, +{price_variation_pct:.0f}% premium market realization",
            yield_total=round(high_yield, 2),
            selling_price_per_unit=round(high_price, 2),
            total_expenses=round(high_cost, 2),
            gross_revenue=round(high_revenue, 2),
            net_profit=round(high_profit, 2),
            break_even_price=round(high_be, 2),
            roi_percentage=round(high_roi, 2),
        )

        return ScenarioAnalysisResponse(
            budget_id=budget.id,
            crop_name=budget.crop_name,
            cultivation_area_ha=float(budget.cultivation_area_ha or 1.0),
            yield_unit=budget.yield_unit,
            currency=budget.currency,
            base_budget=round(base_cost, 2),
            scenarios=[low_detail, base_detail, high_detail],
        )
