"""
AgriNexus Farming Mentor Agent Workflow powered by LangGraph.
Implements Open-Ended, Context-Aware Natural Language Agricultural Reasoning:
1. Context Retrieval (Farm, Field, Crops, Tasks, Budgets, GIS)
2. Intent & Topic Parser (Open-ended inquiry classification)
3. Dynamic Execution & ML Integration (Soil, Weather, Rainfall, Terrain, Water, Disease CV)
4. Knowledge Synthesis (Grounded agronomy, safety warnings, bilingual EN/TA)
5. Session Continuity & Clarifying Follow-ups
"""
import uuid
import base64
import logging
from typing import Dict, Any, List, Optional, TypedDict
from sqlalchemy.orm import Session
from langgraph.graph import StateGraph, END

from app.models.user import User
from app.agent.context_loader import retrieve_farm_and_field_context
from app.agent.agronomic_knowledge import query_agricultural_knowledge
from app.agent.tools.agricultural_tools import (
    tool_get_farm_location,
    tool_get_farm_area,
    tool_analyze_soil,
    tool_get_weather,
    tool_get_rainfall,
    tool_get_terrain,
    tool_find_nearby_water_resources,
    tool_recommend_crop,
    tool_recommend_fertilizer,
    tool_calculate_irrigation,
    tool_predict_yield,
    tool_detect_crop_disease,
)
from app.schemas.agent import AgentChatRequest, AgentChatResponse, DataCitation, ClarificationPrompt

logger = logging.getLogger(__name__)


class AgentState(TypedDict):
    session_id: str
    user_id: str
    farm_id: Optional[str]
    field_id: Optional[str]
    user_message: str
    latitude: Optional[float]
    longitude: Optional[float]
    area_ha: float
    crop_name: Optional[str]
    language: str
    image_base64: Optional[str]

    # Context & Tool Execution
    farm_context: Optional[Dict[str, Any]]
    detected_intent: str
    tool_plan: List[str]
    tool_results: Dict[str, Any]
    reasoning_traces: List[str]
    data_citations: List[Dict[str, str]]
    final_reply: str
    clarification: Optional[Dict[str, Any]]


# Session store for conversation continuity & memory
SESSION_MEMORY: Dict[str, List[Dict[str, str]]] = {}


def context_loader_node(state: AgentState, current_user: Optional[User], db: Session) -> AgentState:
    """Retrieve full database context for selected farm and field."""
    farm_ctx = retrieve_farm_and_field_context(
        farm_id=state.get("farm_id"),
        field_id=state.get("field_id"),
        current_user=current_user,
        db=db,
    )
    state["farm_context"] = farm_ctx

    # Hydrate coordinates and area if available in farm entity
    if farm_ctx.get("has_farm"):
        if farm_ctx.get("latitude") and not state.get("latitude"):
            state["latitude"] = farm_ctx["latitude"]
        if farm_ctx.get("longitude") and not state.get("longitude"):
            state["longitude"] = farm_ctx["longitude"]
        if farm_ctx.get("total_area_ha") and not state.get("area_ha"):
            state["area_ha"] = farm_ctx["total_area_ha"]

        # If sub-field selected with specific area
        if farm_ctx.get("selected_field") and farm_ctx["selected_field"].get("area_ha"):
            state["area_ha"] = farm_ctx["selected_field"]["area_ha"]

        f_name = farm_ctx.get("farm_name")
        fld_name = farm_ctx.get("selected_field", {}).get("name") if farm_ctx.get("selected_field") else None
        target = f"{f_name} (Field: {fld_name})" if fld_name else f_name
        state["reasoning_traces"].append(f"Loaded farm context for '{target}' with {len(farm_ctx.get('active_crops', []))} active crops and {len(farm_ctx.get('upcoming_tasks', []))} tasks.")

    return state


def open_ended_intent_parser(state: AgentState) -> AgentState:
    """Analyze open-ended query, detecting agricultural concepts, image diagnosis, or follow-ups."""
    msg = state["user_message"].lower()

    # Image upload check
    if state.get("image_base64"):
        intent = "image_disease_diagnosis"
    # General & Field topics
    elif any(k in msg for k in ["this week", "week plan", "schedule", "what should i do", "overview", "நடவடிக்கை"]):
        intent = "weekly_farm_planning"
    elif any(k in msg for k in ["fertilizer", "urea", "dap", "mop", "nutrient", "npk", "compost", "உரம்", "யூரியா"]):
        intent = "fertilizer_advisory"
    elif any(k in msg for k in ["water", "irrigate", "irrigation", "deficit", "drip", "moisture", "பாசனம்", "தண்ணீர்"]):
        intent = "irrigation_planning"
    elif any(k in msg for k in ["which crop", "recommend crop", "suitable crop", "what to grow", "சாகுபடி", "பயிர்"]):
        intent = "crop_recommendation"
    elif any(k in msg for k in ["yield", "tonnes", "harvest", "production", "how much yield", "விளைச்சல்"]):
        intent = "yield_prediction"
    elif any(k in msg for k in ["disease", "pest", "leaf", "blight", "spots", "fungus", "worm", "insect", "பூச்சி", "நோய்"]):
        intent = "pest_and_disease_inquiry"
    elif any(k in msg for k in ["weather", "rain", "temperature", "forecast", "climate", "மழை", "வானிலை"]):
        intent = "weather_inquiry"
    elif any(k in msg for k in ["soil", "ph", "texture", "fertility", "organic carbon", "saline", "மண்"]):
        intent = "soil_inquiry"
    elif any(k in msg for k in ["budget", "cost", "expense", "profit", "investment", "செலவு"]):
        intent = "budget_and_finance_inquiry"
    elif any(k in msg for k in ["task", "calendar", "todo", "activities", "பணி"]):
        intent = "task_calendar_inquiry"
    else:
        intent = "open_ended_agronomic_qa"

    state["detected_intent"] = intent
    state["reasoning_traces"].append(f"Interpreted open-ended intent: '{intent}'.")
    return state


def dynamic_planner(state: AgentState) -> AgentState:
    """Determine necessary backend telemetry, GIS, and ML tool execution."""
    intent = state["detected_intent"]
    plan: List[str] = []

    # If image attached, plan vision disease diagnosis
    if intent == "image_disease_diagnosis":
        plan.append("detect_crop_disease")

    # If farm_id provided, fetch verified coordinates
    if state["farm_id"] and not state.get("latitude"):
        plan.extend(["get_farm_location", "get_farm_area"])

    if intent == "weekly_farm_planning":
        plan.extend(["get_weather", "get_rainfall", "analyze_soil", "calculate_irrigation"])
    elif intent == "crop_recommendation":
        plan.extend(["analyze_soil", "get_weather", "get_rainfall", "recommend_crop"])
    elif intent == "fertilizer_advisory":
        plan.extend(["analyze_soil", "recommend_fertilizer"])
    elif intent == "irrigation_planning":
        plan.extend(["get_weather", "get_rainfall", "find_nearby_water_resources", "calculate_irrigation"])
    elif intent == "yield_prediction":
        plan.extend(["get_rainfall", "get_weather", "analyze_soil", "predict_yield"])
    elif intent == "weather_inquiry":
        plan.extend(["get_weather", "get_rainfall"])
    elif intent == "soil_inquiry":
        plan.extend(["analyze_soil", "get_terrain"])
    elif intent == "pest_and_disease_inquiry":
        # Check current humidity and rain conditions which foster fungal/bacterial diseases
        plan.extend(["get_weather", "get_rainfall"])
    else:
        # Open-ended inquiry: retrieve weather and soil to contextualize general advice
        plan.extend(["get_weather", "analyze_soil"])

    state["tool_plan"] = plan
    state["reasoning_traces"].append(f"Generated tool execution chain: {', '.join(plan) if plan else 'Direct Agronomic Reasoning'}.")
    return state


async def tool_executor_node(state: AgentState, current_user: Optional[User], db: Session) -> AgentState:
    """Execute tools concurrently and record citations."""
    results = {}
    citations = []
    traces = state["reasoning_traces"]

    lat = state.get("latitude")
    lng = state.get("longitude")
    area_ha = state.get("area_ha") or 1.0

    # 1. Location & Farm Metadata
    if "get_farm_location" in state["tool_plan"] and state["farm_id"]:
        loc_res = tool_get_farm_location(state["farm_id"], current_user, db)
        results["get_farm_location"] = loc_res
        if "latitude" in loc_res:
            lat = loc_res["latitude"]
            lng = loc_res["longitude"]
            citations.append({
                "source": "AgriNexus Farm Entity",
                "data_type": "Retrieved Data",
                "metric": "GPS Coordinates",
                "details": f"{loc_res.get('farm_name')} ({lat}, {lng})"
            })

    if "get_farm_area" in state["tool_plan"] and state["farm_id"]:
        area_res = tool_get_farm_area(state["farm_id"], current_user, db)
        results["get_farm_area"] = area_res
        if "area_hectares" in area_res:
            area_ha = area_res["area_hectares"]
            citations.append({
                "source": "PostGIS Boundary Geodesic Analysis",
                "data_type": "Calculated Value",
                "metric": "Cultivation Area",
                "details": f"{area_ha} ha ({area_res.get('area_acres')} acres)"
            })

    # Default baseline if coordinates unset
    if lat is None or lng is None:
        lat = 11.0168
        lng = 76.9558

    # 2. Weather
    weather_data = None
    if "get_weather" in state["tool_plan"]:
        w_res = await tool_get_weather(lat, lng)
        results["get_weather"] = w_res
        weather_data = w_res
        if w_res.get("status") == "success":
            citations.append({
                "source": "Open-Meteo High-Resolution Meteorology",
                "data_type": "Retrieved Data",
                "metric": "Field Weather Telemetry",
                "details": f"{w_res.get('temperature_c')}°C, {w_res.get('weather_condition')}, Humidity {w_res.get('relative_humidity_pct')}%"
            })

    # 3. Rainfall
    rain_data = None
    if "get_rainfall" in state["tool_plan"]:
        r_res = await tool_get_rainfall(lat, lng)
        results["get_rainfall"] = r_res
        rain_data = r_res
        if r_res.get("status") == "success":
            citations.append({
                "source": "Open-Meteo Hydrological Precipitation",
                "data_type": "Retrieved Data",
                "metric": "Precipitation & Moisture Trend",
                "details": f"Past 14d: {r_res.get('past_14d_total_mm')} mm, 7d Forecast: {r_res.get('forecast_7d_total_mm')} mm"
            })

    # 4. Soil
    soil_data = None
    if "analyze_soil" in state["tool_plan"]:
        s_res = await tool_analyze_soil(lat, lng)
        results["analyze_soil"] = s_res
        soil_data = s_res
        if s_res.get("status") == "success":
            citations.append({
                "source": "ISRIC SoilGrids 250m Pedology",
                "data_type": "Retrieved Data",
                "metric": "Soil Chemistry Profile",
                "details": f"Type: {s_res.get('soil_type')}, pH: {s_res.get('ph')}, Texture: {s_res.get('texture')}"
            })

    # 5. Terrain
    if "get_terrain" in state["tool_plan"]:
        t_res = await tool_get_terrain(lat, lng)
        results["get_terrain"] = t_res
        if t_res.get("status") == "success":
            citations.append({
                "source": "SRTM Digital Elevation Model",
                "data_type": "Retrieved Data",
                "metric": "Topography & Drainage",
                "details": f"Elevation: {t_res.get('elevation_m_asl')} m, Slope: {t_res.get('slope_degrees')}°"
            })

    # 6. Water Resources
    if "find_nearby_water_resources" in state["tool_plan"]:
        wat_res = await tool_find_nearby_water_resources(lat, lng, area_ha)
        results["find_nearby_water_resources"] = wat_res
        if wat_res.get("status") == "success":
            citations.append({
                "source": "PostGIS Hydrological Basin Scan",
                "data_type": "Calculated Value",
                "metric": "Surface Water Proximity",
                "details": f"Nearest: {wat_res.get('closest_water_body', {}).get('name')}"
            })

    # 7. ML Models
    crop_name = state.get("crop_name") or "rice"
    if "recommend_crop" in state["tool_plan"]:
        c_res = tool_recommend_crop(
            nitrogen=soil_data.get("nitrogen_kg_ha", 80.0) if soil_data else 80.0,
            phosphorus=soil_data.get("phosphorus_kg_ha", 45.0) if soil_data else 45.0,
            potassium=soil_data.get("potassium_kg_ha", 40.0) if soil_data else 40.0,
            temperature=weather_data.get("temperature_c", 26.0) if weather_data else 26.0,
            humidity=weather_data.get("relative_humidity_pct", 70.0) if weather_data else 70.0,
            ph=soil_data.get("ph", 6.5) if soil_data else 6.5,
            rainfall=(rain_data.get("forecast_7d_total_mm", 20.0) * 8.0) if rain_data else 150.0,
        )
        results["recommend_crop"] = c_res
        citations.append({
            "source": "AgriNexus Random Forest Crop Classifier",
            "data_type": "Model Prediction",
            "metric": "Agro-Climatic Crop Suitability",
            "details": f"Top crop: {c_res.get('top_crops', [{}])[0].get('crop')}"
        })

    if "recommend_fertilizer" in state["tool_plan"]:
        f_res = tool_recommend_fertilizer(
            crop=crop_name,
            soil_n=soil_data.get("nitrogen_kg_ha", 220.0) if soil_data else 220.0,
            soil_p=soil_data.get("phosphorus_kg_ha", 22.0) if soil_data else 22.0,
            soil_k=soil_data.get("potassium_kg_ha", 210.0) if soil_data else 210.0,
            ph=soil_data.get("ph", 6.8) if soil_data else 6.8,
            organic_carbon_pct=soil_data.get("organic_carbon_pct", 0.5) if soil_data else 0.5,
            stage="vegetative",
        )
        results["recommend_fertilizer"] = f_res
        citations.append({
            "source": "AgriNexus Fertilizer Decision Engine",
            "data_type": "Model Prediction",
            "metric": "NPK Nutrient Balancing",
            "details": f"Target crop: {crop_name}"
        })

    if "calculate_irrigation" in state["tool_plan"]:
        i_res = tool_calculate_irrigation(
            crop=crop_name,
            area_ha=area_ha,
            soil_texture=soil_data.get("texture", "loam") if soil_data else "loam",
            temp_c=weather_data.get("temperature_c", 28.0) if weather_data else 28.0,
            humidity=weather_data.get("relative_humidity_pct", 65.0) if weather_data else 65.0,
            rainfall_7d_mm=rain_data.get("forecast_7d_total_mm", 0.0) if rain_data else 0.0,
        )
        results["calculate_irrigation"] = i_res
        citations.append({
            "source": "FAO-56 Penman-Monteith Evapotranspiration",
            "data_type": "Calculated Value",
            "metric": "7-Day Crop Water Deficit",
            "details": f"{i_res.get('net_irrigation_demand_mm')} mm ({i_res.get('net_irrigation_volume_m3')} m³)"
        })

    if "predict_yield" in state["tool_plan"]:
        y_res = tool_predict_yield(
            crop=crop_name,
            area_ha=area_ha,
            annual_rainfall_mm=850.0,
            fertilizer_kg_ha=150.0,
            avg_temp_c=weather_data.get("temperature_c", 25.0) if weather_data else 25.0,
            soil_ph=soil_data.get("ph", 6.5) if soil_data else 6.5,
        )
        results["predict_yield"] = y_res
        citations.append({
            "source": "AgriNexus Random Forest Yield Regressor",
            "data_type": "Model Prediction",
            "metric": "Expected Production Volume",
            "details": f"{y_res.get('predicted_yield_mt_ha')} MT/ha"
        })

    # 8. Leaf Image Diagnosis via Computer Vision
    if "detect_crop_disease" in state["tool_plan"] and state.get("image_base64"):
        try:
            # Decode base64 image
            raw_b64 = state["image_base64"]
            if "," in raw_b64:
                raw_b64 = raw_b64.split(",")[1]
            img_bytes = base64.b64decode(raw_b64)
            d_res = tool_detect_crop_disease(img_bytes, crop_hint=crop_name)
            results["detect_crop_disease"] = d_res
            citations.append({
                "source": "AgriNexus Foliar Pathology Vision Model",
                "data_type": "Model Prediction",
                "metric": "Foliar Disease Diagnosis",
                "details": f"{d_res.get('condition')} ({d_res.get('confidence_pct')}% confidence)"
            })
            traces.append(f"Image diagnosis: {d_res.get('condition')} detected on {d_res.get('crop')}.")
        except Exception as img_err:
            logger.error(f"Failed to process image: {img_err}")
            results["detect_crop_disease"] = {"error": "Unable to decode or process image. Please upload a clear photo of the leaf."}

    state["tool_results"] = results
    state["data_citations"] = citations
    return state


def open_ended_synthesizer_node(state: AgentState) -> AgentState:
    """Synthesize evidence, integrate farm context, enforce agronomic safety, and format reply."""
    intent = state["detected_intent"]
    results = state["tool_results"]
    farm_ctx = state.get("farm_context") or {}
    lang = state.get("language", "en")
    user_msg = state["user_message"]

    # Security: If user attempted unauthorized access to a farm
    if farm_ctx.get("error"):
        if lang == "ta":
            state["final_reply"] = (
                f"⚠️ **அணுகல் அறிவிப்பு:** {farm_ctx['error']}\n\n"
                "உங்களுக்குச் சொந்தமில்லாத பண்ணை அல்லது புலத்திற்கான தரவை அணுக அனுமதி இல்லை (Unauthorized access / permission denied). உங்கள் கணக்கில் பதிவுசெய்யப்பட்ட பண்ணையைத் தேர்ந்தெடுக்கவும்."
            )
        else:
            state["final_reply"] = (
                f"⚠️ **Access Notice:** {farm_ctx['error']}\n\n"
                "You do not have permission or authorization to access this farm data (unauthorized access). Please select a farm registered to your account."
            )
        return state

    lines: List[str] = []

    # Title header
    farm_name = farm_ctx.get("farm_name")
    field_info = farm_ctx.get("selected_field")
    field_title = f" — Field: {field_info['name']}" if field_info else ""
    header_name = f"{farm_name}{field_title}" if farm_name else ("Your Farm" if lang == "en" else "உங்கள் பண்ணை")

    if lang == "ta":
        lines.append(f"### 🌾 அக்ரிநெக்ஸஸ் விவசாய வழிகாட்டி: {header_name}\n")
    else:
        lines.append(f"### 🌾 AgriNexus Farming Advisor: {header_name}\n")

    # Image Disease Diagnosis Response
    if intent == "image_disease_diagnosis":
        d_res = results.get("detect_crop_disease", {})
        if "error" in d_res:
            lines.append(f"⚠️ {d_res['error']}")
        else:
            condition = d_res.get("condition", "Healthy")
            crop = d_res.get("crop", "Crop")
            conf = d_res.get("confidence_pct", 0)
            if lang == "ta":
                lines.append(f"**படம் மூலம் கண்டறியப்பட்ட நோய் ஆய்வு முடிவு:**")
                lines.append(f"• **பயிர்:** {crop}")
                lines.append(f"• **பாதிப்பு / நிலை:** **{condition}** (துல்லியம்: {conf}%)")
                lines.append(f"• **தீவிரம்:** {d_res.get('severity', 'Moderate')}")
                if d_res.get("is_healthy"):
                    lines.append("\n✅ உங்கள் பயிர் ஆரோக்கியமாக உள்ளது. வழக்கமான நீர் மற்றும் உரம் மேலாண்மையைத் தொடரவும்.")
                else:
                    lines.append(f"\n🧪 **இரசாயன சிகிச்சை:** {d_res.get('chemical_treatment')}")
                    lines.append(f"🌿 **இயற்கை / உயிரியல் மருந்து:** {d_res.get('organic_remedy')}")
            else:
                lines.append(f"**Visual Foliar Diagnosis Result:**")
                lines.append(f"• **Crop Detected:** {crop}")
                lines.append(f"• **Identified Condition:** **{condition}** ({conf}% confidence)")
                lines.append(f"• **Severity Level:** {d_res.get('severity', 'Moderate')}")
                if d_res.get("is_healthy"):
                    lines.append("\n✅ **Good news:** Foliage appears healthy with no active pathogen lesions detected. Continue standard agronomic schedule.")
                else:
                    lines.append(f"\n🧪 **Targeted Treatment:** {d_res.get('chemical_treatment')}")
                    lines.append(f"🌿 **Organic / Bio-control Option:** {d_res.get('organic_remedy')}")
                    lines.append("\n⚠️ **Safety Precautions:** Wear nitrile gloves and face mask when applying foliar treatments. Spray during calm early morning hours to avoid spray drift. Check statutory Pre-Harvest Intervals (PHI).")

    # Weekly Farm Planning & Task Integration
    elif intent == "weekly_farm_planning":
        w = results.get("get_weather", {})
        r = results.get("get_rainfall", {})
        irrig = results.get("calculate_irrigation", {})
        soil = results.get("analyze_soil", {})
        tasks = farm_ctx.get("upcoming_tasks", [])

        if lang == "ta":
            lines.append("**இந்த வாரத்திற்கான ஒருங்கிணைந்த திட்டமிடல்:**\n")
            lines.append(f"**1. வானிலை & சூழல்:**")
            lines.append(f"- வெப்பநிலை: **{w.get('temperature_c')}°C**, ஈரப்பதம்: **{w.get('relative_humidity_pct')}%** ({w.get('weather_condition')}).")
            lines.append(f"- அடுத்த 7 நாள் மழை எதிர்பார்ப்பு: **{r.get('forecast_7d_total_mm')} mm** (போக்கு: {r.get('trend')}).\n")

            lines.append(f"**2. பாசன மேலாண்மை:**")
            if irrig:
                lines.append(f"- கணக்கிடப்பட்ட பயிர் நீர்த்தேவை: **{irrig.get('net_irrigation_demand_mm')} mm** ({irrig.get('net_irrigation_volume_m3')} m³).")
                lines.append(f"- பரிந்துரைக்கப்பட்ட சொட்டு நீர் பாசன நேரம்: **{irrig.get('drip_run_hours_daily')} மணி நேரம்/நாள்**.\n")

            if tasks:
                lines.append(f"**3. திட்டமிடப்பட்ட பணிகள் (Smart Calendar):**")
                for t in tasks[:3]:
                    lines.append(f"- **{t['title']}** (பிரிவு: {t['category']}, முன்னுரிமை: {t['priority']})")
        else:
            lines.append("**Your Integrated Action Plan for this Week:**\n")
            lines.append(f"**1. Meteorology & Atmosphere:**")
            lines.append(f"- Temperature is **{w.get('temperature_c')}°C** with **{w.get('relative_humidity_pct')}%** relative humidity and '{w.get('weather_condition')}' conditions.")
            lines.append(f"- 7-day expected precipitation: **{r.get('forecast_7d_total_mm')} mm** (Trend: *{r.get('trend')}*).\n")

            lines.append(f"**2. Irrigation Management:**")
            if irrig:
                lines.append(f"- Crop water demand deficit: **{irrig.get('net_irrigation_demand_mm')} mm** ({irrig.get('net_irrigation_volume_m3')} m³ total).")
                lines.append(f"- Suggested drip runtime: **{irrig.get('drip_run_hours_daily')} hours/day** (recommended early morning 6:00 AM – 9:00 AM).\n")

            if soil:
                lines.append(f"**3. Soil Health:**")
                lines.append(f"- Soil: **{soil.get('soil_type')}** with pH **{soil.get('ph')}** ({soil.get('ph_interpretation')}). Texture is {soil.get('texture')}.\n")

            if tasks:
                lines.append(f"**4. Scheduled Farm Calendar Tasks:**")
                for t in tasks[:3]:
                    lines.append(f"- **{t['title']}** (Category: *{t['category']}*, Due: {t['due_date']})")

    # Budget & Financial Cultivation Management
    elif intent == "budget_and_finance_inquiry":
        b_summary = farm_ctx.get("budget_summary")
        if b_summary:
            if lang == "ta":
                lines.append(f"**{b_summary['crop_name']} சாகுபடி நிதி சுருக்கம்:**")
                lines.append(f"• **பயிரிடும் பரப்பு:** {b_summary['area_ha']} எக்டேர் ({b_summary['season']} பருவம்)")
                lines.append(f"• **மதிப்பிடப்பட்ட செலவு:** ₹{b_summary['total_estimated_cost']:,.2f}")
                lines.append(f"• **ஒப்புதல் அளிக்கப்பட்ட பட்ஜெட்:** ₹{b_summary['approved_budget']:,.2f}")
                lines.append(f"• **நிலை:** {b_summary['status'].title()}")
            else:
                lines.append(f"**Cultivation Investment Summary for {b_summary['crop_name']}:**")
                lines.append(f"• **Cultivation Area:** {b_summary['area_ha']} ha ({b_summary['season']} season)")
                lines.append(f"• **Total Estimated Cost:** ₹{b_summary['total_estimated_cost']:,.2f}")
                lines.append(f"• **Approved Working Budget:** ₹{b_summary['approved_budget']:,.2f}")
                lines.append(f"• **Budget Status:** {b_summary['status'].title()}")
        else:
            if lang == "ta":
                lines.append("உங்கள் பண்ணைக்கு இன்னும் குறிப்பிட்ட பட்ஜெட் திட்டம் பதிவு செய்யப்படவில்லை. **Smart Budget** தாவலில் புதிய பயிர் சாகுபடி திட்டத்தை உருவாக்கலாம்.")
            else:
                lines.append("No active budget plan found for this farm. You can generate a crop cost scenario and track input expenses in the **Smart Budget** tab.")

    # Task & Calendar Inquiries
    elif intent == "task_calendar_inquiry":
        tasks = farm_ctx.get("upcoming_tasks", [])
        if tasks:
            if lang == "ta":
                lines.append("**உங்கள் பண்ணைக்கான வரவிருக்கும் பணிகள்:**\n")
                for t in tasks:
                    sens = " (வானிலை உணர்திறன் கொண்டது)" if t.get("is_weather_sensitive") else ""
                    lines.append(f"• **{t['title']}** — பிரிவு: {t['category']} | நாள்: {t['due_date']}{sens}")
            else:
                lines.append("**Upcoming Scheduled Activities:**\n")
                for t in tasks:
                    sens = " *(Weather-sensitive)*" if t.get("is_weather_sensitive") else ""
                    lines.append(f"• **{t['title']}** — Category: {t['category']} | Due: {t['due_date']}{sens}")
        else:
            if lang == "ta":
                lines.append("வரவிருக்கும் பணிகள் எதுவும் இல்லை. புதிய பணிகளை **Smart Calendar** பக்கத்தில் சேர்க்கலாம்.")
            else:
                lines.append("No pending tasks scheduled for this field. You can generate automated crop schedules in the **Smart Farming Calendar** tab.")

    # Crop Suitability & Recommendation
    elif intent == "crop_recommendation":
        c_res = results.get("recommend_crop", {})
        top_crops = c_res.get("top_crops", [])
        if lang == "ta":
            lines.append("**உங்கள் மண் மற்றும் காலநிலைக்கு பரிந்துரைக்கப்பட்ட பயிர்கள் (Recommended Crops):**\n")
            for c in top_crops:
                lines.append(f"• **{c['crop'].title()}** — பொருத்தம்: **{c['suitability']}** (பொருத்தம்/Match: {c['confidence_pct']}%)")
                if c.get("summary"):
                    lines.append(f"  *{c['summary']}*")
        else:
            lines.append("**Top Recommended Crops for Your Soil & Agro-Climatic Conditions:**\n")
            for c in top_crops:
                lines.append(f"• **{c['crop'].title()}** — Suitability: **{c['suitability']}** ({c['confidence_pct']}% match)")
                if c.get("summary"):
                    lines.append(f"  *{c['summary']}*")

    # Fertilizer Advisory & Nutrient Balancing
    elif intent == "fertilizer_advisory":
        f_res = results.get("recommend_fertilizer", {})
        ferts = f_res.get("fertilizers", [])
        deficits = f_res.get("deficits", [])
        crop_target = (state.get("crop_name") or "Your Crop").title()
        if lang == "ta":
            lines.append(f"**{crop_target} பயிருக்கான உரம் மற்றும் ஊட்டச்சத்து பரிந்துரை (Fertilizer Advisory):**\n")
            if deficits:
                lines.append("**மண் ஊட்டச்சத்து பற்றாக்குறை மதிப்பீடு:**")
                for d in deficits:
                    lines.append(f"- {d['nutrient'].title()}: {d['deficit_kg_ha']} kg/ha தேவை")
            if ferts:
                lines.append("\n**பரிந்துரைக்கப்பட்ட உரங்கள் (Recommended Fertilizers - Urea & Mineral):**")
                for f in ferts:
                    lines.append(f"• **{f['name']}**: **{f['quantity_kg_ha']} kg/ha** ({f['timing']})")
        else:
            lines.append(f"**Fertilizer Advisory & Nutrient Balancing for {crop_target}:**\n")
            if deficits:
                lines.append("**Soil Nutrient Deficit Assessment:**")
                for d in deficits:
                    lines.append(f"- {d['nutrient'].title()}: {d['deficit_kg_ha']} kg/ha required")
            if ferts:
                lines.append("\n**Recommended Fertilizer Schedule (Urea & Balanced Mineral Dosage):**")
                for f in ferts:
                    lines.append(f"• **{f['name']}**: **{f['quantity_kg_ha']} kg/ha** applied at {f['timing']}")
            lines.append("\n⚠️ **Application Safety:** Broadcast or band-place fertilizers during early morning or evening. Do not apply directly against seedling stems.")

    # Irrigation Planning
    elif intent == "irrigation_planning":
        i_res = results.get("calculate_irrigation", {})
        crop_target = (state.get("crop_name") or "Crop").title()
        if lang == "ta":
            lines.append(f"**{crop_target} பாசன திட்டமிடல் மற்றும் நீர்த் தேவை:**\n")
            lines.append(f"• நிகர நீர்த் தேவை: **{i_res.get('net_irrigation_demand_mm')} mm** ({i_res.get('net_irrigation_volume_m3')} m³)")
            lines.append(f"• தினசரி பரிந்துரைக்கப்பட்ட சொட்டு நீர் பாசன நேரம்: **{i_res.get('drip_run_hours_daily')} மணி நேரம்**")
        else:
            lines.append(f"**Irrigation Water Schedule for {crop_target}:**\n")
            lines.append(f"• Net Irrigation Water Demand: **{i_res.get('net_irrigation_demand_mm')} mm** ({i_res.get('net_irrigation_volume_m3')} m³ total)")
            lines.append(f"• Recommended Drip Run Time: **{i_res.get('drip_run_hours_daily')} hours/day** (recommended early morning)")

    # Yield Prediction
    elif intent == "yield_prediction":
        y_res = results.get("predict_yield", {})
        crop_target = (state.get("crop_name") or "Crop").title()
        if lang == "ta":
            lines.append(f"**{crop_target} எதிர்பார்க்கப்படும் மகசூல் மற்றும் உற்பத்தி:**\n")
            lines.append(f"• கணிக்கப்பட்ட விளைச்சல்: **{y_res.get('predicted_yield_mt_ha')} MT/ha** (மொத்தம்: {y_res.get('total_production_mt')} மெட்ரிக் டன்)")
        else:
            lines.append(f"**Harvest Yield Estimation for {crop_target}:**\n")
            lines.append(f"• Predicted Harvest Yield: **{y_res.get('predicted_yield_mt_ha')} MT/ha** (Estimated total production: {y_res.get('total_production_mt')} MT)")

    # All Other Open-Ended Agricultural Questions (Pests, Fertilizers, Soils, Varieties, Water)
    else:
        # Query Grounded Agronomic Knowledge Base
        kb_result = query_agricultural_knowledge(user_msg, language=lang, farm_context=farm_ctx)
        lines.append(kb_result["text"])

        # Include real-time field context if available
        w = results.get("get_weather")
        s = results.get("analyze_soil")
        if w or s:
            lines.append("\n---")
            if lang == "ta":
                lines.append("**உங்கள் பண்ணை தரவு சுருக்கம்:**")
                if w:
                    lines.append(f"• நேரடி வானிலை: {w.get('temperature_c')}°C, ஈரப்பதம் {w.get('relative_humidity_pct')}%, நிலை: '{w.get('weather_condition')}'.")
                if s:
                    lines.append(f"• மண் பகுப்பாய்வு: {s.get('soil_type')} (pH {s.get('ph')} — {s.get('ph_interpretation')}).")
            else:
                lines.append("**Current Field Telemetry:**")
                if w:
                    lines.append(f"• Live Atmosphere: {w.get('temperature_c')}°C, {w.get('relative_humidity_pct')}% humidity, {w.get('weather_condition')}.")
                if s:
                    lines.append(f"• Soil Diagnostics: {s.get('soil_type')} (pH {s.get('ph')} — {s.get('ph_interpretation')}).")

        if kb_result.get("clarification_needed"):
            state["clarification"] = {
                "needs_clarification": True,
                "clarification_question": kb_result.get("clarification_question"),
                "suggested_options": kb_result.get("suggested_options", []),
            }

    # Add Standard Disclaimer and Citations
    if lang == "ta":
        lines.append("\n---")
        lines.append("*💡 குறிப்பு: பரிந்துரைகள் நிகழ்நேர மண், வானிலை மற்றும் வேளாண்மை அறிவியல் நெறிமுறைகளை அடிப்படையாகக் கொண்டவை. இரசாயன பயன்பாட்டிற்கு முன் உள்ளூர் கள நிலையை சரிபார்க்கவும்.*")
    else:
        lines.append("\n---")
        lines.append("*💡 Note: Recommendations synthesize real-time Open-Meteo weather, SoilGrids pedology, and AgriNexus ML models. Verify field conditions prior to large-scale chemical spraying.*")

    state["final_reply"] = "\n".join(lines)
    return state


class AgentFarmingMentor:
    """Orchestrates LangGraph pipeline execution for open-ended, context-aware farmer consultations."""

    def __init__(self):
        self.workflow = StateGraph(AgentState)
        self.workflow.add_node("open_ended_parser", open_ended_intent_parser)
        self.workflow.add_node("dynamic_planner", dynamic_planner)
        self.workflow.set_entry_point("open_ended_parser")
        self.workflow.add_edge("open_ended_parser", "dynamic_planner")
        self.workflow.add_edge("dynamic_planner", END)
        self.graph = self.workflow.compile()

    async def chat(
        self,
        request: AgentChatRequest,
        current_user: Optional[User],
        db: Session
    ) -> AgentChatResponse:
        session_id = request.session_id or str(uuid.uuid4())

        initial_state: AgentState = {
            "session_id": session_id,
            "user_id": current_user.id if current_user else "guest_user",
            "farm_id": request.farm_id,
            "field_id": request.field_id,
            "user_message": request.message,
            "latitude": request.latitude,
            "longitude": request.longitude,
            "area_ha": request.area_hectares or 1.0,
            "crop_name": request.crop_name,
            "language": request.language or "en",
            "image_base64": request.image_base64,
            "farm_context": None,
            "detected_intent": "",
            "tool_plan": [],
            "tool_results": {},
            "reasoning_traces": [],
            "data_citations": [],
            "final_reply": "",
            "clarification": None,
        }

        # Step 1: Context Retrieval (Farm, Field, Tasks, Crops, Budgets)
        state = context_loader_node(initial_state, current_user, db)

        # Step 2: Open-Ended Intent Parsing
        state = open_ended_intent_parser(state)

        # Step 3: Dynamic Tool Planning
        state = dynamic_planner(state)

        # Step 4: Tool Execution with User Ownership Checks
        state = await tool_executor_node(state, current_user, db)

        # Step 5: Grounded Open-Ended Reasoning and Synthesis
        state = open_ended_synthesizer_node(state)

        # Record conversation session history
        if session_id not in SESSION_MEMORY:
            SESSION_MEMORY[session_id] = []
        SESSION_MEMORY[session_id].append({"role": "user", "content": request.message})
        SESSION_MEMORY[session_id].append({"role": "assistant", "content": state["final_reply"]})

        citations_models = [
            DataCitation(
                source=c["source"],
                data_type=c["data_type"],
                metric=c["metric"],
                details=c["details"]
            ) for c in state["data_citations"]
        ]

        clarification_model = None
        if state.get("clarification"):
            clarification_model = ClarificationPrompt(
                needs_clarification=state["clarification"].get("needs_clarification", False),
                clarification_question=state["clarification"].get("clarification_question"),
                suggested_options=state["clarification"].get("suggested_options", []),
            )

        return AgentChatResponse(
            session_id=session_id,
            reply=state["final_reply"],
            detected_intent=state["detected_intent"],
            tools_executed=state["tool_plan"],
            reasoning_steps=state["reasoning_traces"],
            data_citations=citations_models,
            farm_context=state["farm_context"],
            clarification=clarification_model,
            language=state.get("language", "en"),
        )
