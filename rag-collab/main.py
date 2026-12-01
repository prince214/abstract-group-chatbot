"""
FastAPI server for the Abstract Group RAG chatbot.

Headless API — no server-rendered UI. Designed to be called by a frontend
(React, or any embeddable chat widget) over CORS.

Builds the RAG chain once at startup (query-only, no re-indexing).
Run indexing separately with ``python index.py`` when PDFs change.
"""

from __future__ import annotations

import os
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from lead_intent import detect_sales_intent
from lead_service import create_lead
from providers import get_provider_from_env
from rag import build_hybrid_retriever_only, build_rag_chain_query_only, query_with_guardrails
from schemas import (
    AskRequest,
    AskResponse,
    LeadCaptureInfo,
    LeadRequest,
    LeadResponse,
    VoiceSearchRequest,
    VoiceSearchResponse,
    VoiceSessionResponse,
)
from voice_service import create_ephemeral_session, search_knowledge_base

load_dotenv(override=True)


@asynccontextmanager
async def lifespan(app: FastAPI):
    provider = get_provider_from_env()
    try:
        app.state.rag_chain = build_rag_chain_query_only(provider=provider)
        app.state.hybrid_retriever = build_hybrid_retriever_only(provider=provider)
        app.state.provider = provider
    except FileNotFoundError as exc:
        app.state.rag_chain = None
        app.state.hybrid_retriever = None
        app.state.provider = provider
        app.state.startup_error = str(exc)
    yield


app = FastAPI(
    title="Abstract Group RAG API",
    description="Hybrid RAG chatbot over company PDF knowledge base.",
    lifespan=lifespan,
)

_cors_origins = [
    origin.strip()
    for origin in os.environ.get(
        "CORS_ORIGINS", "http://localhost:5173,http://localhost:3000,http://localhost:8080,http://localhost:8081"
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/ask", response_model=AskResponse)
def ask(body: AskRequest) -> AskResponse:
    if app.state.hybrid_retriever is None:
        raise HTTPException(
            status_code=503,
            detail=getattr(
                app.state,
                "startup_error",
                "RAG chain not initialized. Run `python index.py` first.",
            ),
        )
    answer = query_with_guardrails(
        body.question,
        app.state.hybrid_retriever,
        provider=app.state.provider,
    )
    intent = detect_sales_intent(body.question)
    return AskResponse(
        answer=answer,
        provider=app.state.provider,
        lead_capture=LeadCaptureInfo(**intent.model_dump()),
    )


@app.post("/leads", response_model=LeadResponse)
def submit_lead(body: LeadRequest) -> LeadResponse:
    if not body.consent:
        raise HTTPException(
            status_code=400,
            detail="Consent is required to submit contact details.",
        )
    intent = detect_sales_intent(body.message)
    try:
        return create_lead(body, matched_keywords=intent.matched_keywords)
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Failed to save lead: {exc}",
        ) from exc


@app.post("/voice/session", response_model=VoiceSessionResponse)
def create_voice_session() -> VoiceSessionResponse:
    """Mint a short-lived client secret for the browser's Realtime WebRTC call."""
    try:
        session = create_ephemeral_session()
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Failed to create voice session: {exc}",
        ) from exc
    return VoiceSessionResponse(**session)


@app.post("/voice/search", response_model=VoiceSearchResponse)
def voice_search(body: VoiceSearchRequest) -> VoiceSearchResponse:
    """Retrieval-only endpoint called by the voice agent's search tool."""
    if app.state.hybrid_retriever is None:
        raise HTTPException(
            status_code=503,
            detail=getattr(
                app.state,
                "startup_error",
                "Knowledge base not initialized. Run `python index.py` first.",
            ),
        )
    context = search_knowledge_base(
        body.query,
        hybrid_retriever=app.state.hybrid_retriever,
        provider=app.state.provider,
    )
    return VoiceSearchResponse(context=context)
