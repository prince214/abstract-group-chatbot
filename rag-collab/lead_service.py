"""
Lead persistence (Supabase) and sales notification (Resend email).
"""

from __future__ import annotations

import os
from datetime import datetime, timezone

from schemas import LeadRequest, LeadResponse


def _get_supabase_client():
    from supabase import create_client

    url = os.environ["SUPABASE_URL"]
    service_role_key = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
    return create_client(url, service_role_key)


def save_lead_to_supabase(
    lead: LeadRequest, matched_keywords: list[str] | None = None
) -> str:
    """Insert a lead row into the sales_leads table. Returns the new row id."""
    client = _get_supabase_client()
    row = {
        "name": lead.name,
        "email": lead.email,
        "company": lead.company,
        "phone": lead.phone,
        "message": lead.message,
        "bot_answer": lead.bot_answer,
        "session_id": lead.session_id,
        "matched_keywords": matched_keywords or [],
    }
    result = client.table("sales_leads").insert(row).execute()
    return result.data[0]["id"]


def _build_email_html(lead: LeadRequest, lead_id: str) -> str:
    timestamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    return f"""
    <h2>New sales lead from website chatbot</h2>
    <p><strong>Lead ID:</strong> {lead_id}</p>
    <p><strong>Name:</strong> {lead.name}</p>
    <p><strong>Email:</strong> {lead.email}</p>
    <p><strong>Company:</strong> {lead.company or 'N/A'}</p>
    <p><strong>Phone:</strong> {lead.phone or 'N/A'}</p>
    <p><strong>Session ID:</strong> {lead.session_id or 'N/A'}</p>
    <p><strong>Timestamp:</strong> {timestamp}</p>
    <hr>
    <p><strong>User's message:</strong></p>
    <p>{lead.message}</p>
    <p><strong>Bot's answer:</strong></p>
    <p>{lead.bot_answer or 'N/A'}</p>
    """.strip()


def send_sales_email(lead: LeadRequest, lead_id: str) -> None:
    """Notify the sales team of a new lead via Resend."""
    import resend

    resend.api_key = os.environ["RESEND_API_KEY"]
    resend.Emails.send(
        {
            "from": os.environ["EMAIL_FROM"],
            "to": os.environ["SALES_EMAIL"],
            "subject": f"New sales lead: {lead.name} ({lead.company or 'no company'})",
            "html": _build_email_html(lead, lead_id),
        }
    )


def create_lead(
    lead: LeadRequest, matched_keywords: list[str] | None = None
) -> LeadResponse:
    """Save the lead and notify sales. Raises on failure (caller maps to HTTP error)."""
    lead_id = save_lead_to_supabase(lead, matched_keywords)
    send_sales_email(lead, lead_id)
    return LeadResponse(
        success=True,
        message="Thanks! Our sales team will reach out shortly.",
        lead_id=lead_id,
    )
