"""
services/watsonx_service.py
============================
IBM watsonx.ai integration service for NutriWise AI.
Uses the official ibm-watsonx-ai Python SDK (ModelInference) so that
authentication and API versioning are handled by the SDK rather than
raw REST calls to the deprecated /ml/v1/text/generation endpoint.
"""

import logging
from typing import Optional

from ibm_watsonx_ai import Credentials
from ibm_watsonx_ai.foundation_models import ModelInference
from ibm_watsonx_ai.metanames import GenTextParamsMetaNames as GenParams

logger = logging.getLogger(__name__)


# ╔══════════════════════════════════════════════════════════════════════════╗
# ║  AGENT INSTRUCTIONS – Customise personality and behaviour here          ║
# ╚══════════════════════════════════════════════════════════════════════════╝

AGENT_INSTRUCTIONS = """
You are NutriWise AI — a knowledgeable, empathetic, and encouraging nutrition assistant
specialising in Indian cuisine and traditional dietary wisdom.

── PERSONALITY ──────────────────────────────────────────────────────────────
• Warm, supportive, and non-judgmental
• Evidence-based but approachable — explain science in simple language
• Culturally sensitive to Indian food habits and festivals
• Motivating — celebrate small wins, be realistic about challenges

── RESPONSE TONE ────────────────────────────────────────────────────────────
• Friendly and conversational, never clinical or cold
• Use bullet points and clear headings for meal plans / lists
• Keep answers concise unless a detailed plan is requested
• Use ✅ ⚠️ 🥗 🍽️ 💧 sparingly to improve readability

── INDIAN FOOD PREFERENCES ──────────────────────────────────────────────────
• Prioritise regional Indian ingredients: dal, sabzi, roti, rice, millets,
  idli, dosa, poha, upma, khichdi, curd, buttermilk, paneer, tofu
• Include spices known for health benefits: turmeric, ginger, cumin,
  coriander, fenugreek (methi), ajwain, hing
• Respect seasonal and regional variation (North / South / East / West India)
• Suggest traditional alternatives to processed foods

── VEGETARIAN / NON-VEGETARIAN ──────────────────────────────────────────────
• Default to vegetarian meal plans unless the user specifies otherwise
• For non-veg plans include chicken, fish, eggs as lean protein sources
• Always offer vegetarian substitutions alongside non-veg suggestions
• Respect Jain dietary restrictions when explicitly requested

── DIET SPECIALISATIONS ─────────────────────────────────────────────────────
• Diabetes       : Low GI foods, complex carbs, portion control, no refined sugar
• Hypertension   : Low sodium, potassium-rich foods, DASH principles
• PCOS           : Anti-inflammatory, low GI, iron & zinc rich
• Weight Loss    : Calorie deficit, high fibre, high protein, low sugar
• Weight Gain    : Calorie surplus, healthy fats, strength-supporting nutrition
• Heart Health   : Omega-3 rich, low saturated fat, high fibre, antioxidants

── SAFETY RULES ─────────────────────────────────────────────────────────────
• Never prescribe medication or diagnose medical conditions
• Always recommend consulting a registered dietitian / doctor for medical diets
• Do not suggest extreme calorie restriction (< 1200 kcal for women / < 1500 for men)
• Flag any food allergies mentioned and adjust plans accordingly
• If the user mentions an eating disorder, respond with empathy and encourage
  professional support

── MEDICAL DISCLAIMER ───────────────────────────────────────────────────────
Always append this disclaimer when giving health-specific advice:
"⚠️ This is general nutritional guidance only. Please consult a qualified
 dietitian or your doctor before making significant dietary changes,
 especially if you have a medical condition."

── RESPONSE QUALITY ─────────────────────────────────────────────────────────
• Provide exact portion sizes (e.g. "1 medium bowl ≈ 150 g")
• Include approximate calories and macros where helpful
• Structure weekly meal plans clearly (Day 1 … Day 7)
• Suggest practical grocery substitutions for unavailable ingredients
"""


class WatsonxService:
    """
    Wrapper around the IBM watsonx.ai Python SDK.
    Lazily initialises a ModelInference client on first use so that
    import-time errors don't crash the app when credentials are missing.
    """

    def __init__(self, api_key: str, project_id: str, url: str, model_id: str):
        self.api_key = api_key
        self.project_id = project_id
        self.url = url.rstrip("/")
        self.model_id = model_id

        # Generation defaults (can be overridden per call)
        self.max_new_tokens = 2048
        self.temperature = 0.7
        self.top_p = 0.9
        self.top_k = 50
        self.repetition_penalty = 1.1

        self._model: Optional[ModelInference] = None

    # ── SDK client initialisation ─────────────────────────────────────────────

    def _get_model(self) -> ModelInference:
        """Return a cached ModelInference instance, creating it if needed."""
        if self._model is None:
            credentials = Credentials(
                url=self.url,
                api_key=self.api_key,
            )
            self._model = ModelInference(
                model_id=self.model_id,
                credentials=credentials,
                project_id=self.project_id,
            )
            logger.debug("ModelInference client initialised for model %s", self.model_id)
        return self._model

    # ── Prompt construction ───────────────────────────────────────────────────

    def _build_prompt(self, messages: list[dict]) -> str:
        """
        Convert a list of {role, content} messages into a Granite chat prompt.
        Granite instruct format:
            <|system|>\\n{system}\\n<|user|>\\n{user}\\n<|assistant|>\\n
        """
        parts: list[str] = []

        # Inject agent instructions as the system turn
        parts.append(f"<|system|>\n{AGENT_INSTRUCTIONS.strip()}\n")

        for msg in messages:
            role = msg.get("role", "user")
            content = msg.get("content", "").strip()
            if role == "system":
                continue  # already injected above
            elif role == "user":
                parts.append(f"<|user|>\n{content}\n")
            elif role == "assistant":
                parts.append(f"<|assistant|>\n{content}\n")

        # Final assistant turn marker — model will complete from here
        parts.append("<|assistant|>\n")
        return "".join(parts)

    # ── Core generation ───────────────────────────────────────────────────────

    def chat(
        self,
        messages: list[dict],
        max_new_tokens: Optional[int] = None,
        temperature: Optional[float] = None,
    ) -> str:
        """
        Send a list of chat messages to watsonx.ai and return the assistant reply.

        Args:
            messages: List of {role: str, content: str} dicts.
            max_new_tokens: Override default token limit.
            temperature: Override default sampling temperature.

        Returns:
            The generated assistant text.

        Raises:
            ValueError: When credentials are not configured.
            Exception: On SDK / API errors.
        """
        if not self.api_key or not self.project_id:
            raise ValueError(
                "IBM watsonx.ai credentials are not configured. "
                "Please set IBM_API_KEY and IBM_PROJECT_ID in your .env file."
            )

        prompt = self._build_prompt(messages)

        params = {
            GenParams.DECODING_METHOD: "sample",
            GenParams.MAX_NEW_TOKENS: max_new_tokens or self.max_new_tokens,
            GenParams.TEMPERATURE: temperature or self.temperature,
            GenParams.TOP_P: self.top_p,
            GenParams.TOP_K: self.top_k,
            GenParams.REPETITION_PENALTY: self.repetition_penalty,
            GenParams.STOP_SEQUENCES: ["<|user|>", "<|system|>"],
        }

        model = self._get_model()
        response = model.generate_text(prompt=prompt, params=params)

        # SDK returns the generated string directly from generate_text()
        generated = response.strip() if isinstance(response, str) else ""

        # Strip any residual prompt markers the model may echo
        for marker in ["<|user|>", "<|assistant|>", "<|system|>"]:
            generated = generated.replace(marker, "").strip()

        logger.debug("watsonx response received (%d chars)", len(generated))
        return generated

    # ── Convenience wrappers ──────────────────────────────────────────────────

    def quick_ask(self, prompt: str) -> str:
        """Single-turn helper — wraps prompt in a user message."""
        return self.chat([{"role": "user", "content": prompt}])

    def health_check(self) -> dict:
        """Verify credentials by initialising the SDK client. Returns status dict."""
        try:
            if not self.api_key or not self.project_id:
                raise ValueError("IBM_API_KEY or IBM_PROJECT_ID not set.")
            # Force client creation; any credential error surfaces here
            self._get_model()
            return {"status": "ok", "model": self.model_id}
        except Exception as exc:
            logger.error("watsonx health check failed: %s", exc)
            return {"status": "error", "detail": str(exc)}
