# Abstract Group RAG Chatbot

Hybrid RAG (Retrieval-Augmented Generation) chatbot over Abstract Group PDF knowledge base. Uses **BM25 + dense vector search** for retrieval and **OpenAI or Gemini** for grounded answers.

## Architecture

```
Index job (when PDFs change)          Query server (production)
─────────────────────────────         ─────────────────────────
pdf/ → chunk_data → chunks.pkl        startup: load chunks.pkl
                  → Chroma Cloud              + Chroma retriever
                  (per provider)        POST /ask → hybrid RAG → answer
```

- **Indexing** parses PDFs, caches chunks for BM25, and embeds/uploads to Chroma Cloud.
- **Querying** loads the cache + existing vectors only — no re-embedding per question.

## Prerequisites

- Python 3.11+
- [OpenAI API key](https://platform.openai.com/api-keys) and/or [Google AI API key](https://aistudio.google.com/apikey)
- [Chroma Cloud](https://www.trychroma.com/) tenant, database, and API key
- PDF files in the `pdf/` folder (see `constants.py` for expected filenames)

## Environment variables

Create a `.env` file in this directory:

| Variable | Required | Description |
|----------|----------|-------------|
| `OPENAI_API_KEY` | For OpenAI provider | Embeddings + chat when using OpenAI |
| `GOOGLE_API_KEY` | For Gemini provider | Embeddings + chat when using Gemini |
| `CHROMA_API_KEY` | Yes | Chroma Cloud API key |
| `CHROMA_TENANT` | Yes | Chroma tenant ID |
| `CHROMA_DATABASE` | Yes | Chroma database name (e.g. `abstract-rag`) |
| `VECTOR_DB_COLLECTION_NAME` | Yes | Base collection name (e.g. `abstract_group_rag`) |
| `RAG_PROVIDER` | No | Active provider for API: `openai` or `gemini` (default: `openai`) |
| `CORS_ORIGINS` | No | Comma-separated frontend origins allowed to call the API (default: `http://localhost:5173,http://localhost:3000`) |
| `SUPABASE_URL` | For lead capture | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | For lead capture | Supabase service role key (backend only, never expose to frontend) |
| `RESEND_API_KEY` | For lead capture | Resend API key for sending sales notification emails |
| `SALES_EMAIL` | For lead capture | Email address that receives new lead notifications |
| `EMAIL_FROM` | For lead capture | Verified sender address in Resend |
| `OPENAI_API_KEY` | For live voice | Required even if `RAG_PROVIDER=gemini` — the voice model is always OpenAI |
| `OPENAI_REALTIME_MODEL` | No | Realtime model for live voice (default: `gpt-realtime-2.1-mini`) |
| `OPENAI_REALTIME_VOICE` | No | Built-in TTS voice for live voice (default: `marin`) |
| `RAG_GUARDRAILS_ENABLED` | No | Enable scope + relevance guardrails (default: `true`) |
| `RAG_MIN_RELEVANCE_SCORE` | No | Minimum dense retrieval score to answer (default: `0.35`, tune on your data) |

### Collection naming

Each provider gets its own Chroma collection (same database):

- OpenAI → `{VECTOR_DB_COLLECTION_NAME}_openai` (e.g. `abstract_group_rag_openai`)
- Gemini → `{VECTOR_DB_COLLECTION_NAME}_gemini` (e.g. `abstract_group_rag_gemini`)

Embeddings are **not interchangeable** between providers. Re-index after switching.

## Install

```powershell
cd rag-collab
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

## Indexing (run when PDFs change)

1. Place PDFs in `pdf/` (filenames must match `PDF_METADATA_MAP` in `constants.py`).
2. Edit `_PROVIDER` in `index.py` if indexing a specific provider collection.
3. Run:

```powershell
python index.py
```

This will:

- Parse and chunk all PDFs
- Save chunks to `data/chunks.pkl` (for BM25 at query time)
- Embed and upload to Chroma Cloud for the chosen provider

To rebuild a collection from scratch, set `_DELETE_EXISTING = True` in `index.py`.

## Running the API (production queries)

1. Set `RAG_PROVIDER` in `.env` to match the indexed collection.
2. Start the server:

```powershell
uvicorn main:app --reload
```

3. Ask a question:

**PowerShell:**

```powershell
Invoke-RestMethod -Method POST -Uri "http://localhost:8000/ask" `
  -ContentType "application/json" `
  -Body '{"question": "What services does Abstract Group provide?"}'
```

**curl:**

```bash
curl -X POST http://localhost:8000/ask \
  -H "Content-Type: application/json" \
  -d '{"question": "What services does Abstract Group provide?"}'
```

**Health check:**

```powershell
Invoke-RestMethod http://localhost:8000/health
```

Interactive API docs: http://localhost:8000/docs

## Sales lead capture

The API is **headless** — no server-rendered UI. A frontend (React app or
embeddable widget) renders the chat and lead form; the backend only returns
JSON and handles storage/notification.

`POST /ask` detects sales interest with keyword rules (see
[`lead_intent.py`](lead_intent.py)) and returns a `lead_capture` object
telling the frontend whether to show a contact form:

```json
{
  "answer": "...",
  "provider": "gemini",
  "lead_capture": {
    "required": true,
    "matched_keywords": ["build", "cost"],
    "cta_message": "Share your details and our sales team will follow up with you shortly.",
    "fields": ["name", "email", "company", "phone"]
  }
}
```

When the user submits the form, the frontend calls `POST /leads`, which saves
the lead to Supabase (`sales_leads` table) and emails the sales team via
Resend:

```powershell
Invoke-RestMethod -Method POST -Uri "http://localhost:8000/leads" `
  -ContentType "application/json" `
  -Body '{"name": "Jane Doe", "email": "jane@company.com", "message": "I want to build a HR SaaS", "consent": true}'
```

Full request/response types and the chat + lead-form flow are documented in
[`docs/api-contract.md`](docs/api-contract.md) — share this with whoever
builds the frontend (React, Angular, or an embeddable script widget).

### CORS

Set `CORS_ORIGINS` in `.env` to the frontend origins allowed to call this
API. The default allows local dev on `http://localhost:5173` and
`http://localhost:3000`.

## Live voice (OpenAI Realtime)

The widget's `mode="voice"`/`"hybrid"` connect **directly from the browser
to OpenAI** over WebRTC — no audio passes through this server. This backend
only exposes two small JSON endpoints:

- `POST /voice/session` — mints a short-lived Realtime client secret using
  the server's `OPENAI_API_KEY` (never exposed to the browser) and returns
  `{ client_secret, model }`. Requires `OPENAI_API_KEY` regardless of
  `RAG_PROVIDER` (voice always runs on OpenAI, even if text chat runs on
  Gemini).
- `POST /voice/search` — the voice agent's `search_knowledge_base` tool call
  lands here. Runs the same hybrid retriever (BM25 + Chroma) as `/ask`, via
  `build_hybrid_retriever_only()` built once at startup, and returns
  `{ context }` — no LLM call, retrieval only.

See [`voice_service.py`](voice_service.py) for the implementation and
[`../frontend/README.md`](../frontend/README.md#voice) for how the browser
side (`@openai/agents/realtime`) uses these endpoints.

Sales-lead capture is text-chat only for now — the voice agent is Q&A-only
and does not collect contact details.

## Dev / manual testing

| Script | Purpose |
|--------|---------|
| `python index.py` | Index PDFs + upload to Chroma |
| `python rag.py` | Query-only RAG (edit `_PROVIDER` and `_QUESTION` in file) |
| `python chroma_query.py` | Vector retrieval only (no LLM answer) |

`rag.py` uses `build_rag_chain_query_only()` — it does **not** re-index on each run.

For dev re-indexing on every run, use `build_rag_chain()` in code (not recommended for production).

## Provider switching

1. Set `RAG_PROVIDER` in `.env` (for API) or `_PROVIDER` in `index.py` / `rag.py`.
2. Run `python index.py` for that provider (creates/populates its collection).
3. Restart the API server if running.

Use **one provider per deployment** in production.

## Author

Prince Paraste
