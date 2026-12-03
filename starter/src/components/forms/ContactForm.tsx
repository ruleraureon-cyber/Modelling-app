"use client";
/**
 * Contact form: instant client validation (on blur and submit) with the same
 * rules the server action enforces; loading, error and success states; focus
 * moves to the first invalid field or to the result message.
 * Works without JavaScript too (progressive enhancement via the server action).
 */
import { useActionState, useEffect, useRef, useState, type FocusEvent, type FormEvent } from "react";
import { submitContact } from "@/lib/forms/contact-action";
import { contactSchema, type ContactField } from "@/lib/forms/contact-schema";
import { formDataToValues, validateField, validateForm, type FieldErrors, type FormState } from "@/lib/forms/validation";
import { CheckboxField, TextAreaField, TextField } from "./Field";

export function ContactForm({ demo = false }: { demo?: boolean }) {
  const [state, action, pending] = useActionState<FormState<ContactField>, FormData>(submitContact, { status: "idle" });
  const [clientErrors, setClientErrors] = useState<FieldErrors<ContactField>>({});
  const form = useRef<HTMLFormElement>(null);
  const status = useRef<HTMLDivElement>(null);

  const serverErrors = state.status === "invalid" ? state.errors : {};
  const errors = { ...serverErrors, ...clientErrors };
  const values = state.status === "invalid" || state.status === "error" ? state.values : {};

  useEffect(() => {
    if (state.status === "success" || state.status === "error") status.current?.focus();
    if (state.status === "success") form.current?.reset();
  }, [state]);

  const check = (target: EventTarget, mode: "blur" | "change") => {
    const t = target as unknown as HTMLInputElement;
    const key = t.name as ContactField;
    if (!(key in contactSchema)) return;
    const value = t.type === "checkbox" ? (t.checked ? "on" : "") : t.value;
    const err = validateField(value, contactSchema[key]);
    setClientErrors((prev) => {
      // Blur only ADDS errors; fixes clear while typing. Removing a message on
      // blur would shift the layout under the pointer mid-click.
      if (mode === "blur" && !err) return prev;
      if (mode === "change" && !prev[key] && !serverErrors[key]) return prev;
      return { ...prev, [key]: err ?? undefined };
    });
  };
  const onBlur = (e: FocusEvent<HTMLFormElement>) => check(e.target, "blur");
  const onChange = (e: FormEvent<HTMLFormElement>) => check(e.target, "change");

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    const found = validateForm(formDataToValues(new FormData(e.currentTarget), contactSchema), contactSchema);
    setClientErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      e.preventDefault();
      e.currentTarget.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
    }
  };

  return (
    <form ref={form} action={action} onSubmit={onSubmit} onBlur={onBlur} onChange={onChange} noValidate className="grid gap-4" aria-describedby={demo ? "contact-demo-note" : undefined}>
      {demo && (
        <p id="contact-demo-note" className="field__hint">
          Demo form: it validates in your browser and again on the server, but nothing is sent anywhere.
        </p>
      )}
      {demo && <input type="hidden" name="mode" value="demo" />}
      <div aria-hidden="true" className="hidden">
        <label htmlFor="f-website">Website</label>
        <input id="f-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <TextField name="name" label="Name" autoComplete="name" required defaultValue={values.name} error={errors.name} />
      <TextField name="email" label="Email" type="email" autoComplete="email" inputMode="email" required defaultValue={values.email} error={errors.email} />
      <TextAreaField name="message" label="Message" required defaultValue={values.message} error={errors.message} hint="At least 10 characters." />
      <CheckboxField name="consent" label="You may reply to me by email about this message." required error={errors.consent} />
      <div>
        <button type="submit" className="btn btn-primary" disabled={pending} aria-disabled={pending}>
          {pending ? "Sending…" : "Send message"}
        </button>
      </div>
      <div ref={status} tabIndex={-1} aria-live="polite" role="status">
        {state.status === "success" && (
          <p className="form-status" data-kind="success">{state.message}</p>
        )}
        {state.status === "error" && (
          <p className="form-status" data-kind="error">{state.message}</p>
        )}
        {state.status === "invalid" && Object.keys(clientErrors).length === 0 && (
          <p className="form-status" data-kind="error">Please correct the highlighted fields.</p>
        )}
      </div>
    </form>
  );
}
