from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

from backend.app.models.recommendation import CareerDomain


class ResumeAnalysisRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    career_domains: list[CareerDomain] = Field(min_length=1, max_length=5)

    @model_validator(mode="after")
    def require_unique_career_domains(self) -> "ResumeAnalysisRequest":
        if len(self.career_domains) != len(set(self.career_domains)):
            raise ValueError("Career domains must be unique.")
        return self


class ResumeEducationEntry(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    qualification: str = Field(min_length=2, max_length=160)
    institution: str | None = Field(default=None, max_length=160)
    dates: str | None = Field(default=None, max_length=80)
    details: list[str] = Field(default_factory=list, max_length=8)


class ResumeProjectEntry(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: str = Field(min_length=2, max_length=160)
    description: str = Field(min_length=8, max_length=600)
    technologies: list[str] = Field(default_factory=list, max_length=15)


class ResumeExperienceEntry(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    role: str = Field(min_length=2, max_length=160)
    organization: str | None = Field(default=None, max_length=160)
    dates: str | None = Field(default=None, max_length=80)
    achievements: list[str] = Field(default_factory=list, max_length=10)


class ResumeLanguageIssue(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    original_text: str = Field(min_length=2, max_length=240)
    suggested_text: str = Field(min_length=2, max_length=240)
    issue_type: Literal["spelling", "grammar", "clarity", "punctuation"]
    explanation: str = Field(min_length=3, max_length=240)


class GeminiResumeAnalysis(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    professional_summary: str | None = Field(default=None, max_length=800)
    education: list[ResumeEducationEntry] = Field(default_factory=list, max_length=10)
    skills: list[str] = Field(default_factory=list, max_length=80)
    projects: list[ResumeProjectEntry] = Field(default_factory=list, max_length=20)
    experience: list[ResumeExperienceEntry] = Field(default_factory=list, max_length=20)
    certifications: list[str] = Field(default_factory=list, max_length=30)
    missing_sections: list[
        Literal[
            "contact_information",
            "professional_summary",
            "education",
            "skills",
            "experience",
            "projects",
            "certifications",
        ]
    ] = Field(default_factory=list, max_length=7)
    readability_assessment: Literal["clear", "moderate", "dense"]
    readability_notes: str = Field(min_length=10, max_length=800)
    formatting_issues: list[str] = Field(default_factory=list, max_length=15)
    language_issues: list[ResumeLanguageIssue] = Field(default_factory=list, max_length=30)
    improvement_recommendations: list[str] = Field(min_length=1, max_length=12)
    improved_resume_draft: str = Field(min_length=50, max_length=15000)


class ResumePersonalDetails(BaseModel):
    full_name: str | None = None
    email: str | None = None
    phone: str | None = None
    location: str | None = None
    links: list[str] = Field(default_factory=list, max_length=10)


class ResumeCareerMatch(BaseModel):
    career_domain: CareerDomain
    career_path: str
    matching_skills: list[str]
    missing_skills: list[str]


class ResumeAnalysisResponse(BaseModel):
    resume_id: str
    original_name: str
    analyzed_at: datetime
    personal_details: ResumePersonalDetails
    professional_summary: str | None = None
    education: list[ResumeEducationEntry]
    skills: list[str]
    projects: list[ResumeProjectEntry]
    experience: list[ResumeExperienceEntry]
    certifications: list[str]
    missing_sections: list[str]
    readability_assessment: Literal["clear", "moderate", "dense"]
    readability_notes: str
    formatting_issues: list[str]
    language_issues: list[ResumeLanguageIssue]
    improvement_recommendations: list[str]
    improved_resume_draft: str
    career_role_matches: list[ResumeCareerMatch]
    extracted_page_count: int = Field(ge=1, le=100)
    extracted_word_count: int = Field(ge=1)
    text_was_truncated: bool
    limitations: str


class JobDescriptionAnalysisRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    description: str = Field(min_length=50, max_length=12000)
    resume_id: UUID | None = None


class GeminiPreparationStep(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    title: str = Field(min_length=3, max_length=140)
    action: str = Field(min_length=12, max_length=500)
    rationale: str = Field(min_length=8, max_length=320)


class GeminiJobDescriptionAnalysis(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    job_title: str = Field(min_length=2, max_length=160)
    required_skills: list[str] = Field(default_factory=list, max_length=50)
    qualifications: list[str] = Field(default_factory=list, max_length=30)
    experience_requirements: list[str] = Field(default_factory=list, max_length=20)
    responsibilities: list[str] = Field(default_factory=list, max_length=30)
    keywords: list[str] = Field(default_factory=list, max_length=60)
    preparation_plan: list[GeminiPreparationStep] = Field(min_length=1, max_length=12)


class JobDescriptionAnalysisResponse(BaseModel):
    analysis_id: str
    description: str
    job_title: str
    required_skills: list[str]
    qualifications: list[str]
    experience_requirements: list[str]
    responsibilities: list[str]
    keywords: list[str]
    matching_skills: list[str]
    missing_skills: list[str]
    matching_qualifications: list[str]
    missing_qualifications: list[str]
    matching_experience_requirements: list[str]
    missing_experience_requirements: list[str]
    preparation_plan: list[GeminiPreparationStep]
    resume_id: str | None = None
    analyzed_at: datetime
    limitations: str


class JobDescriptionHistoryResponse(BaseModel):
    items: list[JobDescriptionAnalysisResponse]
