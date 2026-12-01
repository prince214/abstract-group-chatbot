"""
Server-side support for the live voice agent (OpenAI Realtime API).

The voice agent itself runs entirely in the browser over a direct WebRTC
connection to OpenAI (see frontend/src/voice/OpenAIRealtimeVoiceController.ts).
No audio ever passes through this server. This module only:

1. Mints short-lived ephemeral client secrets so the browser can open that
   connection without ever seeing the real ``OPENAI_API_KEY``.
2. Answers the agent's ``search_knowledge_base`` tool call by running the
   same hybrid retriever used by text chat (see ``rag.build_hybrid_retriever_only``).

Requires ``OPENAI_API_KEY`` in the environment, regardless of ``RAG_PROVIDER``
(the voice model is always OpenAI, even when text chat runs on Gemini).
"""

from __future__ import annotations

import os

import httpx
from langchain_classic.retrievers import EnsembleRetriever

from guarded_retrieval import retrieve_with_relevance_gate
from guardrails import is_question_in_scope, voice_no_context_message
from providers import Provider
from rag import format_docs_with_sources

_CLIENT_SECRETS_URL = "https://api.openai.com/v1/realtime/client_secrets"

DEFAULT_REALTIME_MODEL = "gpt-realtime-2.1-mini"
DEFAULT_REALTIME_VOICE = "marin"


def create_ephemeral_session() -> dict[str, str]:
    """
    Mint a short-lived client secret for the browser to open a Realtime
    WebRTC session directly with OpenAI.

    Uses the server's ``OPENAI_API_KEY``; only the ephemeral value is
    returned to the caller. Raises ``RuntimeError`` if the key is missing
    or the OpenAI request fails.
    """
    api_key = os.environ.get("OPENAI_API_KEY")
    if not api_key:
        raise RuntimeError("OPENAI_API_KEY is not set; required for voice sessions.")

    model = os.environ.get("OPENAI_REALTIME_MODEL", DEFAULT_REALTIME_MODEL)
    voice = os.environ.get("OPENAI_REALTIME_VOICE", DEFAULT_REALTIME_VOICE)

    response = httpx.post(
        _CLIENT_SECRETS_URL,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        json={
            "session": {
                "type": "realtime",
                "model": model,
                "audio": {"output": {"voice": voice}},
            }
        },
        timeout=15.0,
    )
    response.raise_for_status()
    data = response.json()

    return {"client_secret": data["value"], "model": model}


def search_knowledge_base(
    query: str,
    *,
    hybrid_retriever: EnsembleRetriever,
    provider: Provider,
) -> str:
    """
    Run the hybrid retriever for the voice agent's ``search_knowledge_base``
    tool call. Applies the same scope and relevance guardrails as text chat.
    """
    if not is_question_in_scope(query):
        return voice_no_context_message()

    docs, _best_score = retrieve_with_relevance_gate(
        query, hybrid_retriever, provider=provider
    )
    if not docs:
        return voice_no_context_message()

    return format_docs_with_sources(docs)
