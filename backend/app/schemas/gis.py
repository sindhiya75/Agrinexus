from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field, ConfigDict


class CentroidCoordinates(BaseModel):
    latitude: float
    longitude: float


class BoundingBox(BaseModel):
    min_longitude: float
    min_latitude: float
    max_longitude: float
    max_latitude: float


class PolygonAreaRequest(BaseModel):
    boundary_geojson: Dict[str, Any] = Field(..., description="GeoJSON Polygon or MultiPolygon object")


class GeometryValidationIssue(BaseModel):
    code: str
    message: str
    severity: str  # "error", "warning", "info"


class GeometryValidationResult(BaseModel):
    is_valid: bool
    issues: List[GeometryValidationIssue] = []
    vertex_count: int
    has_self_intersections: bool = False
    has_duplicate_vertices: bool = False
    is_closed: bool = True
    min_area_valid: bool = True


class PolygonAreaResponse(BaseModel):
    area_sq_meters: float
    area_hectares: float
    area_acres: float
    perimeter_meters: float
    perimeter_km: float
    centroid: CentroidCoordinates
    bounding_box: BoundingBox
    geometry_type: str
    vertex_count: int = 0
    validation: Optional[GeometryValidationResult] = None

    model_config = ConfigDict(from_attributes=True)


class WaterIntelligenceRequest(BaseModel):
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    radius_meters: Optional[int] = Field(10000, ge=500, le=50000)


class WaterBodyFeature(BaseModel):
    name: str
    type: str
    distance_meters: float
    distance_km: float
    coordinates: CentroidCoordinates
    osm_id: Optional[int] = None


class WaterAccessibilityInfo(BaseModel):
    rating: str
    summary: str
    closest_feature: Optional[WaterBodyFeature] = None


class WaterAvailabilityInfo(BaseModel):
    summary: str
    disclaimer: str


class WaterRequirementInfo(BaseModel):
    general_baseline_mm: str
    recommendation: str


class WaterIntelligenceResponse(BaseModel):
    farm_coordinates: CentroidCoordinates
    search_radius_meters: int
    data_source: str
    water_bodies_found_count: int
    water_bodies: List[WaterBodyFeature]
    water_accessibility: WaterAccessibilityInfo
    water_availability: WaterAvailabilityInfo
    water_requirement_guidance: WaterRequirementInfo

    model_config = ConfigDict(from_attributes=True)


class SaveBoundaryRequest(BaseModel):
    boundary_geojson: Dict[str, Any] = Field(..., description="Valid GeoJSON Polygon for the farm/field")


class LocationSearchResult(BaseModel):
    place_id: str
    display_name: str
    name: str
    category: str  # state, district, taluk, village, city, pincode, coordinates
    state: Optional[str] = None
    district: Optional[str] = None
    lat: float
    lon: float
    boundingbox: Optional[List[float]] = None  # [min_lat, max_lat, min_lon, max_lon]


class ElevationProfilePoint(BaseModel):
    distance_meters: float
    elevation_meters: float
    latitude: float
    longitude: float


class ElevationProfileResponse(BaseModel):
    points: List[ElevationProfilePoint]
    min_elevation: float
    max_elevation: float
    avg_elevation: float
    elevation_gain: float
    elevation_loss: float
    max_slope_percent: float
    avg_slope_percent: float
    data_source: str


class StreetViewAvailabilityResponse(BaseModel):
    latitude: float
    longitude: float
    is_available: bool = False
    coverage_status: str  # "available", "partial", "unavailable"
    provider: str
    message: str
    nearest_coverage_road: Optional[str] = None
    approx_distance_km: Optional[float] = None
