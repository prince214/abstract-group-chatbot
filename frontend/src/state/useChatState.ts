import { useCallback, useReducer } from "react";
import { askQuestion, submitLead } from "../lib/api";
import { getSessionId } from "../lib/session";
import { ApiRequestError, type LeadRequest } from "../lib/types";
import type { VoiceControllerStatus, VoiceTranscriptEvent } from "../voice/VoiceController";
import { chatReducer, initialChatState } from "./chatMachine";

function newId(): string {
  return `m-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useChatState(apiUrl: string) {
  const [state, dispatch] = useReducer(chatReducer, initialChatState);

  const sendMessage = useCallback(
    async (question: string) => {
      const trimmed = question.trim();
      if (!trimmed) return;
      const messageId = newId();
      dispatch({ type: "SEND_MESSAGE", question: trimmed, messageId });
      try {
        const sessionId = getSessionId();
        const res = await askQuestion(apiUrl, trimmed, sessionId);
        dispatch({
          type: "ASK_SUCCESS",
          answer: res.answer,
          messageId,
          question: trimmed,
          leadCapture: res.lead_capture,
        });
      } catch (err) {
        const detail =
          err instanceof ApiRequestError
            ? err.detail
            : "Something went wrong. Please try again.";
        dispatch({ type: "ASK_ERROR", error: detail });
      }
    },
    [apiUrl]
  );

  const submitLeadForm = useCallback(
    async (fields: Omit<LeadRequest, "message" | "bot_answer" | "session_id">) => {
      if (!state.pendingLead) return;
      dispatch({ type: "LEAD_SUBMIT_START" });
      try {
        const sessionId = getSessionId();
        const res = await submitLead(apiUrl, {
          ...fields,
          message: state.pendingLead.question,
          bot_answer: state.pendingLead.botAnswer,
          session_id: sessionId,
        });
        dispatch({ type: "LEAD_SUBMIT_SUCCESS", message: res.message });
      } catch (err) {
        const detail =
          err instanceof ApiRequestError
            ? err.detail
            : "Could not submit your details. Please try again.";
        dispatch({ type: "LEAD_SUBMIT_ERROR", error: detail });
      }
    },
    [apiUrl, state.pendingLead]
  );

  const dismissLeadForm = useCallback(() => dispatch({ type: "DISMISS_LEAD_FORM" }), []);
  const dismissNotice = useCallback(() => dispatch({ type: "DISMISS_NOTICE" }), []);

  const setVoiceStatus = useCallback((status: VoiceControllerStatus) => {
    dispatch({ type: "VOICE_STATUS_CHANGED", status });
  }, []);

  const addVoiceTranscript = useCallback((event: VoiceTranscriptEvent) => {
    dispatch({
      type: "VOICE_TRANSCRIPT",
      itemId: event.itemId,
      role: event.role,
      text: event.text,
    });
  }, []);

  return {
    state,
    sendMessage,
    submitLeadForm,
    dismissLeadForm,
    dismissNotice,
    setVoiceStatus,
    addVoiceTranscript,
  };
}
