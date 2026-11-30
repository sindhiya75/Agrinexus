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


class FarmBudget(Base):
    """Crop cultivation budget plan, tracking estimated vs approved investments and profit forecasts."""
    __tablename__ = "farm_budgets"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    farm_id = Column(String(36), ForeignKey("farms.id", ondelete="CASCADE"), nullable=False, index=True)
    field_id = Column(String(36), ForeignKey("fields.id", ondelete="CASCADE"), nullable=True, index=True)
    crop_id = Column(String(36), ForeignKey("crops.id", ondelete="CASCADE"), nullable=True, index=True)

    crop_name = Column(String(150), nullable=False, index=True)
    variety = Column(String(150), nullable=True)
    season = Column(String(50), nullable=False, default="Kharif")  # Kharif, Rabi, Zaid, Year-round
    cultivation_area_ha = Column(Float, nullable=False, default=1.0)
    sowing_date = Column(Date, nullable=True)
    harvest_date = Column(Date, nullable=True)
    currency = Column(String(10), nullable=False, default="INR")
    status = Column(String(30), nullable=False, default="draft", index=True)  # draft, approved, archived
    approved_at = Column(DateTime(timezone=True), nullable=True)

    # Cost summaries (Stored with Numeric for precise currency calculation)
    total_estimated_cost = Column(Numeric(12, 2), nullable=False, default=0.0)
    approved_total_budget = Column(Numeric(12, 2), nullable=False, default=0.0)

    # Yield & Revenue Forecasting
    expected_yield_per_ha = Column(Float, nullable=True)
    expected_total_yield = Column(Float, nullable=True)
    yield_unit = Column(String(30), nullable=False, default="quintal")  # kg, quintal, ton
    expected_price_per_unit = Column(Numeric(12, 2), nullable=True)
    expected_revenue = Column(Numeric(12, 2), nullable=True)
    expected_profit = Column(Numeric(12, 2), nullable=True)
    break_even_price = Column(Numeric(12, 2), nullable=True)
    roi_percentage = Column(Float, nullable=True)

    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)

    # Relationships
    user = relationship("User", backref="user_budgets")
    farm = relationship("Farm", backref="farm_budgets")
    field = relationship("Field", backref="field_budgets")
    crop = relationship("Crop", backref="crop_budgets")
    items = relationship(
        "BudgetItem",
        back_populates="budget",
        cascade="all, delete-orphan",
        order_by="BudgetItem.created_at",
    )
    expenses = relationship(
        "FarmExpense",
        back_populates="budget",
        cascade="all, delete-orphan",
        order_by="FarmExpense.expense_date.desc()",
    )
    harvests = relationship(
        "HarvestRecord",
        back_populates="budget",
        cascade="all, delete-orphan",
        order_by="HarvestRecord.harvest_date.desc()",
    )
    revisions = relationship(
        "BudgetRevision",
        back_populates="budget",
        cascade="all, delete-orphan",
        order_by="BudgetRevision.revision_number.desc()",
    )
