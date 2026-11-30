from decimal import Decimal
from typing import Dict, List, Optional
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.farm_budget import FarmBudget
from app.models.budget_item import BudgetItem
from app.models.farm_expense import FarmExpense
from app.schemas.budget import (
    FarmExpenseCreate,
    FarmExpenseUpdate,
    CategorySpending,
)


class ExpenseTrackerService:
    """Service for recording, modifying, and computing variance for actual cultivation expenditures."""

    @staticmethod
    def add_expense(
        db: Session,
        budget: FarmBudget,
        user_id: str,
        req: FarmExpenseCreate,
    ) -> FarmExpense:
        """Record an actual cultivation expenditure tied to a farm budget."""
        # Validate budget item link if provided
        if req.budget_item_id:
            item = db.query(BudgetItem).filter(
                BudgetItem.id == req.budget_item_id,
                BudgetItem.budget_id == budget.id,
            ).first()
            if not item:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Specified budget item does not belong to this budget plan.",
                )

        total_amount = Decimal(str(req.quantity)) * Decimal(str(req.unit_price))

        expense = FarmExpense(
            budget_id=budget.id,
            budget_item_id=req.budget_item_id,
            user_id=user_id,
            category=req.category,
            item_name=req.item_name,
            expense_date=req.expense_date,
            quantity=req.quantity,
            unit=req.unit,
            unit_price=Decimal(str(req.unit_price)),
            total_amount=round(total_amount, 2),
            vendor_supplier=req.vendor_supplier,
            payment_mode=req.payment_mode or "cash",
            receipt_url=req.receipt_url,
            notes=req.notes,
        )
        db.add(expense)
        db.commit()
        db.refresh(expense)
        return expense

    @staticmethod
    def update_expense(
        db: Session,
        expense: FarmExpense,
        req: FarmExpenseUpdate,
    ) -> FarmExpense:
        """Update an existing actual expenditure record."""
        update_data = req.model_dump(exclude_unset=True)

        if "budget_item_id" in update_data and update_data["budget_item_id"]:
            item = db.query(BudgetItem).filter(
                BudgetItem.id == update_data["budget_item_id"],
                BudgetItem.budget_id == expense.budget_id,
            ).first()
            if not item:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Specified budget item does not belong to this budget plan.",
                )

        for field, val in update_data.items():
            if field in ("quantity", "unit_price"):
                setattr(expense, field, Decimal(str(val)) if val is not None else getattr(expense, field))
            else:
                setattr(expense, field, val)

        # Recalculate total amount
        expense.total_amount = round(Decimal(str(expense.quantity)) * Decimal(str(expense.unit_price)), 2)

        db.add(expense)
        db.commit()
        db.refresh(expense)
        return expense

    @staticmethod
    def delete_expense(db: Session, expense: FarmExpense) -> None:
        """Delete an actual expenditure record."""
        db.delete(expense)
        db.commit()

    @staticmethod
    def compute_category_spending(budget: FarmBudget) -> List[CategorySpending]:
        """Aggregate budgeted vs actual expenditures by category with variance calculations."""
        # Budgeted by category
        cat_budgeted: Dict[str, Decimal] = {}
        for it in budget.items:
            cat_budgeted[it.category] = cat_budgeted.get(it.category, Decimal("0.0")) + Decimal(str(it.estimated_cost))

        # Actual spent by category
        cat_actual: Dict[str, Decimal] = {}
        for exp in budget.expenses:
            cat_actual[exp.category] = cat_actual.get(exp.category, Decimal("0.0")) + Decimal(str(exp.total_amount))

        all_categories = sorted(list(set(list(cat_budgeted.keys()) + list(cat_actual.keys()))))
        results: List[CategorySpending] = []

        for cat in all_categories:
            b_val = cat_budgeted.get(cat, Decimal("0.0"))
            a_val = cat_actual.get(cat, Decimal("0.0"))
            var = b_val - a_val
            pct = (a_val / b_val * Decimal("100.0")) if b_val > 0 else (Decimal("100.0") if a_val > 0 else Decimal("0.0"))

            results.append(
                CategorySpending(
                    category=cat,
                    budgeted=float(round(b_val, 2)),
                    actual_spent=float(round(a_val, 2)),
                    variance=float(round(var, 2)),
                    percentage_spent=float(round(pct, 1)),
                )
            )

        return results
