import { createRoot, type Root } from "react-dom/client";
import { StrictMode } from "react";
import { ChatWidget } from "../components/ChatWidget";
import { parseWidgetConfig, type WidgetConfig } from "../lib/config";
import widgetCss from "../styles/widget.css?inline";

export const WIDGET_TAG_NAME = "rag-chat-widget";

/** kebab-case HTML attribute -> camelCase WidgetConfig/dataset key. */
const ATTRIBUTE_MAP: [attribute: string, key: string][] = [
  ["api-url", "apiUrl"],
  ["position", "position"],
  ["primary-color", "primaryColor"],
  ["mode", "mode"],
  ["title", "title"],
  ["greeting", "greeting"],
];

function readConfigFromAttributes(el: HTMLElement): WidgetConfig {
  const shim: DOMStringMap = {};
  for (const [attribute, key] of ATTRIBUTE_MAP) {
    const value = el.getAttribute(attribute);
    if (value !== null) shim[key] = value;
  }
  return parseWidgetConfig(shim);
}

/**
 * `<rag-chat-widget>` — the widget as a standalone custom element.
 *
 * Any host page can either let `bootstrap.ts` auto-mount one of these from
 * the loader `<script>` tag's `data-*` attributes, or place this element
 * directly with plain attributes (`<rag-chat-widget api-url="...">`) for
 * full control over where it lives in the DOM.
 *
 * Uses a Shadow DOM so the widget's styles never leak into the host page
 * and the host page's styles never leak into the widget.
 */
export class WidgetElement extends HTMLElement {
  static get observedAttributes(): string[] {
    return ATTRIBUTE_MAP.map(([attribute]) => attribute);
  }

  private root: Root | null = null;
  private mountPoint: HTMLDivElement | null = null;

  connectedCallback(): void {
    if (this.root) return; // already mounted

    const shadow = this.attachShadow({ mode: "open" });

    const style = document.createElement("style");
    style.textContent = widgetCss;
    shadow.appendChild(style);

    this.mountPoint = document.createElement("div");
    shadow.appendChild(this.mountPoint);

    this.root = createRoot(this.mountPoint);
    this.render();
  }

  disconnectedCallback(): void {
    this.root?.unmount();
    this.root = null;
  }

  attributeChangedCallback(): void {
    this.render();
  }

  private render(): void {
    if (!this.root) return;
    const config = readConfigFromAttributes(this);
    this.root.render(
      <StrictMode>
        <ChatWidget config={config} />
      </StrictMode>
    );
  }
}

export function registerWidgetElement(): void {
  if (!customElements.get(WIDGET_TAG_NAME)) {
    customElements.define(WIDGET_TAG_NAME, WidgetElement);
  }
}
