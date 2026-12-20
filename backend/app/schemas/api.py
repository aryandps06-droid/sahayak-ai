from __future__ import annotations

from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field


class AuthRegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=255)
    password: str = Field(..., min_length=8, max_length=128)
    preferred_language: str = Field(default="en", pattern="^(en|hi|or)$")


class AuthLoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=255)
    password: str = Field(..., min_length=1, max_length=128)


class UserProfileOut(BaseModel):
    id: int
    name: str
    email: str
    preferred_language: str


class AuthResponse(BaseModel):
    token: str
    user: UserProfileOut


class CreateConversationRequest(BaseModel):
    title: Optional[str] = Field(default=None, max_length=200)
    language: str = Field(default="en", pattern="^(en|hi|or)$")

    model_config = {
        "json_schema_extra": {
            "examples": [
                {
                    "title": "Odisha welfare query",
                    "language": "en",
                }
            ]
        }
    }


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)
    language: str = Field(default="en", pattern="^(en|hi|or)$")
    conversation_id: Optional[int] = Field(
        default=None,
        ge=1,
        description="Existing conversation ID (>= 1), or null/omitted to automatically create a new conversation.",
        examples=[None],
    )
    regenerate: bool = False

    model_config = {
        "json_schema_extra": {
            "examples": [
                {
                    "message": "Which government schemes are available in Odisha?",
                    "language": "en",
                    "conversation_id": None,
                    "regenerate": False,
                }
            ]
        }
    }


class SourceReferenceOut(BaseModel):
    item_type: str
    item_id: int
    title: str
    official_url: str
    source_name: str
    source_url: str = ""
    verification_status: str
    last_verified: str


class MessageOut(BaseModel):
    id: int
    role: str
    content: str
    sources: List[SourceReferenceOut] = Field(default_factory=list)
    created_at: datetime


class ConversationSummaryOut(BaseModel):
    id: int
    title: str
    language: str
    created_at: datetime
    updated_at: datetime
    last_message: Optional[str] = None


class ConversationDetailOut(BaseModel):
    id: int
    title: str
    language: str
    created_at: datetime
    updated_at: datetime
    messages: List[MessageOut]


class ChatResponse(BaseModel):
    conversation_id: int
    user_message: MessageOut
    assistant_message: MessageOut
    model: str


class SchemeOut(BaseModel):
    id: int
    slug: str
    name: str
    description: str
    department: str
    level: str
    state: str
    category: str
    age_min: int
    age_max: int
    occupations: List[str]
    income_limit: Optional[int]
    student_only: bool
    gender_eligibility: str
    benefits: List[str]
    eligibility: List[str]
    required_documents: List[str]
    application_procedure: List[str]
    official_url: str
    source_name: str
    source_url: str
    verification_status: str
    last_verified: str


class SchemeEligibilityRequest(BaseModel):
    scheme_id: Optional[int] = None
    state: str = Field(default="Odisha", max_length=80)
    age: int = Field(..., ge=0, le=120)
    occupation: str = Field(default="any", max_length=80)
    annual_income: Optional[int] = Field(default=None, ge=0)
    is_student: bool = False
    gender: str = Field(default="prefer_not_to_say", max_length=40)


class SchemeEligibilityMatch(BaseModel):
    scheme: SchemeOut
    status: str  # "likely_eligible" | "may_qualify_verify" | "not_matched"
    reasons: List[str]
    disclaimer: str


class ScholarshipOut(BaseModel):
    id: int
    slug: str
    name: str
    education_level: str
    state: str
    category: str
    family_income_max: Optional[int]
    scholarship_type: str
    application_status: str
    eligibility: str
    benefits: str
    required_documents: List[str]
    application_process: List[str]
    deadline: str
    official_url: str
    source_info: str
    source_url: str
    verification_status: str
    last_verified: str


class ScholarshipEligibilityRequest(BaseModel):
    education_level: str = Field(default="undergraduate", max_length=60)
    state: str = Field(default="Odisha", max_length=80)
    category: str = Field(default="all", max_length=80)
    family_income: Optional[int] = Field(default=None, ge=0)


class ScholarshipMatch(BaseModel):
    scholarship: ScholarshipOut
    match_note: str


class ScholarshipEligibilityResponse(BaseModel):
    matches: List[ScholarshipMatch]
    disclaimer: str


class DocumentOut(BaseModel):
    id: int
    filename: str
    mime_type: str
    file_size: int
    extracted_text: str
    summary_json: Optional[str] = None
    created_at: datetime


class DocumentAnalyzeRequest(BaseModel):
    document_id: int
    question: Optional[str] = Field(default=None, max_length=2000)
    language: str = Field(default="en", pattern="^(en|hi|or)$")


class DocumentAnalyzeResponse(BaseModel):
    document_id: int
    analysis: str
    model: str


class SaveItemRequest(BaseModel):
    item_type: str = Field(..., pattern="^(scheme|scholarship|assistant_response|document_summary)$")
    item_id: int
    title: Optional[str] = Field(default=None, max_length=260)
    subtitle: Optional[str] = Field(default=None, max_length=300)
    content: Optional[str] = Field(default=None, max_length=12000)


class SavedItemOut(BaseModel):
    id: int
    item_type: str
    item_id: int
    title: str
    subtitle: str
    content: Optional[str] = None
    url: str
    created_at: datetime


class SearchHistoryRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=300)
    section: str = Field(default="general", max_length=40)


class SearchHistoryOut(BaseModel):
    id: int
    query: str
    section: str
    created_at: datetime
