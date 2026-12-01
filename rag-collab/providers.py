"""Provider factories for OpenAI and Gemini (embeddings + chat)."""

from __future__ import annotations

import os
from typing import Literal

from langchain_core.embeddings import Embeddings
from langchain_core.language_models.chat_models import BaseChatModel
from langchain_openai import ChatOpenAI, OpenAIEmbeddings

Provider = Literal["openai", "gemini"]

OPENAI_EMBEDDING_MODEL = "text-embedding-3-small"
OPENAI_CHAT_MODEL = "gpt-4.1-mini"

GEMINI_EMBEDDING_MODEL = "models/gemini-embedding-001"
GEMINI_CHAT_MODEL = "gemini-3.1-flash-lite"

CHAT_TEMPERATURE = 0.0

DEFAULT_PROVIDER: Provider = "openai"


def normalize_provider(value: str | Provider) -> Provider:
    normalized = value.strip().lower()
    if normalized not in ("openai", "gemini"):
        raise ValueError(
            f"Invalid provider {value!r}. Expected 'openai' or 'gemini'."
        )
    return normalized  # type: ignore[return-value]


def get_provider_from_env() -> Provider:
    """Read active provider from RAG_PROVIDER env var (default: openai)."""
    value = os.environ.get("RAG_PROVIDER", DEFAULT_PROVIDER)
    return normalize_provider(value)


def resolve_collection_name(
    provider: str | Provider,
    base_name: str | None = None,
) -> str:
    provider = normalize_provider(provider)
    base = (base_name or os.environ.get("VECTOR_DB_COLLECTION_NAME") or "").strip()
    if not base:
        raise ValueError(
            "Set VECTOR_DB_COLLECTION_NAME in the environment or pass base_name=..."
        )
    return f"{base.rstrip('_')}_{provider}"


def get_embeddings(provider: str | Provider) -> Embeddings:
    provider = normalize_provider(provider)
    if provider == "openai":
        return OpenAIEmbeddings(model=OPENAI_EMBEDDING_MODEL)

    from langchain_google_genai import GoogleGenerativeAIEmbeddings

    return GoogleGenerativeAIEmbeddings(model=GEMINI_EMBEDDING_MODEL)


def get_chat_model(provider: str | Provider) -> BaseChatModel:
    provider = normalize_provider(provider)
    if provider == "openai":
        return ChatOpenAI(model=OPENAI_CHAT_MODEL, temperature=CHAT_TEMPERATURE)

    from langchain_google_genai import ChatGoogleGenerativeAI

    return ChatGoogleGenerativeAI(
        model=GEMINI_CHAT_MODEL,
        temperature=CHAT_TEMPERATURE,
    )
