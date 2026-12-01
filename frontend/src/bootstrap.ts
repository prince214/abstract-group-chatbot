import { parseWidgetConfig } from "./lib/config";
import { registerWidgetElement, WIDGET_TAG_NAME } from "./element/WidgetElement";

/**
 * Entry point built to `dist/widget.js` (a classic IIFE script — see
 * vite.config.ts). A host page embeds it with a single tag:
 *
 *   <script src=".../widget.js" data-api-url="..." data-position="..."></script>
 *
 * On load this defines the `<rag-chat-widget>` custom element and, unless
 * one is already present in the DOM, auto-mounts a default instance
 * configured from this script tag's own `data-*` attributes — so the host
 * needs zero markup for the common case.
 */
function resolveLoaderScript(): HTMLScriptElement | null {
  // `document.currentScript` is null for `type="module"` scripts (used by
  // the Vite dev server), so fall back to a script tag we can identify.
  if (document.currentScript instanceof HTMLScriptElement) {
    return document.currentScript;
  }
  return document.querySelector<HTMLScriptElement>(
    `script#${WIDGET_TAG_NAME}-loader, script[data-rag-chat-widget-loader]`
  );
}

function autoMount(): void {
  registerWidgetElement();

  if (document.querySelector(WIDGET_TAG_NAME)) {
    return; // host already placed one manually — don't add a second.
  }

  const loaderScript = resolveLoaderScript();
  const config = parseWidgetConfig(loaderScript?.dataset);

  const el = document.createElement(WIDGET_TAG_NAME);
  el.setAttribute("api-url", config.apiUrl);
  el.setAttribute("position", config.position);
  el.setAttribute("primary-color", config.primaryColor);
  el.setAttribute("mode", config.mode);
  el.setAttribute("title", config.title);
  el.setAttribute("greeting", config.greeting);

  document.body.appendChild(el);
}

if (document.body) {
  autoMount();
} else {
  document.addEventListener("DOMContentLoaded", autoMount, { once: true });
}
