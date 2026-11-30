"""
Comprehensive context loader for Farm, Field, Crops, Tasks, Budgets, and Environmental Telemetry.
Enforces user ownership, authorization, and ensures the AI Mentor grounds its reasoning in actual data.
"""
from typing import Dict, Any, Optional, List
import logging
from sqlalchemy.orm import Session

from app.models.user import User
from app.models.farm import Farm
from app.models.field import Field
from app.models.crop import Crop
from app.models.task import Task
from app.models.farm_budget import FarmBudget

logger = logging.getLogger(__name__)


def retrieve_farm_and_field_context(
    farm_id: Optional[str],
    field_id: Optional[str],
    current_user: Optional[User],
    db: Session,
) -> Dict[str, Any]:
    """
    Retrieve farm holding, selected sub-field, active crops, upcoming scheduled tasks,
    and budget plans for grounding the AI Mentor's advice.
    """
    context: Dict[str, Any] = {
        "has_farm": False,
        "farm_id": None,
        "farm_name": None,
        "location_name": None,
        "latitude": None,
        "longitude": None,
        "total_area_ha": None,
        "has_boundary": False,
        "selected_field": None,
        "all_fields": [],
        "active_crops": [],
        "upcoming_tasks": [],
        "budget_summary": None,
        "user_authorized": False,
    }

    if not farm_id:
        return context

    # 1. Fetch Farm
    query = db.query(Farm).filter(Farm.id == farm_id)
    if current_user:
        query = query.filter(Farm.user_id == current_user.id)
    farm = query.first()

    if not farm:
        # Check if the farm belongs to another user (unauthorized access)
        other_farm = db.query(Farm).filter(Farm.id == farm_id).first()
        if other_farm and current_user and other_farm.user_id != current_user.id:
            logger.warning(f"Farm {farm_id} user unauthorized (belongs to another account).")
            context["error"] = "Unauthorized access: You do not have permission to inspect or manage this farm."
            return context

        logger.warning(f"Farm {farm_id} not found.")
        context["error"] = f"Farm '{farm_id}' was not found."
        return context

    context["has_farm"] = True
    context["user_authorized"] = True
    context["farm_id"] = farm.id
    context["farm_name"] = farm.name
    context["location_name"] = farm.location_name
    context["latitude"] = farm.latitude
    context["longitude"] = farm.longitude
    context["total_area_ha"] = farm.total_area_hectares
    context["has_boundary"] = bool(farm.boundary_geojson)

    # 2. Sub-fields and Crops
    fields_list = []
    selected_fld_info = None

    for fld in farm.fields:
        crops_in_field = [
            {
                "id": c.id,
                "name": c.name,
                "variety": c.variety,
                "status": c.status,
                "planting_date": str(c.planting_date) if c.planting_date else None,
                "expected_harvest_date": str(c.expected_harvest_date) if c.expected_harvest_date else None,
            }
            for c in fld.crops
        ]
        fld_dict = {
            "id": fld.id,
            "name": fld.name,
            "field_type": fld.field_type,
            "area_ha": fld.area_hectares,
            "soil_type": fld.soil_type,
            "crops": crops_in_field,
            "has_boundary": bool(fld.boundary_geojson),
        }
        fields_list.append(fld_dict)

        if field_id and fld.id == field_id:
            selected_fld_info = fld_dict

    context["all_fields"] = fields_list
    context["selected_field"] = selected_fld_info

    # Collect all active crops across farm
    all_crops = []
    for f in fields_list:
        all_crops.extend(f["crops"])
    context["active_crops"] = all_crops

    # 3. Upcoming Scheduled Tasks from Smart Calendar
    tasks_query = (
        db.query(Task)
        .filter(Task.farm_id == farm.id, Task.completed == False)
        .order_by(Task.created_at.desc())
        .limit(6)
    )
    if field_id:
        tasks_query = tasks_query.filter((Task.field_id == field_id) | (Task.field_id == None))
    
    tasks = tasks_query.all()
    context["upcoming_tasks"] = [
        {
            "id": t.id,
            "title": t.title,
            "category": t.category,
            "priority": t.priority,
            "due_date": t.due_date,
            "is_weather_sensitive": t.is_weather_sensitive,
        }
        for t in tasks
    ]

    # 4. Cultivation Budget Summary if available
    budget_query = (
        db.query(FarmBudget)
        .filter(FarmBudget.farm_id == farm.id)
        .order_by(FarmBudget.created_at.desc())
        .first()
    )
    if budget_query:
        context["budget_summary"] = {
            "crop_name": budget_query.crop_name,
            "season": budget_query.season,
            "area_ha": budget_query.cultivation_area_ha,
            "total_estimated_cost": float(budget_query.total_estimated_cost or 0.0),
            "approved_budget": float(budget_query.approved_total_budget or 0.0),
            "currency": budget_query.currency,
            "status": budget_query.status,
        }

    return context
