import { useState, type FormEvent } from "react";
import type { PendingLead } from "../state/chatMachine";

export interface LeadFormValues {
  name: string;
  email: string;
  company: string;
  phone: string;
  consent: boolean;
}

const FIELD_LABELS: Record<string, string> = {
  name: "Your name",
  email: "Work email",
  company: "Company",
  phone: "Phone number",
};

export function LeadForm({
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
  const [values, setValues] = useState<LeadFormValues>({
    name: "",
    email: "",
    company: "",
    phone: "",
    consent: false,
  });

  const visibleFields = pendingLead.fields.filter((f) => f in FIELD_LABELS);

  function handleChange(field: keyof LeadFormValues, value: string | boolean) {
    setValues((prev) => ({ ...prev, [field]: value }));
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!values.name.trim() || !values.email.trim() || !values.consent) return;
    onSubmit(values);
  }

  const canSubmit = values.name.trim() && values.email.trim() && values.consent;

  return (
    <form className="rcw-lead-form" onSubmit={handleSubmit}>
      <p className="rcw-lead-form-cta">
        {pendingLead.ctaMessage ?? "Share your details and our team will follow up."}
      </p>
      {visibleFields.map((field) => (
        <input
          key={field}
          type={field === "email" ? "email" : "text"}
          placeholder={FIELD_LABELS[field]}
          required={field === "name" || field === "email"}
          value={values[field as keyof LeadFormValues] as string}
          onChange={(e) => handleChange(field as keyof LeadFormValues, e.target.value)}
        />
      ))}
      <label className="rcw-lead-form-consent">
        <input
          type="checkbox"
          checked={values.consent}
          onChange={(e) => handleChange("consent", e.target.checked)}
        />
        I agree to be contacted about this enquiry.
      </label>
      <div className="rcw-lead-form-actions">
        <button
          type="submit"
          className="rcw-btn rcw-btn-primary"
          disabled={!canSubmit || isSubmitting}
        >
          {isSubmitting ? "Sending..." : "Submit"}
        </button>
        <button
          type="button"
          className="rcw-btn rcw-btn-secondary"
          onClick={onDismiss}
          disabled={isSubmitting}
        >
          Not now
        </button>
      </div>
    </form>
  );
}
