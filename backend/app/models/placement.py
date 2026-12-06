from datetime import date, datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator

from backend.app.core.authorization import Role


class StudentSummary(BaseModel):
    uid: str
    full_name: str
    email: str | None = None
    department: str | None = None
    graduation_year: int | None = None
    degree: str | None = None
    interests: list[str] = Field(default_factory=list)
    career_interests: list[str] = Field(default_factory=list)
    missing_skills: list[str] = Field(default_factory=list)
    skill_match_percentage: int | None = Field(default=None, ge=0, le=100)
    roadmap_progress: int | None = Field(default=None, ge=0, le=100)
    resume_status: Literal["not_submitted", "uploaded", "analyzed"] = "not_submitted"
    interview_average: int | None = Field(default=None, ge=0, le=100)
    readiness_score: int | None = Field(default=None, ge=0, le=100)


class StudentDirectoryResponse(BaseModel):
    items: list[StudentSummary]
    total: int
    truncated: bool = False


class DepartmentCreate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: str = Field(min_length=2, max_length=100)
    code: str | None = Field(default=None, max_length=24)
    college_id: str | None = Field(default=None, min_length=1, max_length=128)
    status: Literal["active", "inactive"] = "active"


class DepartmentUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: str | None = Field(default=None, min_length=2, max_length=100)
    code: str | None = Field(default=None, max_length=24)
    status: Literal["active", "inactive"] | None = None


class TrainingProgramCreate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: str = Field(min_length=3, max_length=120)
    description: str = Field(min_length=10, max_length=2000)
    provider: str | None = Field(default=None, max_length=120)
    starts_on: date
    ends_on: date
    department_ids: list[str] = Field(default_factory=list, max_length=100)
    target_graduation_years: list[int] = Field(default_factory=list, max_length=10)
    capacity: int | None = Field(default=None, ge=1, le=10000)
    status: Literal["draft", "published"] = "draft"

    @model_validator(mode="after")
    def validate_dates_and_targets(self) -> "TrainingProgramCreate":
        if self.ends_on < self.starts_on:
            raise ValueError("ends_on must be on or after starts_on.")
        if len(set(self.department_ids)) != len(self.department_ids):
            raise ValueError("department_ids must be unique.")
        if len(set(self.target_graduation_years)) != len(self.target_graduation_years):
            raise ValueError("target_graduation_years must be unique.")
        return self


class TrainingProgramUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: str | None = Field(default=None, min_length=3, max_length=120)
    description: str | None = Field(default=None, min_length=10, max_length=2000)
    provider: str | None = Field(default=None, max_length=120)
    starts_on: date | None = None
    ends_on: date | None = None
    department_ids: list[str] | None = Field(default=None, max_length=100)
    target_graduation_years: list[int] | None = Field(default=None, max_length=10)
    capacity: int | None = Field(default=None, ge=1, le=10000)
    status: Literal["draft", "published", "closed"] | None = None

    @model_validator(mode="after")
    def validate_dates_and_targets(self) -> "TrainingProgramUpdate":
        if self.starts_on and self.ends_on and self.ends_on < self.starts_on:
            raise ValueError("ends_on must be on or after starts_on.")
        if self.department_ids is not None and len(set(self.department_ids)) != len(self.department_ids):
            raise ValueError("department_ids must be unique.")
        if (
            self.target_graduation_years is not None
            and len(set(self.target_graduation_years)) != len(self.target_graduation_years)
        ):
            raise ValueError("target_graduation_years must be unique.")
        return self


class TrainingEnrollmentCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    student_uids: list[str] = Field(min_length=1, max_length=300)

    @model_validator(mode="after")
    def validate_unique_students(self) -> "TrainingEnrollmentCreate":
        if len(set(self.student_uids)) != len(self.student_uids):
            raise ValueError("student_uids must be unique.")
        return self


class TrainingEnrollmentUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    progress_percentage: int = Field(ge=0, le=100)
    status: Literal["enrolled", "in_progress", "completed", "withdrawn"]


class PlacementEligibility(BaseModel):
    model_config = ConfigDict(extra="forbid")

    department_ids: list[str] = Field(default_factory=list, max_length=100)
    graduation_years: list[int] = Field(default_factory=list, max_length=10)
    minimum_readiness_score: int | None = Field(default=None, ge=0, le=100)
    required_skills: list[str] = Field(default_factory=list, max_length=50)


class PlacementDriveCreate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    company_name: str = Field(min_length=2, max_length=160)
    role_title: str = Field(min_length=2, max_length=160)
    location: str | None = Field(default=None, max_length=160)
    description: str = Field(min_length=10, max_length=4000)
    application_deadline: datetime
    eligibility: PlacementEligibility = Field(default_factory=PlacementEligibility)
    status: Literal["draft", "published", "closed"] = "draft"


class PlacementDriveUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    company_name: str | None = Field(default=None, min_length=2, max_length=160)
    role_title: str | None = Field(default=None, min_length=2, max_length=160)
    location: str | None = Field(default=None, max_length=160)
    description: str | None = Field(default=None, min_length=10, max_length=4000)
    application_deadline: datetime | None = None
    eligibility: PlacementEligibility | None = None
    status: Literal["draft", "published", "closed"] | None = None


class ApplicationStatusUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["under_review", "shortlisted", "rejected", "selected"]
    notes: str | None = Field(default=None, max_length=1000)


class StudentApplicationCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    resume_id: str | None = Field(default=None, max_length=128)
    answers: dict[str, str] = Field(default_factory=dict, max_length=30)

    @model_validator(mode="after")
    def validate_answers(self) -> "StudentApplicationCreate":
        if any(not question.strip() or len(question) > 120 for question in self.answers):
            raise ValueError("Application question labels must contain 1 to 120 characters.")
        if any(len(answer) > 3000 for answer in self.answers.values()):
            raise ValueError("Application answers cannot exceed 3000 characters.")
        return self


class CollegeCreate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: str = Field(min_length=2, max_length=160)
    location: str | None = Field(default=None, max_length=160)
    domain: str | None = Field(default=None, max_length=120)
    status: Literal["active", "inactive"] = "active"


class CollegeUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: str | None = Field(default=None, min_length=2, max_length=160)
    location: str | None = Field(default=None, max_length=160)
    domain: str | None = Field(default=None, max_length=120)
    status: Literal["active", "inactive"] | None = None


class UserInvitationCreate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    email: EmailStr
    display_name: str = Field(min_length=2, max_length=80)
    role: Literal[Role.STUDENT, Role.PLACEMENT_OFFICER]
    college_id: str = Field(min_length=1, max_length=128)


class CatalogueEntryCreate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: str = Field(min_length=2, max_length=160)
    description: str | None = Field(default=None, max_length=2000)
    category: str | None = Field(default=None, max_length=100)
    status: Literal["active", "inactive"] = "active"
    metadata: dict[str, Any] = Field(default_factory=dict)


class CatalogueEntryUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: str | None = Field(default=None, min_length=2, max_length=160)
    description: str | None = Field(default=None, max_length=2000)
    category: str | None = Field(default=None, max_length=100)
    status: Literal["active", "inactive"] | None = None
    metadata: dict[str, Any] | None = None


class SystemSettingsUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    maintenance_mode: bool | None = None
    support_email: EmailStr | None = None
    maximum_upload_megabytes: int | None = Field(default=None, ge=1, le=50)
    allowed_ai_features: list[str] | None = Field(default=None, max_length=30)


class ReportResponse(BaseModel):
    report_type: str
    generated_at: datetime
    filters: dict[str, Any] = Field(default_factory=dict)
    rows: list[dict[str, Any]]
