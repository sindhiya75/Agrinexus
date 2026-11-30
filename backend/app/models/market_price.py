import uuid
from sqlalchemy import (
    Column,
    Date,
    DateTime,
    Numeric,
    String,
    func,
)
from app.db.session import Base


class MarketPriceObservation(Base):
    """Mandi/Market price observation reference data for crops and inputs in INR."""
    __tablename__ = "market_price_observations"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    crop_name = Column(String(100), nullable=False, index=True)
    variety = Column(String(100), nullable=True)
    market_mandi = Column(String(200), nullable=True)
    state_district = Column(String(200), nullable=True)

    price_min = Column(Numeric(12, 2), nullable=True)
    price_max = Column(Numeric(12, 2), nullable=True)
    price_modal = Column(Numeric(12, 2), nullable=False)
    unit = Column(String(30), nullable=False, default="quintal")  # quintal, kg, ton

    observation_date = Column(Date, nullable=False, default=func.current_date())
    data_source = Column(String(100), nullable=False, default="Agmarknet_Benchmark")
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
