from datetime import datetime
from enum import Enum
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class InterviewCategory(str, Enum):
    HR = "hr"
    TECHNICAL = "technical"
    PYTHON = "python"
    JAVA = "java"
    WEB_DEVELOPMENT = "web_development"
    DATABASE = "database"
    CLOUD_COMPUTING = "cloud_computing"
    DEVOPS = "devops"
    NETWORKING = "networking"
    CYBERSECURITY = "cybersecurity"
    PROJECT_BASED = "project_based"


class InterviewDifficulty(str, Enum):
    BEGINNER = "beginner"
    INTERMEDIATE = "intermediate"
    ADVANCED = "advanced"


class InterviewStartRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    category: InterviewCategory
    difficulty: InterviewDifficulty
    question_count: int = Field(default=5, ge=3, le=10)


class InterviewAnswerRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    question_id: str = Field(min_length=1, max_length=64)
    answer: str = Field(min_length=1, max_length=6000)


class GeminiInterviewQuestion(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    prompt: str = Field(min_length=12, max_length=800)
    topic: str = Field(min_length=2, max_length=100)


class GeminiInterviewQuestionSet(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    questions: list[GeminiInterviewQuestion] = Field(min_length=3, max_length=10)


class InterviewDimensionScores(BaseModel):
    model_config = ConfigDict(extra="forbid")

    technical_accuracy: int = Field(ge=0, le=5)
    clarity: int = Field(ge=0, le=5)
    relevance: int = Field(ge=0, le=5)
    problem_solving: int = Field(ge=0, le=5)
    communication_quality: int = Field(ge=0, le=5)


class GeminiInterviewEvaluation(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    scores: InterviewDimensionScores
    feedback: str = Field(min_length=12, max_length=1200)
    strengths: list[str] = Field(max_length=5)
    improvement_suggestions: list[str] = Field(min_length=1, max_length=6)
    topic_needs_work: bool


class InterviewEvaluation(BaseModel):
    scores: InterviewDimensionScores
    overall_score: int = Field(ge=0, le=100)
    feedback: str
    strengths: list[str]
    improvement_suggestions: list[str]
    weak_topics: list[str]
    interpretation_note: str


class GeminiInterviewRoadmapItem(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    title: str = Field(min_length=3, max_length=120)
    action: str = Field(min_length=12, max_length=500)
    success_signal: str = Field(min_length=8, max_length=240)


class GeminiInterviewReport(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    summary: str = Field(min_length=30, max_length=1200)
    strengths: list[str] = Field(min_length=1, max_length=6)
    improvement_roadmap: list[GeminiInterviewRoadmapItem] = Field(
        min_length=2,
        max_length=8,
    )


class InterviewReport(BaseModel):
    overall_score: int = Field(ge=0, le=100)
    dimension_scores: dict[
        Literal[
            "technical_accuracy",
            "clarity",
            "relevance",
            "problem_solving",
            "communication_quality",
        ],
        int,
    ]
    performance_summary: str
    strengths: list[str]
    weak_topics: list[str]
    improvement_roadmap: list[GeminiInterviewRoadmapItem]
    completed_at: datetime
    interpretation_note: str


class InterviewQuestionResult(BaseModel):
    question_id: str
    prompt: str
    topic: str
    answer: str | None = None
    evaluation: InterviewEvaluation | None = None


class InterviewSessionResponse(BaseModel):
    interview_id: str
    category: InterviewCategory
    difficulty: InterviewDifficulty
    question_count: int = Field(ge=3, le=10)
    answered_count: int = Field(ge=0, le=10)
    current_question_number: int | None = Field(default=None, ge=1, le=10)
    status: Literal["in_progress", "completed"]
    questions: list[InterviewQuestionResult]
    report: InterviewReport | None = None
    created_at: datetime
    updated_at: datetime

    @model_validator(mode="after")
    def validate_answer_count(self) -> "InterviewSessionResponse":
        if self.answered_count > self.question_count:
            raise ValueError("answered_count cannot exceed question_count.")
        return self


class InterviewHistoryItem(BaseModel):
    interview_id: str
    category: InterviewCategory
    difficulty: InterviewDifficulty
    question_count: int
    answered_count: int
    status: Literal["in_progress", "completed"]
    overall_score: int | None = Field(default=None, ge=0, le=100)
    created_at: datetime
    updated_at: datetime


class InterviewHistoryResponse(BaseModel):
    items: list[InterviewHistoryItem]
