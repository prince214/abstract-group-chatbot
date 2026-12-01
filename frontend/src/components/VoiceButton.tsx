import type { VoiceController } from "../voice/VoiceController";

/**
 * Small mic icon button shown next to the text input in `mode="hybrid"`'s
 * idle state (`ChatPanel` only renders this while no call is active).
 * Clicking it starts a live voice call, swapping the footer to
 * `VoiceCallView` once the controller reports `listening`/`speaking`.
 */
export function VoiceButton({ controller }: { controller: VoiceController }) {
  return (
    <button
      type="button"
      className="rcw-voice-btn"
      title="Start voice call"
      aria-label="Start voice call"
      onClick={() => void controller.start()}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3z" />
        <path d="M19 11a7 7 0 0 1-14 0" strokeLinecap="round" />
        <path d="M12 18v3" strokeLinecap="round" />
      </svg>
    </button>
  );
}
