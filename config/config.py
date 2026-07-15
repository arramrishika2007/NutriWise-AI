"""
config/config.py
================
Central configuration module for NutriWise AI.
Loads all settings from environment variables via python-dotenv.
"""

import os
from dotenv import load_dotenv

# Load .env into os.environ before anything else
load_dotenv()


class Config:
    """Base configuration shared by all environments."""

    # ── Flask ────────────────────────────────────────────────────────────────
    SECRET_KEY: str = os.getenv("FLASK_SECRET_KEY", "dev-secret-key-change-in-production")
    DEBUG: bool = os.getenv("FLASK_DEBUG", "False").lower() == "true"
    PORT: int = int(os.getenv("FLASK_PORT", 5000))

    # ── IBM watsonx.ai ───────────────────────────────────────────────────────
    IBM_API_KEY: str = os.getenv("IBM_API_KEY", "")
    IBM_PROJECT_ID: str = os.getenv("IBM_PROJECT_ID", "")
    IBM_WATSONX_URL: str = os.getenv("IBM_WATSONX_URL", "https://us-south.ml.cloud.ibm.com")
    IBM_MODEL_ID: str = os.getenv("IBM_MODEL_ID", "ibm/granite-8b-code-instruct")

    # ── App Settings ─────────────────────────────────────────────────────────
    APP_NAME: str = os.getenv("APP_NAME", "NutriWise AI")
    MAX_HISTORY_LENGTH: int = int(os.getenv("MAX_HISTORY_LENGTH", 20))
    SESSION_TIMEOUT: int = int(os.getenv("SESSION_TIMEOUT_MINUTES", 60))

    # ── IBM Token Endpoint ───────────────────────────────────────────────────
    IBM_TOKEN_URL: str = "https://iam.cloud.ibm.com/identity/token"

    # ── Generation Parameters ────────────────────────────────────────────────
    MAX_NEW_TOKENS: int = 2048
    TEMPERATURE: float = 0.7
    TOP_P: float = 0.9
    TOP_K: int = 50
    REPETITION_PENALTY: float = 1.1


class DevelopmentConfig(Config):
    DEBUG = True


class ProductionConfig(Config):
    DEBUG = False
    # In production you should set a strong SECRET_KEY via env var


# ── Selector ─────────────────────────────────────────────────────────────────
config_map = {
    "development": DevelopmentConfig,
    "production": ProductionConfig,
}

env = os.getenv("FLASK_ENV", "development")
active_config = config_map.get(env, DevelopmentConfig)
