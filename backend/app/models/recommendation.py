from datetime import datetime
from enum import Enum
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator


class CareerDomain(str, Enum):
    SOFTWARE_DEVELOPMENT = "Software Development"
    FULL_STACK_DEVELOPMENT = "Full Stack Development"
    PYTHON_DEVELOPMENT = "Python Development"
    JAVA_DEVELOPMENT = "Java Development"
    DATA_ANALYTICS = "Data Analytics"
    DATA_SCIENCE = "Data Science"
    ARTIFICIAL_INTELLIGENCE = "Artificial Intelligence"
    MACHINE_LEARNING = "Machine Learning"
    CLOUD_COMPUTING = "Cloud Computing"
    DEVOPS = "DevOps"
    CYBERSECURITY = "Cybersecurity"
    NETWORKING = "Networking"
    DATABASE_ADMINISTRATION = "Database Administration"
    UI_UX_DESIGN = "UI/UX Design"
    MOBILE_APP_DEVELOPMENT = "Mobile App Development"
    TESTING_AND_QA = "Testing and QA"


class AptitudeScore(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    domain: CareerDomain
    score: int = Field(ge=0, le=100)


class AptitudeAssessment(BaseModel):
    model_config = ConfigDict(extra="forbid")

    scores: list[AptitudeScore] = Field(min_length=1, max_length=len(CareerDomain))

    @model_validator(mode="after")
    def require_unique_domains(self) -> "AptitudeAssessment":
        domains = [score.domain for score in self.scores]
        if len(domains) != len(set(domains)):
            raise ValueError("Aptitude scores must contain each career domain at most once.")
        return self


class CareerRecommendationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    degree: str = Field(min_length=2, max_length=120)
    department: str = Field(min_length=2, max_length=120)
    graduation_year: int = Field(ge=1970, le=2100)
    technical_skills: list[str] = Field(default_factory=list, max_length=50)
    programming_languages: list[str] = Field(default_factory=list, max_length=30)
    interests: list[str] = Field(default_factory=list, max_length=30)
    preferred_domains: list[CareerDomain] = Field(default_factory=list, max_length=len(CareerDomain))
    experience: str = Field(default="", max_length=4000)
    projects: list[str] = Field(default_factory=list, max_length=20)
    certifications: list[str] = Field(default_factory=list, max_length=30)
    career_goals: list[str] = Field(min_length=1, max_length=10)
    aptitude_assessment: AptitudeAssessment | None = None

    @model_validator(mode="after")
    def validate_graduation_year(self) -> "CareerRecommendationRequest":
        if self.graduation_year > datetime.now().year + 10:
            raise ValueError("Graduation year cannot be more than 10 years in the future.")
        return self

    @model_validator(mode="after")
    def validate_text_lists(self) -> "CareerRecommendationRequest":
        list_fields = (
            self.technical_skills,
            self.programming_languages,
            self.interests,
            self.projects,
            self.certifications,
            self.career_goals,
        )
        if any(len(value) > 500 for values in list_fields for value in values):
            raise ValueError("Each list item must be no longer than 500 characters.")
        if any(not value for values in list_fields for value in values):
            raise ValueError("List items cannot be empty.")
        return self


class CareerScoreWeights(BaseModel):
    model_config = ConfigDict(extra="forbid")

    interest_match: float = Field(ge=0, le=1)
    technical_skill_match: float = Field(ge=0, le=1)
    education_match: float = Field(ge=0, le=1)
    career_goal_match: float = Field(ge=0, le=1)
    aptitude_match: float = Field(ge=0, le=1)

    @model_validator(mode="after")
    def weights_must_sum_to_one(self) -> "CareerScoreWeights":
        if abs(sum(self.model_dump().values()) - 1.0) > 1e-6:
            raise ValueError("Career score weights must sum to 1.")
        return self


class CareerScoreBreakdown(BaseModel):
    interest_match: int = Field(ge=0, le=100)
    technical_skill_match: int = Field(ge=0, le=100)
    education_match: int = Field(ge=0, le=100)
    career_goal_match: int = Field(ge=0, le=100)
    aptitude_match: int = Field(ge=0, le=100)


class BeginnerProject(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=3, max_length=120)
    description: str = Field(min_length=20, max_length=600)
    skills_practiced: list[str] = Field(min_length=1, max_length=8)


class TimelinePhase(BaseModel):
    model_config = ConfigDict(extra="forbid")

    duration_weeks: int = Field(ge=1, le=24)
    focus: str = Field(min_length=3, max_length=120)
    milestones: list[str] = Field(min_length=1, max_length=5)


class GeminiCareerInsight(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    career_domain: CareerDomain
    fit_explanation: str = Field(min_length=30, max_length=1200)
    learning_difficulty: Literal["low", "moderate", "high"]
    difficulty_explanation: str = Field(min_length=20, max_length=600)
    beginner_projects: list[BeginnerProject] = Field(min_length=1, max_length=3)
    preparation_timeline: list[TimelinePhase] = Field(min_length=3, max_length=6)
    verified_resource_ids: list[str] = Field(max_length=5)

    @model_validator(mode="after")
    def validate_timeline(self) -> "GeminiCareerInsight":
        total_weeks = sum(phase.duration_weeks for phase in self.preparation_timeline)
        if total_weeks < 4 or total_weeks > 52:
            raise ValueError("Preparation timeline must total between 4 and 52 weeks.")
        if len(self.verified_resource_ids) != len(set(self.verified_resource_ids)):
            raise ValueError("Verified resource IDs must be unique for each career.")
        return self


class GeminiCareerInsightResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    recommendations: list[GeminiCareerInsight] = Field(min_length=5, max_length=5)

    @model_validator(mode="after")
    def require_unique_career_domains(self) -> "GeminiCareerInsightResponse":
        domains = [recommendation.career_domain for recommendation in self.recommendations]
        if len(domains) != len(set(domains)):
            raise ValueError("Gemini must return each selected career domain exactly once.")
        return self


class VerifiedResource(BaseModel):
    resource_id: str
    title: str
    resource_type: str
    provider: str | None = None
    url: str
    description: str | None = None


class CareerRecommendationItem(BaseModel):
    career_domain: CareerDomain
    career_path: str
    compatibility_score: float = Field(ge=0, le=100)
    score_breakdown: CareerScoreBreakdown
    matching_skills: list[str]
    missing_skills: list[str]
    fit_explanation: str
    learning_difficulty: Literal["low", "moderate", "high"]
    difficulty_explanation: str
    required_technologies: list[str]
    beginner_projects: list[BeginnerProject]
    verified_certifications: list[VerifiedResource]
    verified_learning_resources: list[VerifiedResource]
    relevant_job_roles: list[str]
    preparation_timeline_weeks: int = Field(ge=4, le=52)
    preparation_timeline: list[TimelinePhase]


class AIUsageSummary(BaseModel):
    model: str
    prompt_tokens: int = Field(ge=0)
    output_tokens: int = Field(ge=0)
    total_tokens: int = Field(ge=0)


class CareerRecommendationResponse(BaseModel):
    recommendation_id: UUID
    generated_at: datetime
    score_weights: CareerScoreWeights
    scoring_note: str
    recommendations: list[CareerRecommendationItem] = Field(min_length=5, max_length=5)
    usage: AIUsageSummary


class CareerRecommendationHistoryResponse(BaseModel):
    items: list[CareerRecommendationResponse]


class AIUsageEventResponse(BaseModel):
    event_id: str
    uid: str
    feature: str
    model: str
    status: Literal["succeeded", "failed", "invalid_response"]
    prompt_tokens: int = Field(ge=0)
    output_tokens: int = Field(ge=0)
    total_tokens: int = Field(ge=0)
    duration_ms: int = Field(ge=0)
    created_at: datetime
    error_category: str | None = None


class AIUsageHistoryResponse(BaseModel):
    items: list[AIUsageEventResponse]
