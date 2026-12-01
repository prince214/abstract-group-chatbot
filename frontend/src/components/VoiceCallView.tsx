import { useState } from "react";
import type { ChatStatus } from "../state/chatMachine";
import type { VoiceController } from "../voice/VoiceController";

const STATUS_LABEL: Record<ChatStatus, string> = {
  idle: "Tap to talk",
  sending: "Tap to talk",
  awaiting_lead: "Tap to talk",
  submitting_lead: "Tap to talk",
  listening: "Listening…",
  speaking: "Speaking…",
  error: "Something went wrong — tap to retry",
};

/**
 * Call-focused footer control, used in place of the text input row whenever
 * a voice call is live (always in `mode="voice"`; in `mode="hybrid"` only
 * while `status` is `listening`/`speaking`, per the ChatPanel branch).
 */
export function VoiceCallView({
  status,
  controller,
}: {
  status: ChatStatus;
  controller: VoiceController;
}) {
  const [isConnecting, setIsConnecting] = useState(false);
  const isActive = status === "listening" || status === "speaking";
  const label = isConnecting ? "Connecting…" : STATUS_LABEL[status] ?? STATUS_LABEL.idle;

  async function handleClick() {
    if (isActive) {
      controller.stop();
      return;
    }
    setIsConnecting(true);
    try {
      await controller.start();
    } catch (err) {
      console.error("[rag-chat-widget] Failed to start voice call:", err);
    } finally {
      setIsConnecting(false);
    }
  }

  return (
    <div className="rcw-voice-call">
      <button
        type="button"
        className={`rcw-voice-call-btn${isActive ? " rcw-voice-call-btn-active" : ""}`}
        onClick={() => void handleClick()}
        disabled={isConnecting}
        aria-label={isActive ? "End voice call" : "Start voice call"}
      >
        {isActive ? (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3z" />
            <path d="M19 11a7 7 0 0 1-14 0" strokeLinecap="round" />
            <path d="M12 18v3" strokeLinecap="round" />
          </svg>
        )}
      </button>
      <span className="rcw-voice-call-status" aria-live="polite">
        {label}
      </span>
    </div>
  );
}
