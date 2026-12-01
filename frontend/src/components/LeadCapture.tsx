import { useState } from "react";
import type { PendingLead } from "../state/chatMachine";
import { LeadForm, type LeadFormValues } from "./LeadForm";

/**
 * Footer area shown once `lead_capture.required` is true, in place of the
 * text input. Starts collapsed as a single "Contact Us" button; clicking it
 * reveals the full form. Mount with `key={pendingLead.question}` from the
 * parent so a genuinely new lead prompt starts collapsed again, while a
 * failed submit (same question, same pendingLead) keeps the form open.
 */
export function LeadCapture({
  pendingLead,
  isSubmitting,
  onSubmit,
  onDismiss,
}: {
  pendingLead: PendingLead;
  isSubmitting: boolean;
  onSubmit: (values: LeadFormValues) => void;
  onDismiss: () => void;
}) {
  const [isOpen, setIsOpen] = useState(false);

  if (!isOpen) {
    return (
      <div className="rcw-lead-cta">
        <button
          type="button"
          className="rcw-lead-cta-btn"
          onClick={() => setIsOpen(true)}
        >
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" />
          </svg>
          Contact Us
        </button>
      </div>
    );
  }

  return (
    <LeadForm
      pendingLead={pendingLead}
      isSubmitting={isSubmitting}
      onSubmit={onSubmit}
      onDismiss={onDismiss}
    />
  );
}
