"""
Scope routing and retrieval relevance gates for production RAG.

Layer 1 — block obviously off-topic questions before retrieval/LLM.
Layer 2 — refuse when dense retrieval scores are below a threshold.
"""

from __future__ import annotations

import os
import re

GUARDRAILS_ENABLED_ENV = "RAG_GUARDRAILS_ENABLED"
MIN_RELEVANCE_SCORE_ENV = "RAG_MIN_RELEVANCE_SCORE"

NO_RELEVANT_CONTEXT_MARKER = "[NO_RELEVANT_CONTEXT]"

SALES_REFUSAL_OUT_OF_SCOPE = (
    "I can only answer questions about Abstract Group using our public knowledge base. "
    "That topic is not covered in the reviewed materials."
)

SALES_REFUSAL_LOW_RELEVANCE = (
    "Not publicly available from the reviewed knowledge base."
)

# Strong off-topic signals (math, code, general knowledge, etc.)
_OFF_TOPIC_PATTERNS = [
    re.compile(r"(?:^|\s)(?:what is|calculate|solve|compute)\s+\d", re.I),
    re.compile(r"\d+\s*[\+\-\*/×÷]\s*\d+"),
    re.compile(
        r"\b(?:write|debug|fix)\s+(?:me\s+)?(?:a\s+)?(?:python|javascript|java|code)\b",
        re.I,
    ),
    re.compile(r"\b(?:weather|recipe|capital of|who won|world cup|premier league)\b", re.I),
    re.compile(r"\b(?:translate this|write a poem|tell me a joke)\b", re.I),
    re.compile(r"\b(?:stock price|bitcoin|crypto price)\b", re.I),
]

_IN_SCOPE_KEYWORDS = [
    "abstract group",
    "abstract",
    "service",
    "services",
    "pricing",
    "price",
    "cost",
    "quote",
    "team",
    "leadership",
    "ceo",
    "cto",
    "client",
    "customer",
    "cloud",
    "ai",
    "automation",
    "engineering",
    "consulting",
    "fractional",
    "saas",
    "discovery",
    "partner",
    "talent",
    "transform",
    "company",
    "founded",
    "headquarter",
    "office",
    "global",
    "delivery",
    "project",
]


def guardrails_enabled() -> bool:
    raw = os.environ.get(GUARDRAILS_ENABLED_ENV, "false").strip().lower()
    return raw not in {"0", "false", "no", "off"}


def get_min_relevance_score() -> float:
    raw = os.environ.get(MIN_RELEVANCE_SCORE_ENV, "0.35").strip()
    try:
        return float(raw)
    except ValueError:
        return 0.35


def _has_in_scope_keyword(text: str) -> bool:
    return any(kw in text for kw in _IN_SCOPE_KEYWORDS)


def _matches_off_topic_pattern(text: str) -> bool:
    return any(pattern.search(text) for pattern in _OFF_TOPIC_PATTERNS)


def is_question_in_scope(question: str) -> bool:
    """Return False for obviously off-topic questions (Layer 1)."""
    if not guardrails_enabled():
        return True
    print("guardrails are enabled layer 1")
    normalized = question.lower().strip()
    if not normalized:
        return False

    if _has_in_scope_keyword(normalized):
        return True

    if _matches_off_topic_pattern(normalized):
        return False

    # Short greetings / meta chat are allowed; retrieval gate handles the rest.
    if re.fullmatch(r"(hi|hello|hey|thanks|thank you|ok|okay)[!.?]*", normalized):
        return True

    return True


def refusal_for_out_of_scope() -> str:
    return SALES_REFUSAL_OUT_OF_SCOPE


def refusal_for_low_relevance() -> str:
    return SALES_REFUSAL_LOW_RELEVANCE


def voice_no_context_message() -> str:
    scope = "questions about Abstract Group from the public knowledge base"
    return (
        f"{NO_RELEVANT_CONTEXT_MARKER} No matching content was found in the knowledge base. "
        f"Tell the user you can only answer {scope} and could not find an answer."
    )
