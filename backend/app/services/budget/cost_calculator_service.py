from decimal import Decimal
from typing import List, Optional
from app.models.farm_budget import FarmBudget
from app.models.budget_item import BudgetItem


class CostCalculatorService:
    """Deterministic mathematical engine for budget cost, revenue, break-even, and ROI calculations."""

    @staticmethod
    def calculate_item_cost(quantity: float, unit_price: float) -> float:
        """Item Cost = Quantity x Unit Price."""
        qty_dec = Decimal(str(max(0.0, quantity)))
        price_dec = Decimal(str(max(0.0, unit_price)))
        cost = qty_dec * price_dec
        return float(round(cost, 2))

    @staticmethod
    def recalculate_budget_totals(budget: FarmBudget) -> None:
        """
        Recalculate all estimated and approved totals, expected yield, revenue, break-even price, and ROI.
        Safely handles zero and missing values without misleading division by zero.
        """
        # 1. Total Estimated Item Costs
        total_items_cost = Decimal("0.0")
        for item in budget.items:
            item_cost = Decimal(str(item.quantity)) * Decimal(str(item.unit_price))
            item.estimated_cost = round(item_cost, 2)
            total_items_cost += item.estimated_cost

        budget.total_estimated_cost = round(total_items_cost, 2)

        # In draft mode, approved budget tracks total estimated cost until farmer locks it
        if budget.status == "draft" or not budget.approved_total_budget:
            budget.approved_total_budget = budget.total_estimated_cost

        # 2. Yield Calculations
        area = Decimal(str(budget.cultivation_area_ha or 1.0))
        yield_per_ha = Decimal(str(budget.expected_yield_per_ha or 0.0))
        total_yield = yield_per_ha * area
        budget.expected_total_yield = float(round(total_yield, 2))

        # 3. Revenue Calculations
        unit_price = Decimal(str(budget.expected_price_per_unit or 0.0))
        expected_rev = total_yield * unit_price
        budget.expected_revenue = round(expected_rev, 2)

        # 4. Profit & Break-Even
        appr_budget = Decimal(str(budget.approved_total_budget or budget.total_estimated_cost or 0.0))
        expected_prof = expected_rev - appr_budget
        budget.expected_profit = round(expected_prof, 2)

        # Break-Even Selling Price = Approved Budget / Expected Total Yield
        if total_yield > 0:
            be_price = appr_budget / total_yield
            budget.break_even_price = round(be_price, 2)
        else:
            budget.break_even_price = None

        # ROI % = (Expected Profit / Approved Budget) * 100
        if appr_budget > 0:
            roi = (expected_prof / appr_budget) * Decimal("100.0")
            budget.roi_percentage = float(round(roi, 2))
        else:
            budget.roi_percentage = 0.0
