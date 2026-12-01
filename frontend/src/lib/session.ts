const STORAGE_KEY = "rag-chat-widget:session-id";

function generateId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  // Fallback for environments without crypto.randomUUID (older browsers).
  return `sess-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Returns a stable session id for this browser tab, creating one on first
 * use and persisting it in sessionStorage so it survives widget re-renders
 * (but not tab close), matching the flow documented in api-contract.md.
 */
export function getSessionId(): string {
  try {
    const existing = sessionStorage.getItem(STORAGE_KEY);
    if (existing) return existing;
    const created = generateId();
    sessionStorage.setItem(STORAGE_KEY, created);
    return created;
  } catch {
    // sessionStorage can throw in privacy modes / sandboxed iframes.
    return generateId();
  }
}
