import { useState, type FormEvent, type ReactNode } from "react";
import type { WidgetConfig } from "../lib/config";
import type { ChatState } from "../state/chatMachine";
import type { VoiceController } from "../voice/VoiceController";
import { LeadCapture } from "./LeadCapture";
import type { LeadFormValues } from "./LeadForm";
import { MessageList } from "./MessageList";
import { VoiceButton } from "./VoiceButton";
import { VoiceCallView } from "./VoiceCallView";

export function ChatPanel({
  config,
  state,
  voiceController,
  onSend,
  onClose,
  onSubmitLead,
  onDismissLead,
  onDismissNotice,
}: {
  config: WidgetConfig;
  state: ChatState;
  voiceController: VoiceController;
  onSend: (question: string) => void;
  onClose: () => void;
  onSubmitLead: (values: LeadFormValues) => void;
  onDismissLead: () => void;
  onDismissNotice: () => void;
}) {
  const [draft, setDraft] = useState("");
  const isSending = state.status === "sending";
  const isSubmittingLead = state.status === "submitting_lead";
  const isCallActive = state.status === "listening" || state.status === "speaking";

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!draft.trim() || isSending) return;
    onSend(draft);
    setDraft("");
  }

  function renderFooter(): ReactNode {
    // Lead capture always takes priority, even mid-voice-call in hybrid mode.
    if (state.pendingLead) {
      return (
        <LeadCapture
          key={state.pendingLead.question}
          pendingLead={state.pendingLead}
          isSubmitting={isSubmittingLead}
          onSubmit={onSubmitLead}
          onDismiss={onDismissLead}
        />
      );
    }

    // "voice" is always a call control; "hybrid" swaps to it mid-call.
    if (config.mode === "voice" || (config.mode === "hybrid" && isCallActive)) {
      return <VoiceCallView status={state.status} controller={voiceController} />;
    }

    return (
      <form className="rcw-input-row" onSubmit={handleSubmit}>
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Type your question..."
          aria-label="Message"
          disabled={isSending}
        />
        {config.mode === "hybrid" && <VoiceButton controller={voiceController} />}
        <button
          type="submit"
          className="rcw-send-btn"
          disabled={isSending || !draft.trim()}
          aria-label="Send message"
        >
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path d="M2 21l21-9L2 3v7l15 2-15 2z" />
          </svg>
        </button>
      </form>
    );
  }

  return (
    <div className="rcw-panel" role="dialog" aria-label={`${config.title} chat`}>
      <div className="rcw-header">
        <div>
          <p className="rcw-header-title">{config.title}</p>
          <p className="rcw-header-subtitle">
            {config.mode === "voice"
              ? "Tap the button below to start talking"
              : "We typically reply in a few seconds"}
          </p>
        </div>
        <button
          type="button"
          className="rcw-close-btn"
          onClick={onClose}
          aria-label="Close chat"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <MessageList
        messages={
          state.messages.length
            ? state.messages
            : [{ id: "greeting", role: "bot", text: config.greeting }]
        }
        isSending={isSending}
      />

      {state.errorMessage && (
        <div className="rcw-notice rcw-notice-error">
          <span>{state.errorMessage}</span>
          <button type="button" className="rcw-notice-dismiss" onClick={onDismissNotice}>
            ×
          </button>
        </div>
      )}

      {state.leadSubmittedMessage && (
        <div className="rcw-notice rcw-notice-success">
          <span>{state.leadSubmittedMessage}</span>
          <button type="button" className="rcw-notice-dismiss" onClick={onDismissNotice}>
            ×
          </button>
        </div>
      )}

      {renderFooter()}
    </div>
  );
}
