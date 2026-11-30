import logging
from typing import Dict, Optional, Tuple
from sqlalchemy.orm import Session
from app.models.market_price import MarketPriceObservation

logger = logging.getLogger(__name__)

# Agmarknet / Government MSP baseline benchmarks (modal price per quintal in INR)
BENCHMARK_MARKET_DATA = [
    {
        "crop_name": "Rice",
        "price_min": 2183.0,
        "price_max": 2500.0,
        "price_modal": 2300.0,
        "yield_per_ha": 45.0,  # Quintals per hectare (~4500 kg)
        "yield_unit": "quintal",
    },
    {
        "crop_name": "Wheat",
        "price_min": 2275.0,
        "price_max": 2600.0,
        "price_modal": 2425.0,
        "yield_per_ha": 40.0,  # Quintals per hectare (~4000 kg)
        "yield_unit": "quintal",
    },
    {
        "crop_name": "Maize",
        "price_min": 2090.0,
        "price_max": 2450.0,
        "price_modal": 2225.0,
        "yield_per_ha": 50.0,  # Quintals per hectare (~5000 kg)
        "yield_unit": "quintal",
    },
    {
        "crop_name": "Tomato",
        "price_min": 1100.0,
        "price_max": 2400.0,
        "price_modal": 1600.0,
        "yield_per_ha": 250.0,  # Quintals per hectare (~25 tonnes)
        "yield_unit": "quintal",
    },
    {
        "crop_name": "Cotton",
        "price_min": 7122.0,
        "price_max": 7800.0,
        "price_modal": 7521.0,
        "yield_per_ha": 20.0,  # Quintals per hectare
        "yield_unit": "quintal",
    },
    {
        "crop_name": "Sugarcane",
        "price_min": 315.0,
        "price_max": 360.0,
        "price_modal": 340.0,
        "yield_per_ha": 750.0,  # Quintals per hectare (~75 tonnes)
        "yield_unit": "quintal",
    },
    {
        "crop_name": "General",
        "price_min": 2000.0,
        "price_max": 3000.0,
        "price_modal": 2500.0,
        "yield_per_ha": 35.0,  # Quintals per hectare
        "yield_unit": "quintal",
    },
]


class MarketPriceService:
    """Service providing verified market and mandi price benchmarks and standard yield targets."""

    @staticmethod
    def ensure_seeded(db: Session) -> None:
        """Seed default market price observations if table is empty."""
        try:
            count = db.query(MarketPriceObservation).count()
            if count == 0:
                logger.info("Seeding market price reference observations...")
                for item in BENCHMARK_MARKET_DATA:
                    obs = MarketPriceObservation(
                        crop_name=item["crop_name"],
                        price_min=item["price_min"],
                        price_max=item["price_max"],
                        price_modal=item["price_modal"],
                        unit=item["yield_unit"],
                        data_source="Agmarknet_MSP_Benchmark",
                    )
                    db.add(obs)
                db.commit()
                logger.info("Successfully seeded market price reference observations.")
        except Exception as e:
            db.rollback()
            logger.warning(f"Failed to auto-seed market price observations: {e}")

    @staticmethod
    def get_crop_benchmark(
        db: Session, crop_name: str
    ) -> Tuple[float, float, str]:
        """
        Returns (modal_price_per_unit, default_yield_per_ha, yield_unit).
        Never invents ungrounded numbers; matches crop name or uses agronomic General fallback.
        """
        MarketPriceService.ensure_seeded(db)

        name_lower = crop_name.lower().strip() if crop_name else "general"

        for b in BENCHMARK_MARKET_DATA:
            if b["crop_name"].lower() in name_lower or name_lower in b["crop_name"].lower():
                return float(b["price_modal"]), float(b["yield_per_ha"]), b["yield_unit"]

        # Default general benchmark
        gen = next(b for b in BENCHMARK_MARKET_DATA if b["crop_name"] == "General")
        return float(gen["price_modal"]), float(gen["yield_per_ha"]), gen["yield_unit"]
