from datetime import datetime
from enum import Enum
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from backend.app.models.recommendation import CareerDomain, VerifiedResource
from backend.app.models.skill_gap import CurrentSkill


class RoadmapDuration(str, Enum):
    DAYS_30 = "30_days"
    DAYS_60 = "60_days"
    DAYS_90 = "90_days"
    MONTHS_3 = "3_months"
    MONTHS_6 = "6_months"
    MONTHS_12 = "12_months"
    CUSTOM = "custom"


_PRESET_DAYS = {
    RoadmapDuration.DAYS_30: 30,
    RoadmapDuration.DAYS_60: 60,
    RoadmapDuration.DAYS_90: 90,
    RoadmapDuration.MONTHS_3: 90,
    RoadmapDuration.MONTHS_6: 180,
    RoadmapDuration.MONTHS_12: 365,
}


class RoadmapGenerationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    career_domain: CareerDomain
    duration: RoadmapDuration
    custom_duration_days: int | None = Field(default=None, ge=7, le=365)
    current_skills: list[CurrentSkill] = Field(default_factory=list, max_length=100)
    study_hours_per_week: int = Field(default=8, ge=2, le=40)
    focus_notes: str = Field(default="", max_length=1000)

    @model_validator(mode="after")
    def validate_duration(self) -> "RoadmapGenerationRequest":
        if self.duration is RoadmapDuration.CUSTOM:
            if self.custom_duration_days is None:
                raise ValueError("Custom roadmaps require custom_duration_days.")
        elif self.custom_duration_days is not None:
            raise ValueError("custom_duration_days is only valid for a custom roadmap.")
        return self

    @property
    def duration_days(self) -> int:
        if self.duration is RoadmapDuration.CUSTOM:
            return self.custom_duration_days or 0
        return _PRESET_DAYS[self.duration]

    @property
    def duration_label(self) -> str:
        if self.duration is RoadmapDuration.CUSTOM:
            return f"{self.duration_days}-day custom plan"
        return {
            RoadmapDuration.DAYS_30: "30-day plan",
            RoadmapDuration.DAYS_60: "60-day plan",
            RoadmapDuration.DAYS_90: "90-day plan",
            RoadmapDuration.MONTHS_3: "3-month plan",
            RoadmapDuration.MONTHS_6: "6-month plan",
            RoadmapDuration.MONTHS_12: "12-month plan",
        }[self.duration]


class RoadmapRegenerationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    current_skills: list[CurrentSkill] | None = Field(default=None, max_length=100)
    focus_notes: str = Field(default="", max_length=1000)


class RoadmapProgressUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    item_type: Literal[
        "task",
        "assignment",
        "project",
        "milestone",
        "assessment",
        "certification",
    ]
    item_id: str = Field(min_length=1, max_length=100)
    completed: bool


class RoadmapTaskDraft(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    day_in_week: int = Field(ge=1, le=7)
    title: str = Field(min_length=3, max_length=120)
    description: str = Field(min_length=12, max_length=320)
    estimated_minutes: int = Field(ge=15, le=240)


class RoadmapAssignmentDraft(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    title: str = Field(min_length=3, max_length=120)
    instructions: str = Field(min_length=20, max_length=500)
    deliverable: str = Field(min_length=3, max_length=180)


class RoadmapMilestoneDraft(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    title: str = Field(min_length=3, max_length=120)
    evidence: str = Field(min_length=8, max_length=240)


class RoadmapAssessmentDraft(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    title: str = Field(min_length=3, max_length=120)
    instructions: str = Field(min_length=15, max_length=360)
    success_criteria: list[str] = Field(min_length=1, max_length=5)


class RoadmapWeekDraft(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    week_number: int = Field(ge=1, le=53)
    weekly_goal: str = Field(min_length=8, max_length=220)
    learning_topics: list[str] = Field(min_length=1, max_length=6)
    technologies: list[str] = Field(max_length=8)
    daily_tasks: list[RoadmapTaskDraft] = Field(min_length=1, max_length=7)
    learning_resource_ids: list[str] = Field(max_length=3)
    practical_assignment: RoadmapAssignmentDraft
    milestone: RoadmapMilestoneDraft
    assessment: RoadmapAssessmentDraft

    @model_validator(mode="after")
    def require_unique_days_and_resources(self) -> "RoadmapWeekDraft":
        task_days = [task.day_in_week for task in self.daily_tasks]
        if len(task_days) != len(set(task_days)):
            raise ValueError("Roadmap daily tasks must use unique days in each week.")
        if len(self.learning_resource_ids) != len(set(self.learning_resource_ids)):
            raise ValueError("Roadmap resources must be unique within a week.")
        return self


class RoadmapProjectDraft(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    title: str = Field(min_length=3, max_length=120)
    description: str = Field(min_length=20, max_length=600)
    skills_practiced: list[str] = Field(min_length=1, max_length=8)
    week_start: int = Field(ge=1, le=53)
    week_end: int = Field(ge=1, le=53)

    @model_validator(mode="after")
    def validate_week_range(self) -> "RoadmapProjectDraft":
        if self.week_end < self.week_start:
            raise ValueError("Project week_end must be on or after week_start.")
        return self


class GeminiRoadmapPlan(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    overview: str = Field(min_length=40, max_length=1200)
    weekly_plans: list[RoadmapWeekDraft] = Field(min_length=1, max_length=53)
    projects: list[RoadmapProjectDraft] = Field(min_length=1, max_length=12)
    verified_certification_ids: list[str] = Field(max_length=10)

    @model_validator(mode="after")
    def require_unique_certifications(self) -> "GeminiRoadmapPlan":
        if len(self.verified_certification_ids) != len(set(self.verified_certification_ids)):
            raise ValueError("Certification resource IDs must be unique.")
        return self


class RoadmapTask(BaseModel):
    id: str
    day_in_week: int
    title: str
    description: str
    estimated_minutes: int
    completed: bool = False


class RoadmapAssignment(BaseModel):
    id: str
    title: str
    instructions: str
    deliverable: str
    completed: bool = False


class RoadmapMilestone(BaseModel):
    id: str
    title: str
    evidence: str
    completed: bool = False


class RoadmapAssessment(BaseModel):
    id: str
    title: str
    instructions: str
    success_criteria: list[str]
    completed: bool = False


class RoadmapWeek(BaseModel):
    week_number: int
    weekly_goal: str
    learning_topics: list[str]
    technologies: list[str]
    daily_tasks: list[RoadmapTask]
    learning_resources: list[VerifiedResource]
    practical_assignment: RoadmapAssignment
    milestone: RoadmapMilestone
    assessment: RoadmapAssessment


class RoadmapProject(BaseModel):
    id: str
    title: str
    description: str
    skills_practiced: list[str]
    week_start: int
    week_end: int
    completed: bool = False


class RoadmapProgress(BaseModel):
    percentage: int = Field(ge=0, le=100)
    completed_items: int = Field(ge=0)
    total_items: int = Field(ge=0)
    completed_certification_ids: list[str] = Field(default_factory=list)


class RoadmapResponse(BaseModel):
    roadmap_id: str
    source_roadmap_id: str | None = None
    status: Literal["active", "completed", "superseded"]
    career_domain: CareerDomain
    career_path: str
    duration: RoadmapDuration
    duration_label: str
    duration_days: int = Field(ge=7, le=365)
    weekly_study_hours: int = Field(ge=2, le=40)
    overview: str
    weekly_plans: list[RoadmapWeek] = Field(min_length=1, max_length=53)
    projects: list[RoadmapProject] = Field(min_length=1, max_length=12)
    certifications: list[VerifiedResource]
    progress: RoadmapProgress
    generated_at: datetime
    updated_at: datetime


class RoadmapHistoryResponse(BaseModel):
    items: list[RoadmapResponse]
