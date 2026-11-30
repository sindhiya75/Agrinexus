from decimal import Decimal
from typing import Dict, List
from app.models.farm_budget import FarmBudget
from app.schemas.budget import (
    AIFinancialInsightsResponse,
    FinancialCostDriver,
    CostReductionTip,
)


class BudgetAssistantService:
    """Deterministic AI financial reasoning engine for cost drivers, risk analysis, and savings advice."""

    @staticmethod
    def generate_financial_insights(budget: FarmBudget) -> AIFinancialInsightsResponse:
        total_budget = float(budget.approved_total_budget or budget.total_estimated_cost or 0.0)
        total_spent = sum(float(e.total_amount) for e in budget.expenses)
        expected_rev = float(budget.expected_revenue or 0.0)
        expected_profit = float(budget.expected_profit or 0.0)
        be_price = float(budget.break_even_price or 0.0)
        current_price = float(budget.expected_price_per_unit or 0.0)

        # 1. Investment Health Status
        if total_budget == 0.0:
            health = "moderate_risk"
            exec_summary = "Cultivation budget is currently zero or uninitialized. Add expense items to evaluate investment health."
        elif total_spent > total_budget:
            health = "high_risk"
            overrun = total_spent - total_budget
            exec_summary = (
                f"Attention: Actual spending (₹{total_spent:,.2f}) has exceeded your approved budget (₹{total_budget:,.2f}) "
                f"by ₹{overrun:,.2f} ({((overrun / total_budget) * 100):.1f}% over budget). Immediate cost containment is recommended."
            )
        elif total_spent >= (total_budget * 0.85):
            health = "moderate_risk"
            exec_summary = (
                f"Your cultivation expenditure is approaching the approved ceiling: ₹{total_spent:,.2f} spent out of ₹{total_budget:,.2f} "
                f"({((total_spent / total_budget) * 100):.1f}% utilized). Review remaining operations before harvest."
            )
        else:
            health = "on_track"
            exec_summary = (
                f"Your {budget.crop_name} cultivation budget is well on track. ₹{total_spent:,.2f} spent of ₹{total_budget:,.2f} "
                f"approved ({((total_spent / total_budget) * 100) if total_budget > 0 else 0.0:.1f}% utilized) with ₹{expected_profit:,.2f} projected profit."
            )

        # 2. Identify Top Cost Drivers
        cost_drivers: List[FinancialCostDriver] = []
        sorted_items = sorted(budget.items, key=lambda x: float(x.estimated_cost), reverse=True)

        for it in sorted_items[:4]:  # Top 4 largest budget items
            it_cost = float(it.estimated_cost)
            pct = (it_cost / total_budget * 100.0) if total_budget > 0 else 0.0
            if pct >= 20.0:
                assessment = "Major expenditure block. Requires close vendor price negotiation or mechanical efficiency."
            elif pct >= 12.0:
                assessment = "Significant component. Ensure timely application to avoid wastage."
            else:
                assessment = "Standard operating requirement within normal agronomic thresholds."

            cost_drivers.append(
                FinancialCostDriver(
                    category=it.category,
                    item_name=it.item_name,
                    amount=round(it_cost, 2),
                    percentage_of_budget=round(pct, 1),
                    assessment=assessment,
                )
            )

        # 3. Price Sensitivity Analysis
        if current_price > 0 and be_price > 0:
            price_buffer = current_price - be_price
            buffer_pct = (price_buffer / current_price) * 100.0
            if price_buffer > 0:
                price_sensitivity = (
                    f"At current expectations, your break-even selling price is ₹{be_price:,.2f}/{budget.yield_unit}. "
                    f"You have a ₹{price_buffer:,.2f}/{budget.yield_unit} safety buffer ({buffer_pct:.1f}% price cushion) "
                    f"against adverse mandi price drops before the crop incurs a financial loss."
                )
            else:
                price_sensitivity = (
                    f"Warning: Your break-even price (₹{be_price:,.2f}/{budget.yield_unit}) is higher than your expected market price "
                    f"(₹{current_price:,.2f}/{budget.yield_unit}). Cultivation will operate at a deficit unless yield is boosted or expenses trimmed."
                )
        else:
            price_sensitivity = "Enter expected yield and market price to calculate price sensitivity and break-even thresholds."

        # 4. Actionable Cost Reduction Tips
        cost_tips: List[CostReductionTip] = []
        categories_present = set(it.category for it in budget.items)

        if "fertilizers_soil" in categories_present:
            cost_tips.append(
                CostReductionTip(
                    category="fertilizers_soil",
                    tip="Apply split nitrogen doses based on leaf color chart (LCC) and combine neem-coated urea to reduce volatilization losses by 15-20%.",
                    potential_savings="₹1,200 - ₹2,500 / ha",
                )
            )

        if "machinery_equipment" in categories_present or "labour" in categories_present:
            cost_tips.append(
                CostReductionTip(
                    category="machinery_equipment",
                    tip="Schedule group custom-hiring center (CHC) machinery with neighboring farms to negotiate lower hourly tractor and harvester rates.",
                    potential_savings="₹1,500 - ₹3,000 / ha",
                )
            )

        if "irrigation_water" in categories_present:
            cost_tips.append(
                CostReductionTip(
                    category="irrigation_water",
                    tip="Leverage soil moisture sensors and weather forecasts to avoid unnecessary pumping runs ahead of scheduled rainfall events.",
                    potential_savings="₹800 - ₹1,800 / ha",
                )
            )

        if "crop_protection" in categories_present:
            cost_tips.append(
                CostReductionTip(
                    category="crop_protection",
                    tip="Deploy pheromone traps and neem-based bio-pesticides early to keep insect populations below Economic Threshold Level (ETL) before chemical spraying.",
                    potential_savings="₹1,000 - ₹2,000 / ha",
                )
            )

        roi_commentary = (
            f"Projected Return on Investment (ROI) is {budget.roi_percentage:.1f}%. "
            f"For every ₹1,000 invested in {budget.crop_name} cultivation, you are forecast to generate ₹{((expected_rev / total_budget) * 1000) if total_budget > 0 else 0:.0f} in gross income."
        )

        return AIFinancialInsightsResponse(
            budget_id=budget.id,
            crop_name=budget.crop_name,
            executive_summary=exec_summary,
            investment_health=health,
            top_cost_drivers=cost_drivers,
            price_sensitivity_analysis=price_sensitivity,
            cost_reduction_suggestions=cost_tips,
            projected_roi_commentary=roi_commentary,
        )
