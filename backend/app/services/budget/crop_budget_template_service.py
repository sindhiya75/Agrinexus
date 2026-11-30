import logging
from typing import List, Optional
from sqlalchemy.orm import Session
from app.models.crop_budget_template import CropBudgetTemplate

logger = logging.getLogger(__name__)

# Curated agronomic benchmarks per hectare (INR values based on ICAR / State Agri University standard package of practices)
CURATED_BUDGET_TEMPLATES = [
    # -------------------------------------------------------------
    # RICE / PADDY (Per Hectare Baseline)
    # -------------------------------------------------------------
    {
        "crop_name": "Rice",
        "category": "land_preparation",
        "item_name": "Deep Ploughing & Soil Tillage (Tractor)",
        "description": "2 passes of disc ploughing followed by rotavator for fine tilth",
        "default_quantity_per_ha": 4.0,
        "unit": "hours",
        "default_price_per_unit": 900.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Rice",
        "category": "land_preparation",
        "item_name": "Puddling & Field Bund Levelling",
        "description": "Wet tillage puddling with cage wheel and manual bund plastering",
        "default_quantity_per_ha": 3.0,
        "unit": "hours",
        "default_price_per_unit": 1000.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Rice",
        "category": "seeds_planting",
        "item_name": "Certified Paddy Seeds (HYV / Hybrid)",
        "description": "High-yielding certified seed variety (25 kg/ha for transplanting)",
        "default_quantity_per_ha": 25.0,
        "unit": "kg",
        "default_price_per_unit": 65.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Rice",
        "category": "seeds_planting",
        "item_name": "Seed Treatment & Bio-fungicides",
        "description": "Trichoderma viride + Pseudomonas seed dressing against sheath blight",
        "default_quantity_per_ha": 1.0,
        "unit": "kg",
        "default_price_per_unit": 350.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Rice",
        "category": "seeds_planting",
        "item_name": "Nursery Preparation & Seedling Uprooting",
        "description": "Bed preparation, nursery watering and pulling 25-day old seedlings",
        "default_quantity_per_ha": 6.0,
        "unit": "mandays",
        "default_price_per_unit": 400.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Rice",
        "category": "fertilizers_soil",
        "item_name": "Farmyard Manure (FYM) / Organic Compost",
        "description": "Well-decomposed organic manure incorporated before final puddling",
        "default_quantity_per_ha": 4.0,
        "unit": "tonnes",
        "default_price_per_unit": 1200.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Rice",
        "category": "fertilizers_soil",
        "item_name": "DAP (Di-ammonium Phosphate 18:46:0)",
        "description": "Basal application of phosphorus and starter nitrogen",
        "default_quantity_per_ha": 100.0,
        "unit": "kg",
        "default_price_per_unit": 27.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Rice",
        "category": "fertilizers_soil",
        "item_name": "Urea (46% Nitrogen)",
        "description": "Split top-dressing applied at tillering and panicle initiation stages",
        "default_quantity_per_ha": 130.0,
        "unit": "kg",
        "default_price_per_unit": 6.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Rice",
        "category": "fertilizers_soil",
        "item_name": "MOP (Muriate of Potash 60% K2O)",
        "description": "Potassium application for grain filling and lodging resistance",
        "default_quantity_per_ha": 60.0,
        "unit": "kg",
        "default_price_per_unit": 34.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Rice",
        "category": "fertilizers_soil",
        "item_name": "Zinc Sulphate (21% Zn)",
        "description": "Micronutrient application to prevent Khaira disease in paddy",
        "default_quantity_per_ha": 25.0,
        "unit": "kg",
        "default_price_per_unit": 50.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Rice",
        "category": "irrigation_water",
        "item_name": "Irrigation Charges & Pumping Electricity / Fuel",
        "description": "Pumping water for standing layer during tillering and panicle emergence",
        "default_quantity_per_ha": 10.0,
        "unit": "irrigations",
        "default_price_per_unit": 450.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Rice",
        "category": "crop_protection",
        "item_name": "Pre-emergence Herbicide (Pretilachlor)",
        "description": "Early weed suppression applied 3 days after transplanting",
        "default_quantity_per_ha": 1.5,
        "unit": "litres",
        "default_price_per_unit": 550.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Rice",
        "category": "crop_protection",
        "item_name": "Stem Borer & Leaf Folder Protection (Cartap Hydrochloride)",
        "description": "Targeted insect control during active vegetative and booting stage",
        "default_quantity_per_ha": 2.0,
        "unit": "kg",
        "default_price_per_unit": 700.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Rice",
        "category": "labour",
        "item_name": "Seedling Transplanting Labour",
        "description": "Skilled labour team for manual transplanting with 20x15cm spacing",
        "default_quantity_per_ha": 20.0,
        "unit": "mandays",
        "default_price_per_unit": 400.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Rice",
        "category": "labour",
        "item_name": "Intercultural Weeding Labour",
        "description": "Manual weeding and rouging during maximum tillering",
        "default_quantity_per_ha": 8.0,
        "unit": "mandays",
        "default_price_per_unit": 400.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Rice",
        "category": "machinery_equipment",
        "item_name": "Combine Harvester & Thresher Rental",
        "description": "Mechanical cutting, threshing, and cleaning of grain",
        "default_quantity_per_ha": 2.5,
        "unit": "hours",
        "default_price_per_unit": 2200.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Rice",
        "category": "other",
        "item_name": "Bags, Packaging & Mandi Transportation",
        "description": "Gunny bags and tractor-trolley transport to procurement market",
        "default_quantity_per_ha": 1.0,
        "unit": "trip",
        "default_price_per_unit": 3500.0,
        "calculation_basis": "per_ha",
    },

    # -------------------------------------------------------------
    # WHEAT (Per Hectare Baseline)
    # -------------------------------------------------------------
    {
        "crop_name": "Wheat",
        "category": "land_preparation",
        "item_name": "Deep Ploughing & Super Seeder / Rotavator",
        "description": "Soil turning and fine seedbed preparation for wheat drilling",
        "default_quantity_per_ha": 4.0,
        "unit": "hours",
        "default_price_per_unit": 950.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Wheat",
        "category": "seeds_planting",
        "item_name": "Certified Wheat Seed (HD 2967 / PBW)",
        "description": "Certified seed rate of 100 kg/ha for timely sowing",
        "default_quantity_per_ha": 100.0,
        "unit": "kg",
        "default_price_per_unit": 38.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Wheat",
        "category": "seeds_planting",
        "item_name": "Seed Treatment with Carboxin + Thiram",
        "description": "Protects against loose smut and seedling rot",
        "default_quantity_per_ha": 1.0,
        "unit": "pack",
        "default_price_per_unit": 320.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Wheat",
        "category": "fertilizers_soil",
        "item_name": "DAP (Di-ammonium Phosphate)",
        "description": "Basal dose placed below seed during drilling",
        "default_quantity_per_ha": 125.0,
        "unit": "kg",
        "default_price_per_unit": 27.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Wheat",
        "category": "fertilizers_soil",
        "item_name": "Urea Top Dressing (CRI & Jointing Stages)",
        "description": "Split nitrogen application at 21 DAS (CRI) and 45 DAS",
        "default_quantity_per_ha": 150.0,
        "unit": "kg",
        "default_price_per_unit": 6.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Wheat",
        "category": "fertilizers_soil",
        "item_name": "Muriate of Potash (MOP)",
        "description": "Basal potassium application for stem strength and drought resistance",
        "default_quantity_per_ha": 50.0,
        "unit": "kg",
        "default_price_per_unit": 34.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Wheat",
        "category": "irrigation_water",
        "item_name": "Critical Stage Irrigations (CRI, Tillering, Flowering)",
        "description": "4-5 timely irrigations through canal / tube well pumping",
        "default_quantity_per_ha": 5.0,
        "unit": "irrigations",
        "default_price_per_unit": 500.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Wheat",
        "category": "crop_protection",
        "item_name": "Phalaris minor Herbicide (Clodinafop-propargyl)",
        "description": "Post-emergence spray against grassy weeds at 30-35 DAS",
        "default_quantity_per_ha": 1.0,
        "unit": "pack",
        "default_price_per_unit": 850.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Wheat",
        "category": "labour",
        "item_name": "Field Maintenance & Chemical Application Labour",
        "description": "Herbicide spray, fertilizer broadcasting, and irrigation guidance",
        "default_quantity_per_ha": 6.0,
        "unit": "mandays",
        "default_price_per_unit": 400.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Wheat",
        "category": "machinery_equipment",
        "item_name": "Combine Harvester & Straw Reaper",
        "description": "Harvesting grain and cutting wheat straw (bhusa)",
        "default_quantity_per_ha": 2.5,
        "unit": "hours",
        "default_price_per_unit": 2200.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Wheat",
        "category": "other",
        "item_name": "Packaging Bags & Mandi Haulage",
        "description": "Packaging bags and transport to APMC grain yard",
        "default_quantity_per_ha": 1.0,
        "unit": "trip",
        "default_price_per_unit": 3000.0,
        "calculation_basis": "per_ha",
    },

    # -------------------------------------------------------------
    # MAIZE / CORN (Per Hectare Baseline)
    # -------------------------------------------------------------
    {
        "crop_name": "Maize",
        "category": "land_preparation",
        "item_name": "Ploughing & Ridge-Furrow Former",
        "description": "Tillage and ridge formation for optimum root aeration and drainage",
        "default_quantity_per_ha": 4.0,
        "unit": "hours",
        "default_price_per_unit": 900.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Maize",
        "category": "seeds_planting",
        "item_name": "Hybrid Maize Seed (Certified)",
        "description": "Single-cross hybrid seed with high cob potential (20 kg/ha)",
        "default_quantity_per_ha": 20.0,
        "unit": "kg",
        "default_price_per_unit": 280.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Maize",
        "category": "fertilizers_soil",
        "item_name": "DAP + Urea + MOP Balanced Nutrients",
        "description": "NPK fertilizer blend ensuring high nitrogen for vegetative vigor",
        "default_quantity_per_ha": 250.0,
        "unit": "kg",
        "default_price_per_unit": 18.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Maize",
        "category": "fertilizers_soil",
        "item_name": "Zinc Sulphate for Maize",
        "description": "Crucial micronutrient preventing white bud in maize",
        "default_quantity_per_ha": 20.0,
        "unit": "kg",
        "default_price_per_unit": 50.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Maize",
        "category": "irrigation_water",
        "item_name": "Knee-High & Tasseling Stage Watering",
        "description": "Irrigation during critical moisture-sensitive flowering phase",
        "default_quantity_per_ha": 4.0,
        "unit": "irrigations",
        "default_price_per_unit": 450.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Maize",
        "category": "crop_protection",
        "item_name": "Fall Armyworm (FAW) Management (Emamectin benzoate)",
        "description": "Whorl spray against fall armyworm infestation",
        "default_quantity_per_ha": 1.0,
        "unit": "pack",
        "default_price_per_unit": 950.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Maize",
        "category": "labour",
        "item_name": "Manual Weeding & Earthing Up",
        "description": "Hand weeding and soil mounding around base of plants",
        "default_quantity_per_ha": 10.0,
        "unit": "mandays",
        "default_price_per_unit": 400.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Maize",
        "category": "machinery_equipment",
        "item_name": "Cob Harvesting & Power Threshing",
        "description": "Cob picking and mechanical de-husking and grain separation",
        "default_quantity_per_ha": 1.0,
        "unit": "service",
        "default_price_per_unit": 4500.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Maize",
        "category": "other",
        "item_name": "Transport & Drying Charges",
        "description": "Sun drying and transit to livestock feed / grain market",
        "default_quantity_per_ha": 1.0,
        "unit": "trip",
        "default_price_per_unit": 2500.0,
        "calculation_basis": "per_ha",
    },

    # -------------------------------------------------------------
    # TOMATO / VEGETABLES (Per Hectare Baseline)
    # -------------------------------------------------------------
    {
        "crop_name": "Tomato",
        "category": "land_preparation",
        "item_name": "Ploughing, Rotavator & Raised Bed Making",
        "description": "Broad bed and furrow preparation with plastic mulch beds",
        "default_quantity_per_ha": 5.0,
        "unit": "hours",
        "default_price_per_unit": 950.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Tomato",
        "category": "seeds_planting",
        "item_name": "Hybrid Tomato Seedlings (F1 Hybrid)",
        "description": "Pro-tray raised nursery seedlings (20,000 seedlings/ha)",
        "default_quantity_per_ha": 20000.0,
        "unit": "seedlings",
        "default_price_per_unit": 0.85,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Tomato",
        "category": "fertilizers_soil",
        "item_name": "Enriched Vermicompost / Manure",
        "description": "Base organic matter application for heavy fruit feeder",
        "default_quantity_per_ha": 5.0,
        "unit": "tonnes",
        "default_price_per_unit": 1800.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Tomato",
        "category": "fertilizers_soil",
        "item_name": "Water Soluble Fertilizers (19:19:19 + 0:52:34 + Calcium Nitrate)",
        "description": "Fertigation applied via drip system in weekly schedules",
        "default_quantity_per_ha": 120.0,
        "unit": "kg",
        "default_price_per_unit": 120.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Tomato",
        "category": "irrigation_water",
        "item_name": "Drip Irrigation Maintenance & Electricity",
        "description": "Daily or alternate-day drip line fertigation runs",
        "default_quantity_per_ha": 1.0,
        "unit": "season",
        "default_price_per_unit": 4000.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Tomato",
        "category": "crop_protection",
        "item_name": "Early/Late Blight & Fruit Borer Protection",
        "description": "Preventive and curative copper hydroxide, chlorantraniliprole sprays",
        "default_quantity_per_ha": 4.0,
        "unit": "sprays",
        "default_price_per_unit": 1200.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Tomato",
        "category": "labour",
        "item_name": "Staking & Trellising Support Labour",
        "description": "Bamboo staking and twine tying to prevent ground rot",
        "default_quantity_per_ha": 18.0,
        "unit": "mandays",
        "default_price_per_unit": 400.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Tomato",
        "category": "labour",
        "item_name": "Multiple Fruit Picking Harvest Labour",
        "description": "Graded manual picking across 8-12 harvest pickings",
        "default_quantity_per_ha": 35.0,
        "unit": "mandays",
        "default_price_per_unit": 400.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "Tomato",
        "category": "other",
        "item_name": "Plastic Crates & Transport to Mandi",
        "description": "Crate rentals and multiple market drop-offs during peak season",
        "default_quantity_per_ha": 1.0,
        "unit": "season",
        "default_price_per_unit": 7500.0,
        "calculation_basis": "per_ha",
    },

    # -------------------------------------------------------------
    # GENERAL / FALLBACK TEMPLATE (For any unlisted crop)
    # -------------------------------------------------------------
    {
        "crop_name": "General",
        "category": "land_preparation",
        "item_name": "Primary & Secondary Tillage",
        "description": "Tractor ploughing and seedbed levelling",
        "default_quantity_per_ha": 4.0,
        "unit": "hours",
        "default_price_per_unit": 900.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "General",
        "category": "seeds_planting",
        "item_name": "Quality Certified Seed Material",
        "description": "Recommended standard seed quantity for planting",
        "default_quantity_per_ha": 25.0,
        "unit": "kg",
        "default_price_per_unit": 80.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "General",
        "category": "fertilizers_soil",
        "item_name": "Organic Manure / FYM",
        "description": "Basal compost to support soil organic carbon",
        "default_quantity_per_ha": 3.0,
        "unit": "tonnes",
        "default_price_per_unit": 1200.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "General",
        "category": "fertilizers_soil",
        "item_name": "Balanced NPK Fertilizers",
        "description": "Nitrogen, Phosphorus, Potassium basal and top dressing",
        "default_quantity_per_ha": 150.0,
        "unit": "kg",
        "default_price_per_unit": 20.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "General",
        "category": "irrigation_water",
        "item_name": "Irrigation Water Management",
        "description": "Periodic water applications across critical growth phases",
        "default_quantity_per_ha": 4.0,
        "unit": "irrigations",
        "default_price_per_unit": 450.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "General",
        "category": "crop_protection",
        "item_name": "Pest & Disease Management",
        "description": "Preventive and curative botanical / chemical plant protection",
        "default_quantity_per_ha": 2.0,
        "unit": "treatments",
        "default_price_per_unit": 800.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "General",
        "category": "labour",
        "item_name": "Cultivation & Weeding Labour",
        "description": "Manual weeding, rouging and crop maintenance",
        "default_quantity_per_ha": 15.0,
        "unit": "mandays",
        "default_price_per_unit": 400.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "General",
        "category": "machinery_equipment",
        "item_name": "Harvesting & Threshing Machinery",
        "description": "Mechanical harvesting or processing machinery rental",
        "default_quantity_per_ha": 1.0,
        "unit": "service",
        "default_price_per_unit": 3500.0,
        "calculation_basis": "per_ha",
    },
    {
        "crop_name": "General",
        "category": "other",
        "item_name": "Post-Harvest Handling & Transport",
        "description": "Packaging and transit to local sales point",
        "default_quantity_per_ha": 1.0,
        "unit": "trip",
        "default_price_per_unit": 2500.0,
        "calculation_basis": "per_ha",
    },
]


class CropBudgetTemplateService:
    """Service to retrieve, filter, and auto-seed baseline agronomic budget templates."""

    @staticmethod
    def ensure_seeded(db: Session) -> None:
        """Seed default crop budget templates if table is empty."""
        try:
            count = db.query(CropBudgetTemplate).count()
            if count == 0:
                logger.info("Seeding initial agricultural crop budget templates...")
                for item in CURATED_BUDGET_TEMPLATES:
                    tmpl = CropBudgetTemplate(
                        crop_name=item["crop_name"],
                        category=item["category"],
                        item_name=item["item_name"],
                        description=item["description"],
                        default_quantity_per_ha=item["default_quantity_per_ha"],
                        unit=item["unit"],
                        default_price_per_unit=item["default_price_per_unit"],
                        calculation_basis=item["calculation_basis"],
                        is_active=True,
                    )
                    db.add(tmpl)
                db.commit()
                logger.info(f"Successfully seeded {len(CURATED_BUDGET_TEMPLATES)} crop budget templates.")
        except Exception as e:
            db.rollback()
            logger.warning(f"Failed to auto-seed crop budget templates: {e}")

    @staticmethod
    def get_templates(
        db: Session,
        crop_name: Optional[str] = None,
        category: Optional[str] = None,
    ) -> List[CropBudgetTemplate]:
        """Fetch active templates matching crop or falling back to General."""
        CropBudgetTemplateService.ensure_seeded(db)

        query = db.query(CropBudgetTemplate).filter(CropBudgetTemplate.is_active.is_(True))
        if crop_name:
            crop_clean = crop_name.strip()
            # Match crop specific or General fallback
            query = query.filter(
                (CropBudgetTemplate.crop_name.ilike(f"%{crop_clean}%"))
                | (CropBudgetTemplate.crop_name == "General")
            )
        if category:
            query = query.filter(CropBudgetTemplate.category == category.lower().strip())

        templates = query.order_by(CropBudgetTemplate.crop_name.desc(), CropBudgetTemplate.category).all()

        # If specific crop templates exist, prefer them over General
        if crop_name and any(t.crop_name.lower() != "general" for t in templates):
            return [t for t in templates if t.crop_name.lower() != "general"]
        return templates
