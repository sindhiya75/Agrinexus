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


class HarvestRecord(Base):
    """Harvest production and sales revenue record for a crop cultivation cycle."""
    __tablename__ = "harvest_records"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    budget_id = Column(String(36), ForeignKey("farm_budgets.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)

    harvest_date = Column(Date, nullable=False, index=True)
    crop_name = Column(String(150), nullable=False)
    field_name = Column(String(200), nullable=True)

    quantity = Column(Float, nullable=False)
    unit = Column(String(30), nullable=False, default="quintal")  # kg, quintal, ton
    selling_price_per_unit = Column(Numeric(12, 2), nullable=False)
    gross_revenue = Column(Numeric(12, 2), nullable=False)

    buyer_market = Column(String(200), nullable=True)
    transportation_cost = Column(Numeric(12, 2), nullable=False, default=0.0)
    other_expenses = Column(Numeric(12, 2), nullable=False, default=0.0)
    net_revenue = Column(Numeric(12, 2), nullable=False)  # gross_revenue - transportation_cost - other_expenses

    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)

    # Relationships
    budget = relationship("FarmBudget", back_populates="harvests")
    user = relationship("User")
