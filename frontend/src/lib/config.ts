export type WidgetPosition = "bottom-right" | "bottom-left";

/**
 * Script-level toggle (mirrors Vapi's `mode` embed attribute):
 * - "chat"   — text input only. No voice controller is ever constructed,
 *              no realtime connection is attempted, no mic permission is requested.
 * - "voice"  — voice-only. No text input; footer is a dedicated call control.
 * - "hybrid" — both available. Text input + mic icon when idle, swaps to the
 *              call control while a call is active.
 */
export type WidgetMode = "chat" | "voice" | "hybrid";

export interface WidgetConfig {
  apiUrl: string;
  position: WidgetPosition;
  primaryColor: string;
  mode: WidgetMode;
  title: string;
  greeting: string;
}

const DEFAULTS: WidgetConfig = {
  apiUrl: "http://localhost:8000",
  position: "bottom-right",
  primaryColor: "#4f46e5",
  mode: "chat",
  title: "Abstract Group",
  greeting: "Hi! Ask me anything about Abstract Group.",
};

function readPosition(value: string | null | undefined): WidgetPosition {
  return value === "bottom-left" ? "bottom-left" : DEFAULTS.position;
}

function readMode(value: string | null | undefined): WidgetMode {
  return value === "voice" || value === "hybrid" ? value : DEFAULTS.mode;
}

/**
 * Reads widget configuration from a DOMStringMap (an element's `dataset`),
 * falling back to sensible defaults for any attribute the host page omits.
 *
 * Works for both the auto-mount script tag (`data-api-url="..."`) and a
 * hand-placed `<rag-chat-widget api-url="...">` element (attributes map to
 * the same dataset keys once read via `element.dataset`).
 */
export function parseWidgetConfig(dataset: DOMStringMap | null | undefined): WidgetConfig {
  const d = dataset ?? {};
  return {
    apiUrl: d.apiUrl || DEFAULTS.apiUrl,
    position: readPosition(d.position),
    primaryColor: d.primaryColor || DEFAULTS.primaryColor,
    mode: readMode(d.mode),
    title: d.title || DEFAULTS.title,
    greeting: d.greeting || DEFAULTS.greeting,
  };
}

export const DEFAULT_WIDGET_CONFIG = DEFAULTS;
