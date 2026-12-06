from functools import lru_cache

from google import genai
from google.genai import Client

from backend.app.core.config import settings


@lru_cache(maxsize=1)
def get_gemini_client() -> Client:
    if not settings.gemini_api_key:
        raise RuntimeError("GEMINI_API_KEY must be configured before using Gemini.")
    return genai.Client(api_key=settings.gemini_api_key)
