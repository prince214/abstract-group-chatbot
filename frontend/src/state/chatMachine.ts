import type { LeadCaptureInfo } from "../lib/types";
import type { VoiceControllerStatus } from "../voice/VoiceController";

/**
 * "sending" / "awaiting_lead" / "submitting_lead" cover the text-only flow.
 * "listening" / "speaking" mirror `VoiceControllerStatus` while a live
 * voice call is active (`mode="voice"`, or `mode="hybrid"` mid-call).
 */
export type ChatStatus =
  | "idle"
  | "sending"
  | "awaiting_lead"
  | "submitting_lead"
  | "listening"
  | "speaking"
  | "error";

export interface ChatMessage {
  id: string;
  role: "user" | "bot";
  text: string;
}

export interface PendingLead {
  question: string;
  botAnswer: string;
  ctaMessage: string | null;
  fields: string[];
}

export interface ChatState {
  status: ChatStatus;
  messages: ChatMessage[];
  pendingLead: PendingLead | null;
  errorMessage: string | null;
  leadSubmittedMessage: string | null;
}

export type ChatAction =
  | { type: "SEND_MESSAGE"; question: string; messageId: string }
  | {
      type: "ASK_SUCCESS";
      answer: string;
      messageId: string;
      question: string;
      leadCapture: LeadCaptureInfo;
    }
  | { type: "ASK_ERROR"; error: string }
  | { type: "LEAD_SUBMIT_START" }
  | { type: "LEAD_SUBMIT_SUCCESS"; message: string }
  | { type: "LEAD_SUBMIT_ERROR"; error: string }
  | { type: "DISMISS_LEAD_FORM" }
  | { type: "DISMISS_NOTICE" }
  | { type: "VOICE_STATUS_CHANGED"; status: VoiceControllerStatus }
  | { type: "VOICE_TRANSCRIPT"; itemId: string; role: "user" | "assistant"; text: string };

export const initialChatState: ChatState = {
  status: "idle",
  messages: [],
  pendingLead: null,
  errorMessage: null,
  leadSubmittedMessage: null,
};

export function chatReducer(state: ChatState, action: ChatAction): ChatState {
  switch (action.type) {
    case "SEND_MESSAGE":
      return {
        ...state,
        status: "sending",
        errorMessage: null,
        messages: [
          ...state.messages,
          { id: action.messageId, role: "user", text: action.question },
        ],
      };

    case "ASK_SUCCESS": {
      const botMessage: ChatMessage = {
        id: `${action.messageId}-bot`,
        role: "bot",
        text: action.answer,
      };
      const pendingLead: PendingLead | null = action.leadCapture.required
        ? {
            question: action.question,
            botAnswer: action.answer,
            ctaMessage: action.leadCapture.cta_message,
            fields: action.leadCapture.fields,
          }
        : null;
      return {
        ...state,
        status: pendingLead ? "awaiting_lead" : "idle",
        messages: [...state.messages, botMessage],
        pendingLead,
      };
    }

    case "ASK_ERROR":
      return { ...state, status: "error", errorMessage: action.error };

    case "LEAD_SUBMIT_START":
      return { ...state, status: "submitting_lead", errorMessage: null };

    case "LEAD_SUBMIT_SUCCESS":
      return {
        ...state,
        status: "idle",
        pendingLead: null,
        leadSubmittedMessage: action.message,
      };

    case "LEAD_SUBMIT_ERROR":
      return { ...state, status: "awaiting_lead", errorMessage: action.error };

    case "DISMISS_LEAD_FORM":
      return { ...state, status: "idle", pendingLead: null };

    case "DISMISS_NOTICE":
      return { ...state, errorMessage: null, leadSubmittedMessage: null };

    case "VOICE_STATUS_CHANGED":
      return { ...state, status: action.status };

    case "VOICE_TRANSCRIPT": {
      const messageId = `voice-${action.itemId}`;
      const role: ChatMessage["role"] = action.role === "assistant" ? "bot" : "user";
      const message: ChatMessage = { id: messageId, role, text: action.text };
      const existingIndex = state.messages.findIndex((m) => m.id === messageId);
      if (existingIndex === -1) {
        return { ...state, messages: [...state.messages, message] };
      }
      const messages = [...state.messages];
      messages[existingIndex] = message;
      return { ...state, messages };
    }

    default:
      return state;
  }
}
