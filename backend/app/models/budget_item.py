import uuid
from sqlalchemy import (
    Boolean,
    Column,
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


class BudgetItem(Base):
    """Specific line item within a cultivation budget across 8 key agronomic categories."""
    __tablename__ = "budget_items"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    budget_id = Column(String(36), ForeignKey("farm_budgets.id", ondelete="CASCADE"), nullable=False, index=True)

    category = Column(String(50), nullable=False, index=True)
    # Categories:
    # 'land_preparation', 'seeds_planting', 'fertilizers_soil', 'irrigation_water',
    # 'crop_protection', 'labour', 'machinery_equipment', 'other'

    item_name = Column(String(200), nullable=False, index=True)
    description = Column(Text, nullable=True)

    quantity = Column(Float, nullable=False, default=1.0)
    unit = Column(String(50), nullable=False, default="units")  # kg, bags, hours, days, litres, visits
    unit_price = Column(Numeric(12, 2), nullable=False, default=0.0)
    estimated_cost = Column(Numeric(12, 2), nullable=False, default=0.0)

    is_custom = Column(Boolean, nullable=False, default=False)
    calculation_method = Column(String(100), nullable=True)  # template_scaled, soil_adjusted, manual_custom
    data_source = Column(String(100), nullable=True)  # agronomy_template, market_mandi, farmer_manual
    confidence_status = Column(String(50), nullable=False, default="verified")  # verified, estimated, manual_entry, unavailable

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)

    # Relationships
    budget = relationship("FarmBudget", back_populates="items")
    expenses = relationship("FarmExpense", back_populates="budget_item")
