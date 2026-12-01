import { RealtimeAgent, RealtimeSession, tool, type RealtimeItem } from "@openai/agents/realtime";
import { z } from "zod";
import type {
  VoiceController,
  VoiceControllerStatus,
  VoiceTranscriptEvent,
} from "./VoiceController";

interface VoiceSessionResponse {
  client_secret: string;
  model: string;
}

interface VoiceSearchResponse {
  context: string;
}

const VOICE_INSTRUCTIONS = `
You are the spoken voice assistant for Abstract Group, answering visitors on
the company website by voice.

Always call the search_knowledge_base tool before answering any question
about Abstract Group's services, pricing, process, clients, or team - never
answer from memory. If the tool result starts with [NO_RELEVANT_CONTEXT] or
does not contain the answer, refuse plainly and say you can only answer from
the company knowledge base.

Do not answer math, trivia, coding, or general knowledge questions even if
you know the answer - only answer from tool results.

Speak naturally and concisely, in short sentences suitable for text-to-speech:
- No markdown, bullet points, or headings - just spoken sentences.
- Keep answers to 2-3 sentences unless the caller asks for more detail.
- If the caller expresses interest in working with Abstract Group, mention
  they can share their contact details with the team on the text chat to
  follow up (this voice assistant does not collect contact details).
`.trim();

/** Pulls the (possibly partial) transcript text out of a history message item. */
function extractText(item: RealtimeItem): string | null {
  if (item.type !== "message" || item.role === "system") return null;
  for (const part of item.content ?? []) {
    if ((part.type === "input_text" || part.type === "output_text") && part.text) {
      return part.text;
    }
    if (
      (part.type === "input_audio" || part.type === "output_audio") &&
      part.transcript
    ) {
      return part.transcript;
    }
  }
  return null;
}

/**
 * Live voice agent backed by the OpenAI Realtime API.
 *
 * Connects directly from the browser to OpenAI over WebRTC (per
 * `@openai/agents/realtime`'s default browser transport) using a
 * short-lived client secret minted by `POST {apiUrl}/voice/session`. No
 * audio is proxied through our backend. The agent's only tool,
 * `search_knowledge_base`, calls `POST {apiUrl}/voice/search` to ground
 * answers in the same hybrid retriever the text chat uses.
 */
export class OpenAIRealtimeVoiceController implements VoiceController {
  private status: VoiceControllerStatus = "idle";
  private session: RealtimeSession | null = null;
  private readonly statusListeners = new Set<(status: VoiceControllerStatus) => void>();
  private readonly transcriptListeners = new Set<(event: VoiceTranscriptEvent) => void>();

  constructor(private readonly apiUrl: string) {}

  getStatus(): VoiceControllerStatus {
    return this.status;
  }

  async start(): Promise<void> {
    if (this.session) return; // a call is already active

    this.setStatus("listening");

    let sessionInfo: VoiceSessionResponse;
    try {
      const res = await fetch(`${this.apiUrl}/voice/session`, { method: "POST" });
      if (!res.ok) throw new Error(`Voice session request failed (${res.status})`);
      sessionInfo = (await res.json()) as VoiceSessionResponse;
    } catch (err) {
      this.setStatus("error");
      throw err;
    }

    const searchKnowledgeBase = tool({
      name: "search_knowledge_base",
      description:
        "Search the Abstract Group knowledge base for facts to ground your answer. " +
        "Always call this before answering questions about Abstract Group.",
      parameters: z.object({ query: z.string() }),
      execute: async ({ query }: { query: string }) => {
        const res = await fetch(`${this.apiUrl}/voice/search`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query }),
        });
        if (!res.ok) return "Knowledge base search failed.";
        const data = (await res.json()) as VoiceSearchResponse;
        return data.context;
      },
    });

    const agent = new RealtimeAgent({
      name: "Abstract Group Voice Assistant",
      instructions: VOICE_INSTRUCTIONS,
      tools: [searchKnowledgeBase],
    });

    const session = new RealtimeSession(agent, { model: sessionInfo.model });

    session.on("audio_start", () => this.setStatus("speaking"));
    session.on("audio_stopped", () => this.setStatus("listening"));
    session.on("audio_interrupted", () => this.setStatus("listening"));
    session.on("history_updated", (history: RealtimeItem[]) => {
      for (const item of history) this.emitTranscript(item);
    });
    session.on("error", (err: unknown) => {
      console.error("[rag-chat-widget] Voice session error:", err);
      this.setStatus("error");
    });

    try {
      await session.connect({ apiKey: sessionInfo.client_secret });
    } catch (err) {
      this.setStatus("error");
      throw err;
    }

    this.session = session;
    this.setStatus("listening");
  }

  stop(): void {
    this.session?.close();
    this.session = null;
    this.setStatus("idle");
  }

  onTranscript(callback: (event: VoiceTranscriptEvent) => void): () => void {
    this.transcriptListeners.add(callback);
    return () => this.transcriptListeners.delete(callback);
  }

  onStateChange(callback: (status: VoiceControllerStatus) => void): () => void {
    this.statusListeners.add(callback);
    return () => this.statusListeners.delete(callback);
  }

  private setStatus(status: VoiceControllerStatus): void {
    this.status = status;
    for (const listener of this.statusListeners) listener(status);
  }

  private emitTranscript(item: RealtimeItem): void {
    if (item.type !== "message" || item.role === "system") return;
    const text = extractText(item);
    if (!text) return;
    const isFinal = item.status ? item.status !== "in_progress" : true;
    const event: VoiceTranscriptEvent = { itemId: item.itemId, role: item.role, text, isFinal };
    for (const listener of this.transcriptListeners) listener(event);
  }
}
