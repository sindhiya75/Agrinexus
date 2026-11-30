import uuid
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    Numeric,
    String,
    Text,
    func,
)
from app.db.session import Base


class CropBudgetTemplate(Base):
    """Agronomic cultivation benchmark template item used to auto-generate baseline budgets per hectare."""
    __tablename__ = "crop_budget_templates"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    crop_name = Column(String(100), nullable=False, index=True)  # Rice, Wheat, Maize, Tomato, Cotton, Sugarcane, General
    variety = Column(String(100), nullable=True)
    category = Column(String(50), nullable=False, index=True)
    item_name = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)

    default_quantity_per_ha = Column(Float, nullable=False, default=1.0)
    unit = Column(String(50), nullable=False)
    default_price_per_unit = Column(Numeric(12, 2), nullable=False, default=0.0)
    calculation_basis = Column(String(100), nullable=False, default="per_ha")  # per_ha, per_season, fixed
    is_active = Column(Boolean, nullable=False, default=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
