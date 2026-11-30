import uuid
from sqlalchemy import (
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Numeric,
    String,
    Text,
    func,
)
from sqlalchemy.orm import relationship
from app.db.session import Base


class FarmExpense(Base):
    """Actual cultivation expense ledger record tied to an approved or active farm budget."""
    __tablename__ = "farm_expenses"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    budget_id = Column(String(36), ForeignKey("farm_budgets.id", ondelete="CASCADE"), nullable=False, index=True)
    budget_item_id = Column(String(36), ForeignKey("budget_items.id", ondelete="SET NULL"), nullable=True, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)

    category = Column(String(50), nullable=False, index=True)
    item_name = Column(String(200), nullable=False)
    expense_date = Column(Date, nullable=False, index=True)

    quantity = Column(Float, nullable=False, default=1.0)
    unit = Column(String(50), nullable=False, default="units")
    unit_price = Column(Numeric(12, 2), nullable=False, default=0.0)
    total_amount = Column(Numeric(12, 2), nullable=False, default=0.0)

    vendor_supplier = Column(String(200), nullable=True)
    payment_mode = Column(String(50), nullable=True, default="cash")  # cash, upi, bank_transfer, credit
    receipt_url = Column(String(500), nullable=True)
    notes = Column(Text, nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)

    # Relationships
    budget = relationship("FarmBudget", back_populates="expenses")
    budget_item = relationship("BudgetItem", back_populates="expenses")
    user = relationship("User")
