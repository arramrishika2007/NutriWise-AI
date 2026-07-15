"""
app.py
======
NutriWise AI – Main Flask Application Entry Point
All routes, API endpoints, and session management live here.
"""

import json
import logging
from datetime import datetime

from flask import (
    Flask,
    render_template,
    request,
    session,
    jsonify,
    redirect,
    url_for,
    flash,
)

from config import Config
from services import WatsonxService
from utils import (
    calculate_bmi,
    calculate_calories,
    calculate_water_intake,
    get_substitutions,
    validate_profile,
    sanitise_message,
    ACTIVITY_LABELS,
)

# ── Logging ───────────────────────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s – %(message)s",
)
logger = logging.getLogger(__name__)

# ── Flask App Factory ─────────────────────────────────────────────────────────
app = Flask(__name__)
app.secret_key = Config.SECRET_KEY
app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"

# ── watsonx Service ───────────────────────────────────────────────────────────
watsonx = WatsonxService(
    api_key=Config.IBM_API_KEY,
    project_id=Config.IBM_PROJECT_ID,
    url=Config.IBM_WATSONX_URL,
    model_id=Config.IBM_MODEL_ID,
)
logger.info("watsonx model: %s | url: %s", Config.IBM_MODEL_ID, Config.IBM_WATSONX_URL)

# ── Helpers ───────────────────────────────────────────────────────────────────

def get_history() -> list[dict]:
    return session.get("chat_history", [])


def save_history(history: list[dict]) -> None:
    session["chat_history"] = history[-Config.MAX_HISTORY_LENGTH:]
    session.modified = True


def get_family_profiles() -> list[dict]:
    return session.get("family_profiles", [])


def save_family_profiles(profiles: list[dict]) -> None:
    session["family_profiles"] = profiles
    session.modified = True


def get_water_log() -> dict:
    today = datetime.now().strftime("%Y-%m-%d")
    log = session.get("water_log", {})
    if log.get("date") != today:
        log = {"date": today, "glasses": 0, "target": 8}
    return log


def save_water_log(log: dict) -> None:
    session["water_log"] = log
    session.modified = True


# ═════════════════════════════════════════════════════════════════════════════
#  PAGE ROUTES
# ═════════════════════════════════════════════════════════════════════════════

@app.route("/")
def index():
    """Landing / Dashboard page."""
    return render_template(
        "index.html",
        app_name=Config.APP_NAME,
        model_id=Config.IBM_MODEL_ID,
        family_profiles=get_family_profiles(),
        water_log=get_water_log(),
        chat_history=get_history(),
    )


@app.route("/chat")
def chat_page():
    """AI Nutrition Chatbot page."""
    return render_template(
        "chat.html",
        app_name=Config.APP_NAME,
        chat_history=get_history(),
    )


@app.route("/meal-planner")
def meal_planner_page():
    """Weekly Meal Planner page."""
    return render_template(
        "meal_planner.html",
        app_name=Config.APP_NAME,
        family_profiles=get_family_profiles(),
    )


@app.route("/calculators")
def calculators_page():
    """BMI & Calorie Calculator page."""
    return render_template(
        "calculators.html",
        app_name=Config.APP_NAME,
        activity_labels=ACTIVITY_LABELS,
    )


@app.route("/family")
def family_page():
    """Family Profile Management page."""
    return render_template(
        "family.html",
        app_name=Config.APP_NAME,
        profiles=get_family_profiles(),
    )


@app.route("/substitutions")
def substitutions_page():
    """Healthy Food Substitutions page."""
    return render_template("substitutions.html", app_name=Config.APP_NAME)


# ═════════════════════════════════════════════════════════════════════════════
#  API ROUTES – Chat
# ═════════════════════════════════════════════════════════════════════════════

@app.route("/api/chat", methods=["POST"])
def api_chat():
    """
    POST /api/chat
    Body: { "message": str, "member_id": int|null }
    Returns: { "reply": str, "timestamp": str }
    """
    data = request.get_json(silent=True) or {}
    user_msg = sanitise_message(data.get("message", ""))

    if not user_msg:
        return jsonify({"error": "Message cannot be empty."}), 400

    history = get_history()

    # Optionally personalise with a family member's context
    member_id = data.get("member_id")
    context_prefix = ""
    if member_id is not None:
        profiles = get_family_profiles()
        try:
            member = profiles[int(member_id)]
            context_prefix = (
                f"[Context: Answering for {member['name']}, "
                f"age {member['age']}, gender {member['gender']}, "
                f"weight {member['weight']} kg, height {member['height']} cm"
                + (f", conditions: {member.get('conditions', 'none')}" if member.get("conditions") else "")
                + (f", allergies: {member.get('allergies', 'none')}" if member.get("allergies") else "")
                + f", diet preference: {member.get('diet_pref', 'vegetarian')}]\n\n"
            )
        except (IndexError, KeyError, ValueError):
            pass  # silently ignore bad member_id

    enriched_msg = context_prefix + user_msg

    # Build messages list for watsonx
    messages = history[-10:] + [{"role": "user", "content": enriched_msg}]

    try:
        reply = watsonx.chat(messages)
    except ValueError as exc:
        logger.warning("Credential error: %s", exc)
        return jsonify({"error": str(exc)}), 503
    except Exception as exc:
        logger.error("watsonx error: %s", exc, exc_info=True)
        return jsonify({"error": "AI service is temporarily unavailable. Please try again."}), 503

    # Persist history (store original message, not enriched)
    history.append({"role": "user", "content": user_msg})
    history.append({"role": "assistant", "content": reply})
    save_history(history)

    return jsonify({"reply": reply, "timestamp": datetime.now().isoformat()})


@app.route("/api/chat/clear", methods=["POST"])
def api_chat_clear():
    """Clear conversation history."""
    session.pop("chat_history", None)
    return jsonify({"status": "cleared"})


# ═════════════════════════════════════════════════════════════════════════════
#  API ROUTES – Meal Planner
# ═════════════════════════════════════════════════════════════════════════════

@app.route("/api/meal-plan", methods=["POST"])
def api_meal_plan():
    """
    POST /api/meal-plan
    Body: {
        "member_id": int|null,
        "diet_type": str,         # "vegetarian" | "non-vegetarian" | "vegan" | "jain"
        "plan_type": str,         # "daily" | "weekly"
        "goal": str,              # "weight_loss" | "weight_gain" | "maintenance" | ...
        "conditions": str,        # comma-separated medical conditions
        "calories": int|null,
        "allergies": str,
    }
    """
    data = request.get_json(silent=True) or {}

    diet_type  = data.get("diet_type", "vegetarian")
    plan_type  = data.get("plan_type", "weekly")
    goal       = data.get("goal", "balanced")
    conditions = data.get("conditions", "")
    calories   = data.get("calories", "")
    allergies  = data.get("allergies", "")

    # Build a rich prompt
    prompt_parts = [
        f"Create a detailed {plan_type} Indian {diet_type} meal plan.",
        f"Goal: {goal.replace('_', ' ').title()}.",
    ]
    if calories:
        prompt_parts.append(f"Target: approximately {calories} kcal/day.")
    if conditions:
        prompt_parts.append(f"Medical conditions to consider: {conditions}.")
    if allergies:
        prompt_parts.append(f"Food allergies/intolerances: {allergies}.")

    prompt_parts += [
        "Include breakfast, mid-morning snack, lunch, evening snack, and dinner for each day.",
        "Provide approximate calories per meal.",
        "Use common Indian ingredients and traditional recipes.",
        "Add a grocery shopping list at the end.",
        "Format clearly with Day headings and meal sections.",
    ]

    prompt = " ".join(prompt_parts)

    try:
        plan = watsonx.quick_ask(prompt)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 503
    except Exception as exc:
        logger.error("Meal plan error: %s", exc, exc_info=True)
        return jsonify({"error": "Could not generate meal plan. Please try again."}), 503

    return jsonify({"plan": plan, "generated_at": datetime.now().isoformat()})


# ═════════════════════════════════════════════════════════════════════════════
#  API ROUTES – Calculators
# ═════════════════════════════════════════════════════════════════════════════

@app.route("/api/bmi", methods=["POST"])
def api_bmi():
    """POST /api/bmi  Body: { weight_kg, height_cm }"""
    data = request.get_json(silent=True) or {}
    try:
        weight = float(data["weight_kg"])
        height = float(data["height_cm"])
        result = calculate_bmi(weight, height)
    except (KeyError, TypeError, ValueError) as exc:
        return jsonify({"error": f"Invalid input: {exc}"}), 400

    # Enrich with AI tip
    try:
        tip = watsonx.quick_ask(
            f"Give one short actionable nutrition tip for someone with BMI {result['bmi']} "
            f"({result['category']}). Keep it under 60 words."
        )
        result["ai_tip"] = tip
    except Exception:
        result["ai_tip"] = result["advice"]

    return jsonify(result)


@app.route("/api/calories", methods=["POST"])
def api_calories():
    """POST /api/calories  Body: { weight_kg, height_cm, age, gender, activity_level, goal }"""
    data = request.get_json(silent=True) or {}
    try:
        result = calculate_calories(
            weight_kg=float(data["weight_kg"]),
            height_cm=float(data["height_cm"]),
            age=int(data["age"]),
            gender=data["gender"],
            activity_level=data["activity_level"],
            goal=data.get("goal", "maintain"),
        )
    except (KeyError, TypeError, ValueError) as exc:
        return jsonify({"error": f"Invalid input: {exc}"}), 400

    return jsonify(result)


@app.route("/api/water", methods=["POST"])
def api_water():
    """POST /api/water  Body: { weight_kg, activity_level, climate }"""
    data = request.get_json(silent=True) or {}
    try:
        result = calculate_water_intake(
            weight_kg=float(data["weight_kg"]),
            activity_level=data.get("activity_level", "moderate"),
            climate=data.get("climate", "temperate"),
        )
    except (TypeError, ValueError) as exc:
        return jsonify({"error": f"Invalid input: {exc}"}), 400

    return jsonify(result)


# ═════════════════════════════════════════════════════════════════════════════
#  API ROUTES – Water Tracker
# ═════════════════════════════════════════════════════════════════════════════

@app.route("/api/water/log", methods=["GET"])
def api_water_log_get():
    return jsonify(get_water_log())


@app.route("/api/water/log", methods=["POST"])
def api_water_log_post():
    """POST /api/water/log  Body: { action: "add"|"reset", target: int|null }"""
    data = request.get_json(silent=True) or {}
    log = get_water_log()

    action = data.get("action", "add")
    if action == "add":
        log["glasses"] = min(log["glasses"] + 1, 30)
    elif action == "remove":
        log["glasses"] = max(log["glasses"] - 1, 0)
    elif action == "reset":
        log["glasses"] = 0
    elif action == "set_target":
        log["target"] = max(1, int(data.get("target", 8)))

    save_water_log(log)
    return jsonify(log)


# ═════════════════════════════════════════════════════════════════════════════
#  API ROUTES – Family Profiles
# ═════════════════════════════════════════════════════════════════════════════

@app.route("/api/family", methods=["GET"])
def api_family_get():
    return jsonify(get_family_profiles())


@app.route("/api/family", methods=["POST"])
def api_family_add():
    """Add or update a family member profile."""
    data = request.get_json(silent=True) or {}
    is_valid, errors = validate_profile(data)
    if not is_valid:
        return jsonify({"errors": errors}), 400

    profiles = get_family_profiles()
    member_id = data.get("id")

    profile = {
        "id":          member_id if member_id is not None else len(profiles),
        "name":        data["name"].strip(),
        "age":         int(data["age"]),
        "gender":      data["gender"].lower(),
        "weight":      float(data["weight"]),
        "height":      float(data["height"]),
        "diet_pref":   data.get("diet_pref", "vegetarian"),
        "conditions":  data.get("conditions", ""),
        "allergies":   data.get("allergies", ""),
        "goal":        data.get("goal", "maintain"),
        "avatar":      data.get("avatar", "👤"),
        "created_at":  datetime.now().isoformat(),
    }

    if member_id is not None:
        try:
            profiles[int(member_id)] = profile
        except IndexError:
            profiles.append(profile)
    else:
        profile["id"] = len(profiles)
        profiles.append(profile)

    save_family_profiles(profiles)
    return jsonify({"status": "saved", "profile": profile})


@app.route("/api/family/<int:member_id>", methods=["DELETE"])
def api_family_delete(member_id: int):
    profiles = get_family_profiles()
    if 0 <= member_id < len(profiles):
        profiles.pop(member_id)
        # Re-index ids
        for i, p in enumerate(profiles):
            p["id"] = i
        save_family_profiles(profiles)
        return jsonify({"status": "deleted"})
    return jsonify({"error": "Profile not found."}), 404


# ═════════════════════════════════════════════════════════════════════════════
#  API ROUTES – Substitutions & Diet Recommendations
# ═════════════════════════════════════════════════════════════════════════════

@app.route("/api/substitutions", methods=["POST"])
def api_substitutions():
    """POST /api/substitutions  Body: { food_item: str }"""
    data = request.get_json(silent=True) or {}
    food_item = data.get("food_item", "").strip()
    if not food_item:
        return jsonify({"error": "food_item is required."}), 400

    local_subs = get_substitutions(food_item)

    try:
        ai_text = watsonx.quick_ask(
            f"Suggest 3 healthy Indian substitutes for '{food_item}' in 80 words or less. "
            "Include the health benefit of each."
        )
    except Exception:
        ai_text = ""

    return jsonify({"food_item": food_item, "substitutions": local_subs, "ai_insight": ai_text})


@app.route("/api/diet-recommendation", methods=["POST"])
def api_diet_recommendation():
    """
    POST /api/diet-recommendation
    Body: { condition: str, member_id: int|null }
    """
    data = request.get_json(silent=True) or {}
    condition = data.get("condition", "").strip()
    if not condition:
        return jsonify({"error": "condition is required."}), 400

    prompt = (
        f"Provide detailed Indian dietary guidelines for managing {condition}. "
        "Include: foods to eat, foods to avoid, sample day meal plan, "
        "key nutrients to focus on, and lifestyle tips. "
        "Keep it practical with Indian ingredients."
    )

    try:
        recommendation = watsonx.quick_ask(prompt)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 503
    except Exception as exc:
        logger.error("Diet rec error: %s", exc, exc_info=True)
        return jsonify({"error": "Could not generate recommendation."}), 503

    return jsonify({"condition": condition, "recommendation": recommendation})


# ═════════════════════════════════════════════════════════════════════════════
#  API ROUTES – Health Check
# ═════════════════════════════════════════════════════════════════════════════

@app.route("/api/health")
def api_health():
    status = watsonx.health_check()
    http_code = 200 if status["status"] == "ok" else 503
    return jsonify(status), http_code


# ═════════════════════════════════════════════════════════════════════════════
#  Error Handlers
# ═════════════════════════════════════════════════════════════════════════════

@app.errorhandler(404)
def not_found(e):
    if request.path.startswith("/api/"):
        return jsonify({"error": "Endpoint not found."}), 404
    return render_template("errors/404.html", app_name=Config.APP_NAME), 404


@app.errorhandler(500)
def server_error(e):
    logger.error("Internal server error: %s", e)
    if request.path.startswith("/api/"):
        return jsonify({"error": "Internal server error."}), 500
    return render_template("errors/500.html", app_name=Config.APP_NAME), 500


# ═════════════════════════════════════════════════════════════════════════════
#  Entry Point
# ═════════════════════════════════════════════════════════════════════════════

if __name__ == "__main__":
    logger.info("Starting %s on port %d", Config.APP_NAME, Config.PORT)
    app.run(
        host="0.0.0.0",
        port=Config.PORT,
        debug=Config.DEBUG,
    )
