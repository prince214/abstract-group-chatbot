import type { AskResponse, LeadRequest, LeadResponse, ApiError } from "./types";
import { ApiRequestError } from "./types";

async function parseErrorDetail(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as ApiError;
    return body.detail || `Request failed with status ${res.status}`;
  } catch {
    return `Request failed with status ${res.status}`;
  }
}

export async function askQuestion(
  apiUrl: string,
  question: string,
  sessionId: string
): Promise<AskResponse> {
  const res = await fetch(`${apiUrl}/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, session_id: sessionId }),
  });
  if (!res.ok) {
    throw new ApiRequestError(res.status, await parseErrorDetail(res));
  }
  return res.json() as Promise<AskResponse>;
}

export async function submitLead(
  apiUrl: string,
  payload: LeadRequest
): Promise<LeadResponse> {
  const res = await fetch(`${apiUrl}/leads`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new ApiRequestError(res.status, await parseErrorDetail(res));
  }
  return res.json() as Promise<LeadResponse>;
}
