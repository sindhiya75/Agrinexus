import asyncio
import logging
import time
from datetime import datetime, timezone
from typing import Optional, Dict, Any, Tuple
from sqlalchemy.orm import Session

from app.models.farm import Farm
from app.services.soil_service import SoilService
from app.services.weather_service import WeatherService
from app.services.rainfall_service import RainfallService
from app.services.terrain_service import TerrainService
from app.services.water_service import WaterService
from app.schemas.intelligence import UnifiedFarmAnalysisResponse
from app.schemas.gis import CentroidCoordinates

logger = logging.getLogger(__name__)

# Fast in-memory cache for recent analyses: key -> (timestamp, UnifiedFarmAnalysisResponse)
# Cache TTL: 10 minutes (600 seconds) - Weather & telemetry stay fresh while eliminating wait times on page navigation
_ANALYSIS_CACHE: Dict[str, Tuple[float, UnifiedFarmAnalysisResponse]] = {}
CACHE_TTL_SECONDS = 600.0


def _get_cache_key(lat: float, lng: float, area: Optional[float], farm_id: Optional[str]) -> str:
    # Round lat/lng to 3 decimal places (~110m resolution) for optimal cache hit rate
    rounded_lat = round(lat, 3)
    rounded_lng = round(lng, 3)
    rounded_area = round(area or 1.0, 1)
    return f"{farm_id or 'coord'}_{rounded_lat}_{rounded_lng}_{rounded_area}"


class FarmAnalysisService:
    """Unified farm analysis service aggregating Soil, Weather, Rainfall, Terrain, and Water layers."""

    @staticmethod
    async def analyze_farm(
        latitude: float,
        longitude: float,
        area_hectares: Optional[float] = 1.0,
        farm_id: Optional[str] = None,
        farm_name: Optional[str] = None,
        force_refresh: bool = False,
    ) -> UnifiedFarmAnalysisResponse:
        """Run concurrent multi-layer farm intelligence analysis with rapid in-memory caching."""
        cache_key = _get_cache_key(latitude, longitude, area_hectares, farm_id)
        now = time.time()

        if not force_refresh and cache_key in _ANALYSIS_CACHE:
            cached_time, cached_result = _ANALYSIS_CACHE[cache_key]
            if now - cached_time < CACHE_TTL_SECONDS:
                logger.debug(f"Returning cached farm analysis for {cache_key} (age: {now - cached_time:.1f}s)")
                # Return cached data with farm name preserved
                if farm_name and not cached_result.farm_name:
                    cached_result.farm_name = farm_name
                return cached_result

        # Execute intelligence service calls concurrently
        soil_task = SoilService.get_soil_profile(latitude, longitude)
        weather_task = WeatherService.get_weather(latitude, longitude)
        rainfall_task = RainfallService.get_rainfall_intelligence(latitude, longitude)
        terrain_task = TerrainService.get_terrain_profile(latitude, longitude)
        water_task = WaterService.get_combined_water_intelligence(latitude, longitude, area_hectares)

        results = await asyncio.gather(
            soil_task,
            weather_task,
            rainfall_task,
            terrain_task,
            water_task,
            return_exceptions=True,
        )

        soil_res = results[0] if not isinstance(results[0], Exception) else await SoilService.get_soil_profile(latitude, longitude)
        weather_res = results[1] if not isinstance(results[1], Exception) else await WeatherService.get_weather(latitude, longitude)
        rainfall_res = results[2] if not isinstance(results[2], Exception) else await RainfallService.get_rainfall_intelligence(latitude, longitude)
        terrain_res = results[3] if not isinstance(results[3], Exception) else await TerrainService.get_terrain_profile(latitude, longitude)
        water_res = results[4] if not isinstance(results[4], Exception) else await WaterService.get_combined_water_intelligence(latitude, longitude, area_hectares)

        # Generate Executive Agro-Climatic Summary
        summary = (
            f"Farm located at {round(latitude, 4)}°N, {round(longitude, 4)}°E features {soil_res.soil_type} "
            f"(pH {soil_res.ph.value}) on {terrain_res.terrain_classification.lower()} (elevation {terrain_res.elevation_meters}m). "
            f"Current temperature is {weather_res.current.temperature_c}°C with {weather_res.current.condition.lower()}. "
            f"Forecast 7-day precipitation is {rainfall_res.forecast_7_day_total_mm} mm with an evapotranspiration rate of "
            f"{rainfall_res.evapotranspiration_et0_mm_day} mm/day. {water_res.irrigation_status}."
        )

        response = UnifiedFarmAnalysisResponse(
            farm_id=farm_id,
            farm_name=farm_name,
            area_hectares=area_hectares,
            coordinates=CentroidCoordinates(latitude=latitude, longitude=longitude),
            analyzed_at=datetime.now(timezone.utc),
            soil=soil_res,
            weather=weather_res,
            rainfall=rainfall_res,
            terrain=terrain_res,
            water=water_res,
            agro_climatic_summary=summary,
        )

        # Store in cache
        _ANALYSIS_CACHE[cache_key] = (now, response)

        # Clean old cache entries if cache grows
        if len(_ANALYSIS_CACHE) > 200:
            expired_keys = [k for k, (t, _) in _ANALYSIS_CACHE.items() if now - t > CACHE_TTL_SECONDS]
            for k in expired_keys:
                _ANALYSIS_CACHE.pop(k, None)

        return response
