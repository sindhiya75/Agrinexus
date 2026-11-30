"""
Comprehensive Agricultural Knowledge Engine for Open-Ended Farming Q&A
Provides accurate, grounded agronomic facts across Indian agricultural systems:
- Soil nutrition, NPK balance, liming, organic composting, biochar
- Crop cultivation packages (Paddy, Tomato, Cotton, Sugarcane, Maize, Wheat, Millets, Pulses)
- Integrated Pest & Disease Management (IPM), bio-control, safe pesticide handling & PPE
- Water management, drip irrigation schedules, fertigation, mulching
- Post-harvest management, storage, moisture levels, market economics
- Bilingual English & Tamil agronomic guidance with conversational follow-up questions
"""
from typing import Dict, Any, List, Optional
import re


AGRICULTURAL_KB: Dict[str, Dict[str, Any]] = {
    # 1. CROP: TOMATO / தக்காளி
    "tomato": {
        "crop": "Tomato (Solanum lycopersicum)",
        "tamil_name": "தக்காளி",
        "soil_requirements": "Well-drained sandy loam or clay loam, pH 6.0 – 7.0. Highly sensitive to waterlogging.",
        "seed_rate": "100–150 g/ha for hybrid seedlings (nursery transplanting at 25-30 days).",
        "spacing": "60 cm x 45 cm for determinate varieties; 90 cm x 60 cm for indeterminate varieties.",
        "fertilizer_npk": "Basal: 50 kg N, 100 kg P₂O₅, 50 kg K₂O per ha + 25 t/ha FYM. Top-dressing: 50 kg N at 30 & 60 days.",
        "water_management": "Drip irrigation at 4–6 liters/plant/day depending on stage. Avoid overhead sprinkling to prevent foliar blight.",
        "major_diseases": {
            "early_blight": "Alternaria solani: Concentric target-board leaf spots. Manage with Mancozeb (2g/L) or Copper oxychloride (2.5g/L).",
            "late_blight": "Phytophthora infestans: Water-soaked dark lesions with white fungal mold in cool/humid weather. Spray Metalaxyl + Mancozeb (2g/L).",
            "leaf_curl": "Tomato Leaf Curl Virus (ToLCV) transmitted by whitefly (Bemisia tabaci). Install yellow sticky traps (12/acre) & spray Neem oil (3ml/L) or Imidacloprid (0.5ml/L)."
        },
        "harvest_indicators": "Mature green stage for long-distance transport; breaker/turning stage for local wholesale markets.",
        "safety_notes": "Wear nitrile gloves and face mask when handling copper fungicides. Observe minimum 5-day Pre-Harvest Interval (PHI)."
    },

    # 2. CROP: PADDY / RICE / நெல்
    "rice": {
        "crop": "Paddy / Rice (Oryza sativa)",
        "tamil_name": "நெல்",
        "soil_requirements": "Clay or clayey loam soils with good water-holding capacity, pH 5.5 – 7.5.",
        "seed_rate": "30–40 kg/ha for direct seeding; 20 kg/ha for nursery transplanting; 7–8 kg/ha for SRI method.",
        "spacing": "20 cm x 15 cm for medium duration; 25 cm x 25 cm for SRI (single seedling).",
        "fertilizer_npk": "120 kg N : 60 kg P₂O₅ : 60 kg K₂O per ha. Apply N in 3 splits (basal, active tillering, panicle initiation). Apply all P as basal.",
        "water_management": "Maintain 2–3 cm standing water until panicle initiation. Practice Alternate Wetting and Drying (AWD) to save 30% water and reduce methane emissions.",
        "major_diseases": {
            "blast": "Pyricularia oryzae: Spindle-shaped lesions on leaves and neck rot. Spray Tricyclazole 75% WP (0.6g/L).",
            "bacterial_leaf_blight": "Xanthomonas oryzae: Wavy yellow margins drying downward. Spray Streptocycline (100 ppm) + Copper oxychloride (2.5g/L)."
        },
        "harvest_indicators": "80–85% of grains turned golden straw color; grain moisture around 20–22%. Dry to 14% moisture before storage.",
        "safety_notes": "Drain excess water 10 days before harvesting to enable mechanical combined harvesting."
    },

    # 3. CROP: COTTON / பருத்தி
    "cotton": {
        "crop": "Cotton (Gossypium hirsutum)",
        "tamil_name": "பருத்தி",
        "soil_requirements": "Deep black cotton soils (Vertisols) or well-drained alluvial soils, pH 6.5 – 8.5.",
        "spacing": "90 cm x 60 cm for Bt hybrids; 120 cm x 60 cm in high fertility soils.",
        "fertilizer_npk": "120 kg N : 60 kg P₂O₅ : 60 kg K₂O per ha. Split N in 3 doses at 30, 60, and 90 days after sowing.",
        "water_management": "Critical stages for irrigation: square initiation, flowering, and boll development. Avoid moisture stress at flowering.",
        "major_diseases": {
            "bollworm": "Pink bollworm (Pectinophora gossypiella). Monitor using pheromone traps (5/acre). Spray Chlorantraniliprole 18.5% SC (0.3ml/L).",
            "root_rot": "Rhizoctonia solani: Drench soil with Trichoderma viride (2.5 kg/ha in 500kg FYM) or Carbendazim (1g/L)."
        },
        "harvest_indicators": "Pick cotton bolls when fully opened and dried under sunny morning conditions. Do not mix stained or wet cotton.",
        "safety_notes": "Never spray synthetic pyrethroids repeatedly to prevent sucking pest resurgence."
    },

    # 4. CROP: SUGARCANE / கரும்பு
    "sugarcane": {
        "crop": "Sugarcane (Saccharum officinarum)",
        "tamil_name": "கரும்பு",
        "soil_requirements": "Deep rich loams with at least 1 meter soil depth, pH 6.5 – 7.8.",
        "fertilizer_npk": "275 kg N : 65 kg P₂O₅ : 115 kg K₂O per ha. Apply entire P at planting; split N and K at 30, 60, and 90 days.",
        "water_management": "Trash mulching (5 t/ha) reduces weed emergence and saves up to 30% irrigation requirement. Sub-surface drip increases yield by 25%.",
        "major_diseases": {
            "red_rot": "Colletotrichum falcatum: Third leaf drying with red internal stalk tissues. Use disease-free seed setts treated with Carbendazim.",
            "early_shoot_borer": "Dead hearts in young shoots. Apply granulosis virus (GV) or Chlorantraniliprole 0.4% G."
        },
        "harvest_indicators": "Brix reading above 18–20% on hand refractometer indicates peak sugar maturity (10–12 months).",
        "safety_notes": "Avoid excessive nitrogen application after 120 days as it reduces juice sucrose purity."
    },

    # 5. CROP: MAIZE / CORN / மக்காச்சோளம்
    "maize": {
        "crop": "Maize / Corn (Zea mays)",
        "tamil_name": "மக்காச்சோளம்",
        "soil_requirements": "Well-aerated fertile loam to clay loam, rich in organic matter, pH 6.0 – 7.5.",
        "fertilizer_npk": "150 kg N : 75 kg P₂O₅ : 75 kg K₂O per ha. Split N: 25% basal, 50% knee-high stage (V6), 25% silking/tasseling.",
        "major_diseases": {
            "fall_armyworm": "Spodoptera frugiperda: Shot holes and sawdust-like frass in leaf whorls. Apply Bacillus thuringiensis (Bt) @ 2g/L or Emamectin benzoate 5% SG (0.4g/L) targeted into whorls."
        },
        "harvest_indicators": "Black layer formation at the base of the grain kernel indicates physiological maturity.",
        "safety_notes": "Scout weekly from 10 days after germination for Fall Armyworm egg masses."
    }
}


def query_agricultural_knowledge(
    user_query: str,
    language: str = "en",
    farm_context: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Search and synthesize grounded agronomic answers for open-ended queries.
    Identifies target crop, soil mechanics, pest/disease symptoms, and fertilization principles.
    """
    query_lower = user_query.lower()

    # Identify matching crop domain
    matched_crop = None
    for crop_key, crop_data in AGRICULTURAL_KB.items():
        if (crop_key in query_lower or
            crop_data["crop"].lower() in query_lower or
            crop_data["tamil_name"] in user_query):
            matched_crop = crop_data
            break

    # If user has an active crop in their selected field/farm and didn't name one, use field crop
    if not matched_crop and farm_context and farm_context.get("active_crops"):
        first_crop = farm_context["active_crops"][0].get("name", "").lower()
        for crop_key, crop_data in AGRICULTURAL_KB.items():
            if crop_key in first_crop or crop_data["crop"].lower() in first_crop:
                matched_crop = crop_data
                break

    # Categorize inquiry subject
    is_pest = any(k in query_lower for k in ["pest", "disease", "insect", "worm", "blight", "rot", "spots", "fungus", "பூச்சி", "நோய்", "இலை"])
    is_fertilizer = any(k in query_lower for k in ["fertilizer", "urea", "dap", "potash", "manure", "compost", "npk", "உரம்", "யூரியா"])
    is_irrigation = any(k in query_lower for k in ["water", "irrigate", "irrigation", "drip", "frequency", "பாசனம்", "தண்ணீர்"])
    is_sowing = any(k in query_lower for k in ["sow", "plant", "spacing", "season", "seed rate", "variety", "விதை", "நடவு"])
    is_soil = any(k in query_lower for k in ["soil", "ph", "saline", "acidic", "alkaline", "loam", "clay", "மண்", "அமிலம்"])

    response_lines: List[str] = []
    clarification_needed = False
    clarification_q = None
    suggested_options: List[str] = []

    # Case A: Crop Disease / Pest Protection
    if is_pest and matched_crop:
        crop_title = matched_crop['tamil_name'] if language == 'ta' else matched_crop['crop']
        if language == 'ta':
            response_lines.append(f"### 🛡️ {crop_title} பயிர் பாதுகாப்பு & பூச்சி/நோய் மேலாண்மை\n")
            for dis_name, dis_info in matched_crop["major_diseases"].items():
                response_lines.append(f"**• {dis_name.replace('_', ' ').title()}:** {dis_info}")
            response_lines.append(f"\n⚠️ **பாதுகாப்பு குறிப்பு:** {matched_crop['safety_notes']}")
        else:
            response_lines.append(f"### 🛡️ Plant Protection & Pest Management for {crop_title}\n")
            for dis_name, dis_info in matched_crop["major_diseases"].items():
                response_lines.append(f"**• {dis_name.replace('_', ' ').title()}:** {dis_info}")
            response_lines.append(f"\n⚠️ **Safety Precautions:** {matched_crop['safety_notes']}")
            response_lines.append("\n*Guidance follows Integrated Pest Management (IPM). Always inspect underside of leaves and adhere to statutory Pre-Harvest Intervals (PHI).*")

    # Case B: Fertilizer & Nutrient Advisory
    elif is_fertilizer and matched_crop:
        crop_title = matched_crop['tamil_name'] if language == 'ta' else matched_crop['crop']
        if language == 'ta':
            response_lines.append(f"### 🧪 {crop_title} உர மேலாண்மை (NPK பரிந்துரை)\n")
            response_lines.append(f"**• பரிந்துரைக்கப்பட்ட உரம்:** {matched_crop['fertilizer_npk']}")
            response_lines.append(f"**• மண் தேவை:** {matched_crop['soil_requirements']}")
            response_lines.append("\n💡 **பரிந்துரை:** யூரியாவை எப்போதும் ஈரப்பதம் உள்ள மண்ணில் இடவும்; இலைத்தெளிப்புக்கு 1-2% கரைசல் போதுமானது.")
        else:
            response_lines.append(f"### 🧪 Balanced Nutrient Management for {crop_title}\n")
            response_lines.append(f"**• Recommended NPK Schedule:** {matched_crop['fertilizer_npk']}")
            response_lines.append(f"**• Soil Compatibility:** {matched_crop['soil_requirements']}")
            response_lines.append("\n💡 **Agronomic Advice:** Apply phosphorus as basal. Split nitrogen to minimize leaching losses during irrigation. Combine chemical fertilizers with 5–10 tonnes/ha Farmyard Manure (FYM).")

    # Case C: Irrigation & Water Scheduling
    elif is_irrigation and matched_crop:
        crop_title = matched_crop['tamil_name'] if language == 'ta' else matched_crop['crop']
        if language == 'ta':
            response_lines.append(f"### 💧 {crop_title} பாசன மேலாண்மை\n")
            response_lines.append(f"**• பாசன முறை:** {matched_crop['water_management']}")
        else:
            response_lines.append(f"### 💧 Irrigation & Water Management for {crop_title}\n")
            response_lines.append(f"**• Recommended Irrigation Strategy:** {matched_crop['water_management']}")
            response_lines.append("\n💡 **Water Saving Tip:** Schedule irrigation in the early morning (6:00 AM - 9:00 AM) or evening to prevent up to 35% evaporative losses.")

    # Case D: General Soil Management / Liming / Salinity
    elif is_soil:
        if language == 'ta':
            response_lines.append("### 🌾 மண் வள மேலாண்மை & சீர்திருத்தம்\n")
            response_lines.append("• **அமில மண் (pH < 6.0):** ஒரு எக்டேருக்கு 2–4 டன் விவசாய சுண்ணாம்பு (Agricultural Lime / Dolomite) இட்டு உழவு செய்யவும்.")
            response_lines.append("• **களர்/உவர் மண் (pH > 8.0):** ஜிப்சம் (Gypsum) இட்டு வடிகால் வசதியை ஏற்படுத்தவும். பசுந்தாள் உரங்கள் (தக்கைப்பூண்டு / சணப்பை) பயிரிட்டு மடக்கி உழவும்.")
            response_lines.append("• **மண் அங்கக கரிமச்சத்து (Organic Carbon):** மண்புழு உரம் (Vermicompost) அல்லது நன்கு மக்கிய தொழுவுரம் 5 டன்/ஏக்கர் இடுவது நுண்ணுயிர் பெருக்கத்திற்கு உதவும்.")
        else:
            response_lines.append("### 🌾 Soil Health & Reclamation Principles\n")
            response_lines.append("• **Acidic Soils (pH < 6.0):** Apply Agricultural Lime (CaCO₃) or Dolomite at 2–4 tonnes/ha based on soil buffer index to correct aluminum toxicity.")
            response_lines.append("• **Alkaline / Sodic Soils (pH > 8.2):** Broadcast Agricultural Gypsum (CaSO₄·2H₂O) followed by heavy flushing to replace sodium with calcium on soil exchange complexes.")
            response_lines.append("• **Organic Matter Maintenance:** Incorporate green manure crops (Dhaincha / Sunnhemp) at 45 days (flowering stage) or apply 5 t/acre Farmyard Manure to boost cation exchange capacity.")

    # Case E: Open-Ended or General Agronomic Query
    else:
        if matched_crop:
            crop_title = matched_crop['tamil_name'] if language == 'ta' else matched_crop['crop']
            if language == 'ta':
                response_lines.append(f"### 🌾 {crop_title} சாகுபடி வழிகாட்டி\n")
                response_lines.append(f"• **மண்:** {matched_crop['soil_requirements']}")
                response_lines.append(f"• **உர அளவு:** {matched_crop['fertilizer_npk']}")
                response_lines.append(f"• **பாசனம்:** {matched_crop['water_management']}")
                response_lines.append(f"• **அறுவடை தருணம்:** {matched_crop['harvest_indicators']}")
            else:
                response_lines.append(f"### 🌾 Agronomic Cultivation Guide: {crop_title}\n")
                response_lines.append(f"• **Optimal Soil:** {matched_crop['soil_requirements']}")
                response_lines.append(f"• **Fertilization:** {matched_crop['fertilizer_npk']}")
                response_lines.append(f"• **Water Regime:** {matched_crop['water_management']}")
                response_lines.append(f"• **Harvest Timing:** {matched_crop['harvest_indicators']}")
        else:
            # Need clarifying question for open-ended vague prompt
            clarification_needed = True
            if language == 'ta':
                clarification_q = "உங்கள் பண்ணை அல்லது பயிர் குறித்து கூடுதல் தகவல்களைக் கூறவும். நீங்கள் எந்த பயிர் அல்லது சிக்கல் குறித்து ஆலோசனை பெற விரும்புகிறீர்கள்?"
                suggested_options = ["நெல் சாகுபடி உரம்", "தக்காளி இலை கருகல் நோய்", "மண் பரிசோதனை & pH", "சொட்டு நீர் பாசன அட்டவணை"]
                response_lines.append("வணக்கம்! நான் உங்கள் அக்ரிநெக்ஸஸ் விவசாய வழிகாட்டி. பயிர் பராமரிப்பு, உரம், நீர் மேலாண்மை மற்றும் நோய் கட்டுப்பாடு குறித்து எதையும் கேட்கலாம்.")
            else:
                clarification_q = "Could you specify which crop, field stage, or agricultural challenge you would like advice on?"
                suggested_options = ["Tomato Pest & Blight Control", "Paddy NPK Fertilizer Schedule", "Cotton Bollworm Management", "Soil pH Correction & Composting"]
                response_lines.append("I am your AgriNexus AI Farming Mentor. You can ask any open-ended question regarding crop cycles, fertilizer dosages, pest diagnostics, weather readiness, or field expenses.")

    return {
        "text": "\n".join(response_lines),
        "clarification_needed": clarification_needed,
        "clarification_question": clarification_q,
        "suggested_options": suggested_options,
    }
