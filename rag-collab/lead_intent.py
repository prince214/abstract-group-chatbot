"""
Keyword-based sales intent detection (Approach B: rules, no extra LLM call).
"""

from __future__ import annotations

import re

from pydantic import BaseModel

DEFAULT_CTA_MESSAGE = (
    "Share your details and our sales team will follow up with you shortly."
)

DEFAULT_LEAD_FIELDS = ["name", "email", "company", "phone"]

# Single keyword from this set is enough to trigger lead capture.
HIGH_INTENT_KEYWORDS = [
    "build",
    "quote",
    "cost",
    "price",
    "pricing",
    "hire",
    "work with us",
    "help me build",
]

# Weaker signals; need 2+ matches to trigger lead capture.
SALES_KEYWORDS = [
    "build",
    "launch",
    "cost",
    "price",
    "pricing",
    "quote",
    "hire",
    "partner",
    "work with",
    "help me",
    "custom",
    "project",
    "saas",
    "discovery",
]


class LeadIntentResult(BaseModel):
    required: bool
    matched_keywords: list[str] = []
    cta_message: str | None = None
    fields: list[str] = DEFAULT_LEAD_FIELDS


def _find_matches(text: str, keywords: list[str]) -> list[str]:
    return [kw for kw in keywords if re.search(re.escape(kw), text)]


def detect_sales_intent(question: str) -> LeadIntentResult:
    """
    Detect sales interest via keyword rules.

    Triggers when either:
    - 1+ high-intent keyword matches (e.g. "build", "quote", "cost"), or
    - 2+ weaker sales keywords match.
    """
    normalized = question.lower()

    high_intent_matches = _find_matches(normalized, HIGH_INTENT_KEYWORDS)
    all_matches = _find_matches(normalized, SALES_KEYWORDS)

    required = bool(high_intent_matches) or len(all_matches) >= 2

    if not required:
        return LeadIntentResult(required=False, matched_keywords=[])

    return LeadIntentResult(
        required=True,
        matched_keywords=sorted(set(all_matches)),
        cta_message=DEFAULT_CTA_MESSAGE,
        fields=DEFAULT_LEAD_FIELDS,
    )
