"""
utils/nutrition_helpers.py
===========================
Pure-Python utility functions for BMI, calorie, water-intake,
and meal-plan calculations. No external dependencies.
"""

from __future__ import annotations
import math
from typing import Optional


# ── BMI ──────────────────────────────────────────────────────────────────────

def calculate_bmi(weight_kg: float, height_cm: float) -> dict:
    """
    Calculate Body Mass Index and return a result dict.

    Returns:
        {
            "bmi": float,
            "category": str,
            "color": str,        # Bootstrap color class
            "advice": str,
        }
    """
    if height_cm <= 0 or weight_kg <= 0:
        raise ValueError("Weight and height must be positive numbers.")

    height_m = height_cm / 100.0
    bmi = round(weight_kg / (height_m ** 2), 1)

    if bmi < 18.5:
        category, color, advice = (
            "Underweight",
            "warning",
            "Consider increasing calorie intake with nutrient-dense foods. "
            "Focus on healthy fats, proteins, and complex carbohydrates.",
        )
    elif bmi < 25.0:
        category, color, advice = (
            "Normal Weight",
            "success",
            "Great job! Maintain your weight with a balanced diet and regular activity.",
        )
    elif bmi < 30.0:
        category, color, advice = (
            "Overweight",
            "warning",
            "Aim for a moderate calorie deficit (300–500 kcal/day) through a balanced diet "
            "and 150+ min/week of moderate exercise.",
        )
    else:
        category, color, advice = (
            "Obese",
            "danger",
            "Consult a healthcare professional for a personalised weight-management plan. "
            "Focus on whole foods, portion control, and gradual activity increases.",
        )

    return {"bmi": bmi, "category": category, "color": color, "advice": advice}


# ── Calorie Calculator (Mifflin-St Jeor) ────────────────────────────────────

ACTIVITY_MULTIPLIERS = {
    "sedentary":        1.2,
    "light":            1.375,
    "moderate":         1.55,
    "very_active":      1.725,
    "extra_active":     1.9,
}

ACTIVITY_LABELS = {
    "sedentary":    "Sedentary (little / no exercise)",
    "light":        "Lightly active (1–3 days / week)",
    "moderate":     "Moderately active (3–5 days / week)",
    "very_active":  "Very active (6–7 days / week)",
    "extra_active": "Extra active (twice/day or hard manual labour)",
}

GOAL_ADJUSTMENTS = {
    "lose_weight":  -500,
    "maintain":     0,
    "gain_weight":  +500,
}


def calculate_calories(
    weight_kg: float,
    height_cm: float,
    age: int,
    gender: str,               # "male" | "female"
    activity_level: str,       # key from ACTIVITY_MULTIPLIERS
    goal: str = "maintain",    # key from GOAL_ADJUSTMENTS
) -> dict:
    """
    Estimate daily calorie needs using the Mifflin-St Jeor equation.

    Returns a dict with bmr, tdee, target, macros, and a breakdown.
    """
    gender = gender.lower()
    if gender == "male":
        bmr = 10 * weight_kg + 6.25 * height_cm - 5 * age + 5
    else:
        bmr = 10 * weight_kg + 6.25 * height_cm - 5 * age - 161

    multiplier = ACTIVITY_MULTIPLIERS.get(activity_level, 1.2)
    tdee = bmr * multiplier
    adjustment = GOAL_ADJUSTMENTS.get(goal, 0)
    target = max(1200 if gender == "female" else 1500, round(tdee + adjustment))

    # Macro split (balanced default)
    protein_g = round((target * 0.25) / 4)
    carbs_g   = round((target * 0.45) / 4)
    fat_g     = round((target * 0.30) / 9)

    return {
        "bmr":       round(bmr),
        "tdee":      round(tdee),
        "target":    target,
        "goal":      goal,
        "macros": {
            "protein_g":  protein_g,
            "carbs_g":    carbs_g,
            "fat_g":      fat_g,
        },
        "breakdown": {
            "breakfast":  round(target * 0.25),
            "lunch":      round(target * 0.35),
            "dinner":     round(target * 0.30),
            "snacks":     round(target * 0.10),
        },
    }


# ── Water Intake ─────────────────────────────────────────────────────────────

def calculate_water_intake(
    weight_kg: float,
    activity_level: str = "moderate",
    climate: str = "temperate",  # "hot" adds extra
) -> dict:
    """
    Estimate daily water intake (litres) using the 35 ml/kg baseline.
    Adjusts for activity and climate.
    """
    base_ml = weight_kg * 35

    activity_extra = {
        "sedentary": 0,
        "light":     200,
        "moderate":  400,
        "very_active": 600,
        "extra_active": 800,
    }.get(activity_level, 300)

    climate_extra = 300 if climate == "hot" else 0

    total_ml = base_ml + activity_extra + climate_extra
    total_l  = round(total_ml / 1000, 1)
    glasses  = math.ceil(total_ml / 250)  # 1 glass ≈ 250 ml

    return {
        "litres":  total_l,
        "ml":      round(total_ml),
        "glasses": glasses,
        "tips": [
            "Start your day with 2 glasses of water.",
            "Keep a 1-litre bottle visible on your desk.",
            "Drink 1 glass before each meal.",
            "Include coconut water or buttermilk for electrolytes.",
            "Limit caffeinated drinks to 2–3 cups/day.",
        ],
    }


# ── Food Substitutions ───────────────────────────────────────────────────────

SUBSTITUTION_MAP: dict[str, list[dict]] = {
    "white rice": [
        {"item": "Brown rice",     "benefit": "Higher fibre, lower GI"},
        {"item": "Millets (bajra, jowar, ragi)", "benefit": "Rich in minerals, low GI"},
        {"item": "Cauliflower rice", "benefit": "Very low carb, high fibre"},
        {"item": "Quinoa",         "benefit": "Complete protein, high fibre"},
    ],
    "white bread": [
        {"item": "Whole wheat roti", "benefit": "Higher fibre, fewer calories"},
        {"item": "Multigrain bread", "benefit": "Complex carbs, vitamins"},
        {"item": "Ragi roti",        "benefit": "Calcium-rich, low GI"},
    ],
    "sugar": [
        {"item": "Jaggery (in moderation)", "benefit": "Iron & minerals, lower GI"},
        {"item": "Dates",                   "benefit": "Natural sweetener with fibre"},
        {"item": "Stevia",                  "benefit": "Zero calorie natural sweetener"},
    ],
    "butter": [
        {"item": "Ghee (small amounts)", "benefit": "Healthy fats, aids digestion"},
        {"item": "Avocado",              "benefit": "Heart-healthy monounsaturated fats"},
        {"item": "Nut butters",          "benefit": "Protein + healthy fats"},
    ],
    "maida (all-purpose flour)": [
        {"item": "Whole wheat atta",     "benefit": "High fibre, vitamins B"},
        {"item": "Besan (chickpea flour)", "benefit": "High protein, gluten-free"},
        {"item": "Almond flour",         "benefit": "Low carb, high protein"},
        {"item": "Oat flour",            "benefit": "Beta-glucan, heart healthy"},
    ],
    "full fat milk": [
        {"item": "Low-fat milk",    "benefit": "Same calcium, fewer calories"},
        {"item": "Soy milk",        "benefit": "Plant protein, lactose-free"},
        {"item": "Oat milk",        "benefit": "Cholesterol-free, creamy"},
    ],
    "fried snacks": [
        {"item": "Roasted chana",     "benefit": "High protein, low fat"},
        {"item": "Fox nuts (makhana)", "benefit": "Low calorie, high protein"},
        {"item": "Sprouts chaat",     "benefit": "High protein, digestive enzymes"},
    ],
}


def get_substitutions(food_item: str) -> list[dict]:
    """Return healthy substitution suggestions for a given food item."""
    food_lower = food_item.lower().strip()
    for key, subs in SUBSTITUTION_MAP.items():
        if key in food_lower or food_lower in key:
            return subs
    # Generic fallback
    return [
        {"item": "Whole grain alternative", "benefit": "Higher fibre and nutrients"},
        {"item": "Fresh vegetables",        "benefit": "Lower calories, high micronutrients"},
        {"item": "Legumes / pulses",        "benefit": "Plant protein and fibre"},
    ]


# ── Input Validation ─────────────────────────────────────────────────────────

def validate_profile(data: dict) -> tuple[bool, list[str]]:
    """
    Validate a family member profile dict.
    Returns (is_valid: bool, errors: list[str]).
    """
    errors: list[str] = []

    name = data.get("name", "").strip()
    if not name:
        errors.append("Name is required.")

    try:
        age = int(data.get("age", 0))
        if not 1 <= age <= 120:
            errors.append("Age must be between 1 and 120.")
    except (ValueError, TypeError):
        errors.append("Age must be a valid number.")

    try:
        weight = float(data.get("weight", 0))
        if not 1 <= weight <= 500:
            errors.append("Weight must be between 1 and 500 kg.")
    except (ValueError, TypeError):
        errors.append("Weight must be a valid number.")

    try:
        height = float(data.get("height", 0))
        if not 50 <= height <= 300:
            errors.append("Height must be between 50 and 300 cm.")
    except (ValueError, TypeError):
        errors.append("Height must be a valid number.")

    gender = data.get("gender", "").lower()
    if gender not in ("male", "female", "other"):
        errors.append("Gender must be male, female, or other.")

    return len(errors) == 0, errors


def sanitise_message(text: str, max_length: int = 2000) -> str:
    """Basic sanitisation of user chat messages."""
    return text.strip()[:max_length]
