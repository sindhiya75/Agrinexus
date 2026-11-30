import uuid
from sqlalchemy import (
    Column,
    DateTime,
    ForeignKey,
    Integer,
    JSON,
    String,
    func,
)
from sqlalchemy.orm import relationship
from app.db.session import Base


class BudgetRevision(Base):
    """Historical snapshot of an approved budget and its line items at the time of approval/revision."""
    __tablename__ = "budget_revisions"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    budget_id = Column(String(36), ForeignKey("farm_budgets.id", ondelete="CASCADE"), nullable=False, index=True)

    revision_number = Column(Integer, nullable=False, default=1)
    change_summary = Column(String(255), nullable=True)
    snapshot_data = Column(JSON, nullable=False)  # Complete JSON representation of budget + all items

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    # Relationships
    budget = relationship("FarmBudget", back_populates="revisions")
