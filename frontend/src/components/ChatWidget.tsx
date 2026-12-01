import { useEffect, useMemo, useState } from "react";
import type { WidgetConfig } from "../lib/config";
import { useChatState } from "../state/useChatState";
import { NoopVoiceController } from "../voice/VoiceController";
import { OpenAIRealtimeVoiceController } from "../voice/OpenAIRealtimeVoiceController";
import { ChatButton } from "./ChatButton";
import { ChatPanel } from "./ChatPanel";
import type { LeadFormValues } from "./LeadForm";

export function ChatWidget({ config }: { config: WidgetConfig }) {
  const [isOpen, setIsOpen] = useState(false);
  const {
    state,
    sendMessage,
    submitLeadForm,
    dismissLeadForm,
    dismissNotice,
    setVoiceStatus,
    addVoiceTranscript,
  } = useChatState(config.apiUrl);

  // `mode="chat"` never constructs the realtime controller — no
  // `@openai/agents/realtime` connection is attempted, no mic permission is
  // ever requested. `voice`/`hybrid` get the real OpenAI Realtime-backed one.
  const voiceController = useMemo(
    () =>
      config.mode === "chat"
        ? new NoopVoiceController()
        : new OpenAIRealtimeVoiceController(config.apiUrl),
    [config.mode, config.apiUrl]
  );

  useEffect(() => {
    const unsubscribeStatus = voiceController.onStateChange(setVoiceStatus);
    const unsubscribeTranscript = voiceController.onTranscript(addVoiceTranscript);
    return () => {
      unsubscribeStatus();
      unsubscribeTranscript();
      voiceController.stop();
    };
  }, [voiceController, setVoiceStatus, addVoiceTranscript]);

  function handleSubmitLead(values: LeadFormValues) {
    void submitLeadForm({
      name: values.name,
      email: values.email,
      company: values.company || undefined,
      phone: values.phone || undefined,
      consent: values.consent,
    });
  }

  return (
    <div
      className="rcw-root"
      data-position={config.position}
      style={{ "--rcw-primary": config.primaryColor } as React.CSSProperties}
    >
      {isOpen && (
        <ChatPanel
          config={config}
          state={state}
          voiceController={voiceController}
          onSend={(question) => void sendMessage(question)}
          onClose={() => setIsOpen(false)}
          onSubmitLead={handleSubmitLead}
          onDismissLead={dismissLeadForm}
          onDismissNotice={dismissNotice}
        />
      )}
      <ChatButton isOpen={isOpen} onClick={() => setIsOpen((prev) => !prev)} />
    </div>
  );
}
