export interface CentroidCoordinates {
  latitude: number;
  longitude: number;
}

export interface BoundingBox {
  min_longitude: number;
  min_latitude: number;
  max_longitude: number;
  max_latitude: number;
}

export interface GeometryValidationIssue {
  code: string;
  message: string;
  severity: 'error' | 'warning' | 'info';
}

export interface GeometryValidationResult {
  is_valid: boolean;
  issues: GeometryValidationIssue[];
  vertex_count: number;
  has_self_intersections: boolean;
  has_duplicate_vertices: boolean;
  is_closed: boolean;
  min_area_valid: boolean;
}

export interface PolygonAreaResponse {
  area_sq_meters: number;
  area_hectares: number;
  area_acres: number;
  perimeter_meters: number;
  perimeter_km: number;
  centroid: CentroidCoordinates;
  bounding_box: BoundingBox;
  geometry_type: string;
  vertex_count?: number;
  validation?: GeometryValidationResult;
}

export interface WaterBodyFeature {
  name: string;
  type: string;
  distance_meters: number;
  distance_km: number;
  coordinates: CentroidCoordinates;
  osm_id?: number | null;
}

export interface WaterAccessibilityInfo {
  rating: string;
  summary: string;
  closest_feature?: WaterBodyFeature | null;
}

export interface WaterAvailabilityInfo {
  summary: string;
  disclaimer: string;
}

export interface WaterRequirementInfo {
  general_baseline_mm: string;
  recommendation: string;
}

export interface WaterIntelligenceResponse {
  farm_coordinates: CentroidCoordinates;
  search_radius_meters: number;
  data_source: string;
  water_bodies_found_count: number;
  water_bodies: WaterBodyFeature[];
  water_accessibility: WaterAccessibilityInfo;
  water_availability: WaterAvailabilityInfo;
  water_requirement_guidance: WaterRequirementInfo;
}

export interface NominatimLocationResult {
  place_id: string | number;
  display_name: string;
  name?: string;
  category?: string;
  state?: string | null;
  district?: string | null;
  lat: string | number;
  lon: string | number;
  type?: string;
  boundingbox?: number[];
}

export interface ElevationProfilePoint {
  distance_meters: number;
  elevation_meters: number;
  latitude: number;
  longitude: number;
}

export interface ElevationProfileResponse {
  points: ElevationProfilePoint[];
  min_elevation: number;
  max_elevation: number;
  avg_elevation: number;
  elevation_gain: number;
  elevation_loss: number;
  max_slope_percent: number;
  avg_slope_percent: number;
  data_source: string;
}

export interface StreetViewAvailabilityResponse {
  latitude: number;
  longitude: number;
  is_available: boolean;
  coverage_status: 'available' | 'partial' | 'unavailable';
  provider: string;
  message: string;
  nearest_coverage_road?: string | null;
  approx_distance_km?: number | null;
}
