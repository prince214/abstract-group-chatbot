# RAG Chat Widget

An embeddable chat widget for the Abstract Group RAG backend ([`../rag-collab`](../rag-collab)),
built the way [Vapi's](https://vapi.ai) widget works: a single `<script>` tag
that any website (React, Angular, plain HTML — no build step required by the
host) can drop in to get a floating chat bubble, with no iframe involved.

Built with Vite + React + TypeScript, compiled to one self-contained IIFE
file (`dist/widget.js`) that defines a `<rag-chat-widget>` Web Component and
mounts it inside a Shadow DOM, so the widget's styles can never leak into
the host page (and vice versa).

## Embedding on a website

The simplest integration — zero markup, just one script tag:

```html
<script
  src="https://cdn.your-domain.com/widget.js"
  data-api-url="https://api.your-domain.com"
  data-position="bottom-right"
  data-primary-color="#4f46e5"
  data-title="Abstract Group"
  data-greeting="Hi! Ask me anything about Abstract Group."
  data-mode="chat"
  async
></script>
```

On load, the script reads its own `data-*` attributes and auto-mounts a
`<rag-chat-widget>` element at the end of `<body>`.

### Manual placement (advanced)

If a host page already added a `<rag-chat-widget>` element itself (e.g. to
control exactly where it lives in the DOM), the auto-mount step is skipped
and that element is used instead. Configure it with plain attributes
(no `data-` prefix):

```html
<rag-chat-widget
  api-url="https://api.your-domain.com"
  position="bottom-left"
></rag-chat-widget>
<script src="https://cdn.your-domain.com/widget.js" async></script>
```

### Configuration reference

| Attribute             | Default                                          | Notes                                    |
| --------------------- | ------------------------------------------------- | ----------------------------------------- |
| `api-url`            | `http://localhost:8000`                          | Base URL of the FastAPI backend           |
| `position`           | `bottom-right`                                   | `bottom-right` \| `bottom-left`           |
| `primary-color`      | `#4f46e5`                                        | Accent color (buttons, header, bubbles)   |
| `title`              | `Abstract Group`                                 | Header title                              |
| `greeting`           | `Hi! Ask me anything about Abstract Group.`      | First bot message shown before any chat   |
| `mode`               | `chat`                                           | `chat` \| `voice` \| `hybrid` — see below |

On the loader `<script>` tag these are `data-*` attributes
(e.g. `data-api-url`); on a manually placed `<rag-chat-widget>` element they
are plain attributes (e.g. `api-url`).

### `mode`: chat, voice, or hybrid

Matching [Vapi's](https://vapi.ai) own embed API, `mode` picks the widget's
interaction modality at embed time — the "toggle at script level":

- **`mode="chat"`** (default) — text input only. No voice controller is ever
  constructed, no realtime connection is attempted, no mic permission is
  requested. This is the smallest/lowest-latency embed and behaves exactly
  like the pre-voice widget.
- **`mode="voice"`** — voice-only. No text input at all; the footer is a
  dedicated call control (start/end call button + live "Listening…" /
  "Speaking…" status). Transcript bubbles still render above it through the
  same message list text chat uses, so a text log of the call is visible.
- **`mode="hybrid"`** — both available. While idle, the footer shows the
  text input plus a small mic icon button — click the mic to start a call.
  Once a call is active, the footer swaps to the same call control used by
  `voice` mode; ending the call reverts it back to the text input + mic icon.

```html
<script src=".../widget.js" data-api-url="..." data-mode="voice"></script>
```

## Talking to the backend

For text chat (`mode="chat"`/`"hybrid"`), the widget calls the two endpoints
documented in [`../rag-collab/docs/api-contract.md`](../rag-collab/docs/api-contract.md):

- `POST /ask` — ask a question, get an answer plus a `lead_capture` flag.
- `POST /leads` — submit contact details when `lead_capture.required` is true.

See [`src/lib/api.ts`](src/lib/api.ts) and [`src/lib/types.ts`](src/lib/types.ts)
for the client-side implementation of that contract.

For live voice (`mode="voice"`/`"hybrid"`), the widget talks directly to
OpenAI over WebRTC — see [Voice](#voice) below for how that connects to the
backend.

Make sure the backend's `CORS_ORIGINS` (in
[`../rag-collab/.env`](../rag-collab/.env)) includes whichever origin(s) the
widget is embedded on. `http://localhost:5173` (this project's dev server)
is already included by default.

## Local development

```bash
npm install
npm run dev
```

This serves [`index.html`](index.html) — a small stand-in "host page" that
loads the widget exactly the way a real website would (one `<script>` tag
with `data-*` attributes), so what you see in dev is representative of the
real embed. Start the backend separately so the widget has something to
talk to:

```bash
cd ../rag-collab
python -m uvicorn main:app --reload
```

## Build

```bash
npm run build
```

Outputs a single file: `dist/widget.js`. Host that file on a CDN/static
host and point the embed `<script src="...">` at it. There is no separate
CSS file to serve — styles are inlined and injected into the widget's
Shadow DOM at runtime.

## Project layout

```
src/
  bootstrap.ts              # entry point built into dist/widget.js; auto-mounts from the loader script's data-* attrs
  element/WidgetElement.tsx  # <rag-chat-widget> custom element: creates the Shadow DOM, mounts the React tree
  components/                # ChatButton, ChatPanel, MessageList, MessageBubble, LeadForm, VoiceButton, VoiceCallView, ChatWidget
  state/
    chatMachine.ts            # status union + reducer (idle/sending/awaiting_lead/submitting_lead/listening/speaking/error)
    useChatState.ts           # hook wiring the reducer to lib/api.ts and voice controller events
  voice/
    VoiceController.ts               # interface + NoopVoiceController (used for mode="chat")
    OpenAIRealtimeVoiceController.ts # real implementation, backed by the OpenAI Realtime API
  lib/                        # api.ts, config.ts, session.ts, types.ts
  styles/widget.css           # all widget styles, imported with `?inline` and injected into the Shadow DOM
```

## Voice

Live voice (`mode="voice"`/`"hybrid"`) is powered by the
[OpenAI Realtime API](https://platform.openai.com/docs/guides/realtime),
connecting directly from the browser to OpenAI over WebRTC via the
`@openai/agents/realtime` SDK — no audio is ever proxied through this
project's backend.

**How it works:**

1. [`OpenAIRealtimeVoiceController.start()`](src/voice/OpenAIRealtimeVoiceController.ts)
   calls `POST {apiUrl}/voice/session` to get a short-lived client secret
   (the backend's `OPENAI_API_KEY` never reaches the browser).
2. It builds a `RealtimeAgent` with one tool, `search_knowledge_base`, and
   opens a `RealtimeSession` WebRTC connection using that client secret. The
   SDK handles mic capture and audio playback automatically.
3. Whenever the agent needs a fact to answer a question, it calls
   `search_knowledge_base`, which does `POST {apiUrl}/voice/search` — the
   same hybrid retriever (BM25 + Chroma) that backs text chat's `/ask`.
4. Session events (`audio_start`/`audio_stopped` for
   `speaking`/`listening`, `history_updated` for transcripts) are forwarded
   through the `VoiceController` interface into the same chat reducer text
   chat uses, so spoken turns render as normal message bubbles.

**Backend requirements** (see [`../rag-collab/README.md`](../rag-collab/README.md)):
`OPENAI_API_KEY`, `OPENAI_REALTIME_MODEL`, and `OPENAI_REALTIME_VOICE` must
be set in `rag-collab/.env` — the voice model is always OpenAI, even if
`RAG_PROVIDER=gemini` for text chat.

**Out of scope for this pass:** voice does not collect sales-lead contact
details (text chat still does); switching to the flagship `gpt-realtime-2.1`
model is a one-line env var change; telephony/PSTN is not supported (this is
web-widget-only, WebRTC in-browser).

## Author

Prince Paraste
