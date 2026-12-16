import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";

interface BaseProps {
  name: string;
  label: string;
  hint?: ReactNode;
  error?: string | null;
}

/** Text-like input with label, hint and error wired up for screen readers. */
export function TextField({ name, label, hint, error, ...input }: BaseProps & InputHTMLAttributes<HTMLInputElement>) {
  const id = `f-${name}`;
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint && <p id={`${id}-hint`} className="field__hint">{hint}</p>}
      <input id={id} name={name} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...input} />
      {error && <p id={`${id}-error`} className="field__error">{error}</p>}
    </div>
  );
}

export function TextAreaField({ name, label, hint, error, ...input }: BaseProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = `f-${name}`;
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint && <p id={`${id}-hint`} className="field__hint">{hint}</p>}
      <textarea id={id} name={name} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...input} />
      {error && <p id={`${id}-error`} className="field__error">{error}</p>}
    </div>
  );
}

export function CheckboxField({ name, label, error, ...input }: BaseProps & InputHTMLAttributes<HTMLInputElement>) {
  const id = `f-${name}`;
  return (
    <div className="field">
      <div className="flex items-start gap-3">
        <input id={id} name={name} type="checkbox" className="mt-1 size-5 shrink-0" aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} {...input} />
        <label htmlFor={id} className="font-normal">{label}</label>
      </div>
      {error && <p id={`${id}-error`} className="field__error">{error}</p>}
    </div>
  );
}
