from typing import Any, Dict, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_active_user
from app.models.user import User
from app.models.farm import Farm
from app.models.field import Field
from app.schemas.farm import FarmResponse
from app.schemas.field import FieldResponse
from app.schemas.gis import (
    PolygonAreaRequest,
    PolygonAreaResponse,
    WaterIntelligenceRequest,
    WaterIntelligenceResponse,
    SaveBoundaryRequest,
    LocationSearchResult,
    ElevationProfileResponse,
    StreetViewAvailabilityResponse,
    GeometryValidationResult,
)
from app.services.gis_service import GISService
from app.services.india_location_service import IndiaLocationService

router = APIRouter()


@router.get(
    "/search-locations",
    response_model=List[LocationSearchResult],
    summary="Nationwide India Location Search & Autocomplete",
    description="Search state, district, taluk, village, city, PIN code, or GPS lat/lng coordinates across India.",
)
def search_locations(
    query: str = Query(..., min_length=1, description="Location search query (e.g. Coimbatore, Mandya, 641001, 11.0168,76.9558)"),
    limit: int = Query(10, ge=1, le=50),
):
    """Nationwide location lookup, PIN code resolution, and GPS coordinate parsing."""
    results = IndiaLocationService.search_locations(query, limit=limit)
    return results


@router.post(
    "/validate-boundary",
    response_model=GeometryValidationResult,
    summary="Validate Polygon Boundary Geometry",
    description="Checks for self-intersections, minimum vertices, closure, duplicate vertices, and geometric validity.",
)
def validate_polygon_boundary(payload: PolygonAreaRequest):
    """Validate boundary polygon geometry without saving."""
    return GISService.validate_boundary_geometry(payload.boundary_geojson)


@router.post(
    "/calculate-area",
    response_model=PolygonAreaResponse,
    summary="Calculate Geodesic Area and Boundary Metrics",
    description="Calculates spherical area (hectares, acres, m²), centroid, perimeter, and bounding box from GeoJSON Polygon.",
)
def calculate_polygon_area(payload: PolygonAreaRequest):
    """Compute exact geodesic area and boundary metrics from a GeoJSON polygon."""
    try:
        metrics = GISService.analyze_polygon_geometry(payload.boundary_geojson)
        return metrics
    except ValueError as val_err:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(val_err),
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to calculate polygon area: {exc}",
        )


@router.get(
    "/elevation-profile",
    response_model=ElevationProfileResponse,
    summary="Calculate Elevation Transect Profile",
    description="Calculates elevation profile, slope gradient, and terrain undulations along a field transect line.",
)
def get_elevation_profile(
    start_lat: float = Query(..., ge=-90, le=90),
    start_lon: float = Query(..., ge=-180, le=180),
    end_lat: float = Query(..., ge=-90, le=90),
    end_lon: float = Query(..., ge=-180, le=180),
    steps: int = Query(15, ge=5, le=50),
):
    """Get elevation profile along a transect line."""
    return GISService.calculate_elevation_profile(start_lat, start_lon, end_lat, end_lon, steps=steps)


@router.get(
    "/street-view-availability",
    response_model=StreetViewAvailabilityResponse,
    summary="Check Street-Level Imagery Coverage",
    description="Inspects availability of street-level roadside panoramic imagery for field coordinates.",
)
def check_street_view_availability(
    latitude: float = Query(..., ge=-90, le=90),
    longitude: float = Query(..., ge=-180, le=180),
):
    """Assess available street-level imagery coverage for agricultural location."""
    return GISService.check_street_view_availability(latitude, longitude)


@router.post(
    "/water-intelligence",
    response_model=WaterIntelligenceResponse,
    summary="Analyze Nearby Water Resources and Hydrological Proximity",
    description="Identifies rivers, canals, reservoirs, and lakes within search radius and evaluates accessibility.",
)
async def analyze_water_resources(payload: WaterIntelligenceRequest):
    """Retrieve nearby surface water resources and evaluate agricultural water accessibility."""
    results = await GISService.fetch_nearby_water_resources(
        latitude=payload.latitude,
        longitude=payload.longitude,
        radius_meters=payload.radius_meters or 10000,
    )
    return results


@router.put(
    "/farms/{farm_id}/boundary",
    response_model=FarmResponse,
    summary="Save Farm Polygon Boundary",
    description="Saves GeoJSON boundary to farm, automatically recalculating area and GPS centroid.",
)
def save_farm_boundary(
    farm_id: str,
    payload: SaveBoundaryRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Attach a spatial boundary to a farm and compute its land area."""
    farm = db.query(Farm).filter(Farm.id == farm_id, Farm.user_id == current_user.id).first()
    if not farm:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Farm not found or you do not have permission to modify it.",
        )

    try:
        metrics = GISService.analyze_polygon_geometry(payload.boundary_geojson)
    except ValueError as val_err:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Invalid boundary polygon: {val_err}",
        )

    farm.boundary_geojson = payload.boundary_geojson
    farm.total_area_hectares = metrics["area_hectares"]
    farm.latitude = metrics["centroid"]["latitude"]
    farm.longitude = metrics["centroid"]["longitude"]

    db.add(farm)
    db.commit()
    db.refresh(farm)

    field_count = db.query(Field).filter(Field.farm_id == farm.id).count()
    resp = FarmResponse.model_validate(farm)
    resp.field_count = field_count
    return resp


@router.put(
    "/fields/{field_id}/boundary",
    response_model=FieldResponse,
    summary="Save Field Polygon Boundary",
    description="Saves GeoJSON boundary to a sub-field and updates its area.",
)
def save_field_boundary(
    field_id: str,
    payload: SaveBoundaryRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Attach a spatial boundary to a field and compute its land area."""
    field = (
        db.query(Field)
        .join(Farm, Field.farm_id == Farm.id)
        .filter(Field.id == field_id, Farm.user_id == current_user.id)
        .first()
    )
    if not field:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Field not found or you do not have permission to modify it.",
        )

    try:
        metrics = GISService.analyze_polygon_geometry(payload.boundary_geojson)
    except ValueError as val_err:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Invalid boundary polygon: {val_err}",
        )

    field.boundary_geojson = payload.boundary_geojson
    field.area_hectares = metrics["area_hectares"]

    db.add(field)
    db.commit()
    db.refresh(field)
    return field


@router.get(
    "/farms/{farm_id}/water-intelligence",
    response_model=WaterIntelligenceResponse,
    summary="Water Resource Intelligence for Farm",
)
async def get_farm_water_intelligence(
    farm_id: str,
    radius_meters: int = 10000,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Run hydrological water proximity intelligence directly on a saved farm's location."""
    farm = db.query(Farm).filter(Farm.id == farm_id, Farm.user_id == current_user.id).first()
    if not farm:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Farm not found or you do not have permission to access it.",
        )

    if not farm.latitude or not farm.longitude:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Farm does not have GPS coordinates or boundary defined. Please set a location first.",
        )

    return await GISService.fetch_nearby_water_resources(
        latitude=farm.latitude,
        longitude=farm.longitude,
        radius_meters=radius_meters,
    )
