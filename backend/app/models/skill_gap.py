import re
from enum import Enum

from pydantic import BaseModel, ConfigDict, Field, model_validator

from backend.app.models.recommendation import CareerDomain


class ProficiencyLevel(str, Enum):
    NOT_STARTED = "not_started"
    BEGINNER = "beginner"
    INTERMEDIATE = "intermediate"
    ADVANCED = "advanced"


class SkillPriority(str, Enum):
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"


class CurrentSkill(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    skill: str = Field(min_length=2, max_length=100)
    proficiency: ProficiencyLevel

    @model_validator(mode="after")
    def require_started_skill(self) -> "CurrentSkill":
        if self.proficiency is ProficiencyLevel.NOT_STARTED:
            raise ValueError("Current skills must have beginner, intermediate, or advanced proficiency.")
        return self


class SkillGapRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    career_domain: CareerDomain
    current_skills: list[CurrentSkill] = Field(default_factory=list, max_length=100)

    @model_validator(mode="after")
    def require_unique_skills(self) -> "SkillGapRequest":
        normalized = [
            re.sub(r"[^a-z0-9]+", " ", skill.skill.casefold()).strip()
            for skill in self.current_skills
        ]
        if len(normalized) != len(set(normalized)):
            raise ValueError("Current skills must not contain duplicates.")
        return self


class SkillGapItem(BaseModel):
    skill: str
    current_proficiency: ProficiencyLevel
    required_proficiency: ProficiencyLevel
    priority: SkillPriority
    estimated_learning_hours: int = Field(ge=0, le=500)
    match_percentage: int = Field(ge=0, le=100)


class SkillGapAnalysisResponse(BaseModel):
    career_domain: CareerDomain
    career_path: str
    skill_match_percentage: int = Field(ge=0, le=100)
    total_estimated_learning_hours: int = Field(ge=0, le=10000)
    strong_skills: list[SkillGapItem]
    missing_skills: list[SkillGapItem]
    beginner_skills: list[SkillGapItem]
    intermediate_skills: list[SkillGapItem]
    advanced_skills: list[SkillGapItem]
    required_skills: list[SkillGapItem]
    recommended_learning_order: list[str]
    unmatched_skills: list[str]
