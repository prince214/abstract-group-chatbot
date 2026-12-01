"""Pydantic request/response models shared by main.py (the API contract)."""

from __future__ import annotations

from pydantic import BaseModel, EmailStr, Field

from lead_intent import DEFAULT_LEAD_FIELDS
from providers import Provider


class LeadCaptureInfo(BaseModel):
    required: bool
    matched_keywords: list[str] = []
    cta_message: str | None = None
    fields: list[str] = DEFAULT_LEAD_FIELDS


class AskRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=2000)
    session_id: str | None = Field(None, max_length=64)


class AskResponse(BaseModel):
    answer: str
    provider: Provider
    lead_capture: LeadCaptureInfo


class LeadRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    email: EmailStr
    company: str | None = Field(None, max_length=120)
    phone: str | None = Field(None, max_length=40)
    message: str = Field(..., min_length=1, max_length=2000)
    bot_answer: str | None = Field(None, max_length=5000)
    session_id: str | None = Field(None, max_length=64)
    consent: bool


class LeadResponse(BaseModel):
    success: bool
    message: str
    lead_id: str | None = None


class VoiceSessionResponse(BaseModel):
    """Ephemeral credentials for the browser to open a Realtime WebRTC session."""

    client_secret: str
    model: str


class VoiceSearchRequest(BaseModel):
    """Body for the voice agent's `search_knowledge_base` tool call."""

    query: str = Field(..., min_length=1, max_length=2000)


class VoiceSearchResponse(BaseModel):
    context: str
