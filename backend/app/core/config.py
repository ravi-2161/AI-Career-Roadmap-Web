from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "AI Career Roadmap Generator API"
    app_env: str = "development"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    career_score_weight_interest: float = Field(default=0.35, ge=0, le=1)
    career_score_weight_technical_skill: float = Field(default=0.30, ge=0, le=1)
    career_score_weight_education: float = Field(default=0.15, ge=0, le=1)
    career_score_weight_career_goal: float = Field(default=0.10, ge=0, le=1)
    career_score_weight_aptitude: float = Field(default=0.10, ge=0, le=1)
    firebase_project_id: str = ""
    firebase_storage_bucket: str = ""
    google_application_credentials: str = ""
    cors_origins: list[str] = [
        "http://localhost:5500",
        "http://127.0.0.1:5500",
        "http://localhost",
        "https://localhost",
    ]

    @model_validator(mode="after")
    def career_score_weights_must_sum_to_one(self) -> "Settings":
        weights = (
            self.career_score_weight_interest,
            self.career_score_weight_technical_skill,
            self.career_score_weight_education,
            self.career_score_weight_career_goal,
            self.career_score_weight_aptitude,
        )
        if abs(sum(weights) - 1.0) > 1e-6:
            raise ValueError("Career score weights must sum to 1.")
        return self

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
