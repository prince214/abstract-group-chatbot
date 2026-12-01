/**
 * Extension point for live voice (WebRTC speech-to-speech).
 *
 * `ChatWidget`/`ChatPanel`/`VoiceCallView` only depend on this interface, so
 * `OpenAIRealtimeVoiceController` (the real implementation, backed by the
 * OpenAI Realtime API) is a drop-in replacement for `NoopVoiceController`
 * without touching any of the chat UI or state code.
 */

export type VoiceControllerStatus = "idle" | "listening" | "speaking" | "error";

/**
 * A single conversation turn's transcript, as it streams in from the voice
 * agent. `itemId` is stable per turn (from the Realtime session's history),
 * so the UI can upsert one message bubble per turn as text arrives and is
 * finalized, instead of appending a new bubble on every partial update.
 */
export interface VoiceTranscriptEvent {
  itemId: string;
  role: "user" | "assistant";
  text: string;
  isFinal: boolean;
}

export interface VoiceController {
  getStatus(): VoiceControllerStatus;
  start(): Promise<void>;
  stop(): void;
  onTranscript(callback: (event: VoiceTranscriptEvent) => void): () => void;
  onStateChange(callback: (status: VoiceControllerStatus) => void): () => void;
}

/**
 * No-op implementation used for `mode="chat"` embeds, where voice is never
 * constructed or connected. Kept so `VoiceButton`/`VoiceCallView` stay
 * wireable against a real controller type without any conditional imports.
 */
export class NoopVoiceController implements VoiceController {
  private status: VoiceControllerStatus = "idle";

  getStatus(): VoiceControllerStatus {
    return this.status;
  }

  async start(): Promise<void> {
    console.warn(
      "[rag-chat-widget] Voice is disabled for this widget (mode=\"chat\"). NoopVoiceController.start() is a no-op."
    );
  }

  stop(): void {
    // Nothing to stop.
  }

  onTranscript(_callback: (event: VoiceTranscriptEvent) => void): () => void {
    return () => {};
  }

  onStateChange(_callback: (status: VoiceControllerStatus) => void): () => void {
    return () => {};
  }
}
