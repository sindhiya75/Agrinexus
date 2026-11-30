from decimal import Decimal
from typing import List, Optional
from sqlalchemy.orm import Session

from app.models.farm_budget import FarmBudget
from app.models.harvest_record import HarvestRecord
from app.schemas.budget import (
    HarvestRecordCreate,
    HarvestRecordUpdate,
)


class HarvestService:
    """Service for recording multiple harvest batches, sales income, and final actual crop P&L."""

    @staticmethod
    def record_harvest(
        db: Session,
        budget: FarmBudget,
        user_id: str,
        req: HarvestRecordCreate,
    ) -> HarvestRecord:
        """Log a harvest batch, selling price, and transportation/handling costs."""
        qty = Decimal(str(req.quantity))
        price = Decimal(str(req.selling_price_per_unit))
        gross = qty * price
        trans = Decimal(str(req.transportation_cost or 0.0))
        other = Decimal(str(req.other_expenses or 0.0))
        net = gross - trans - other

        record = HarvestRecord(
            budget_id=budget.id,
            user_id=user_id,
            harvest_date=req.harvest_date,
            crop_name=req.crop_name,
            field_name=req.field_name or (budget.field.name if budget.field else None),
            quantity=req.quantity,
            unit=req.unit,
            selling_price_per_unit=price,
            gross_revenue=round(gross, 2),
            buyer_market=req.buyer_market,
            transportation_cost=round(trans, 2),
            other_expenses=round(other, 2),
            net_revenue=round(net, 2),
            notes=req.notes,
        )
        db.add(record)
        db.commit()
        db.refresh(record)
        return record

    @staticmethod
    def update_harvest(
        db: Session,
        record: HarvestRecord,
        req: HarvestRecordUpdate,
    ) -> HarvestRecord:
        """Update an existing harvest sales record and recompute net revenue."""
        update_data = req.model_dump(exclude_unset=True)
        for field, val in update_data.items():
            if field in ("quantity", "selling_price_per_unit", "transportation_cost", "other_expenses"):
                setattr(record, field, Decimal(str(val)) if val is not None else getattr(record, field))
            else:
                setattr(record, field, val)

        qty = Decimal(str(record.quantity))
        price = Decimal(str(record.selling_price_per_unit))
        gross = qty * price
        trans = Decimal(str(record.transportation_cost or 0.0))
        other = Decimal(str(record.other_expenses or 0.0))
        record.gross_revenue = round(gross, 2)
        record.net_revenue = round(gross - trans - other, 2)

        db.add(record)
        db.commit()
        db.refresh(record)
        return record

    @staticmethod
    def delete_harvest(db: Session, record: HarvestRecord) -> None:
        """Delete a harvest sales record."""
        db.delete(record)
        db.commit()
