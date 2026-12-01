// Mirrors rag-collab/schemas.py and docs/api-contract.md exactly.

export type Provider = "openai" | "gemini";

export interface LeadCaptureInfo {
  required: boolean;
  matched_keywords: string[];
  cta_message: string | null;
  fields: string[];
}

export interface AskRequest {
  question: string;
  session_id?: string;
}

export interface AskResponse {
  answer: string;
  provider: Provider;
  lead_capture: LeadCaptureInfo;
}

export interface LeadRequest {
  name: string;
  email: string;
  company?: string;
  phone?: string;
  message: string;
  bot_answer?: string;
  session_id?: string;
  consent: boolean;
}

export interface LeadResponse {
  success: boolean;
  message: string;
  lead_id: string | null;
}

export interface ApiError {
  detail: string;
}

export class ApiRequestError extends Error {
  constructor(public status: number, public detail: string) {
    super(detail);
    this.name = "ApiRequestError";
  }
}
