/**
 * Form validation shared by the browser (instant feedback) and the server
 * action (the real check). Pure functions, unit-tested.
 */
export type Rule =
  | { type: "required"; message?: string }
  | { type: "email"; message?: string }
  | { type: "phone"; message?: string }
  | { type: "minLength"; value: number; message?: string }
  | { type: "maxLength"; value: number; message?: string }
  | { type: "pattern"; value: RegExp; message: string }
  | { type: "accepted"; message?: string };

export interface FieldSchema {
  label: string;
  rules: Rule[];
}

export type FormSchema<K extends string = string> = Record<K, FieldSchema>;
export type FieldErrors<K extends string = string> = Partial<Record<K, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^\+?[0-9 ()\-]{7,20}$/;

export function validateField(value: string | undefined, field: FieldSchema): string | null {
  const v = (value ?? "").trim();
  for (const rule of field.rules) {
    switch (rule.type) {
      case "required":
        if (!v) return rule.message ?? `Please enter ${field.label.toLowerCase()}.`;
        break;
      case "accepted":
        if (v !== "on" && v !== "true") return rule.message ?? `Please confirm ${field.label.toLowerCase()}.`;
        break;
      case "email":
        if (v && !EMAIL.test(v)) return rule.message ?? "Please enter a valid email address, like name@example.com.";
        break;
      case "phone":
        if (v && !PHONE.test(v)) return rule.message ?? "Please enter a valid phone number.";
        break;
      case "minLength":
        if (v && v.length < rule.value) return rule.message ?? `${field.label} must be at least ${rule.value} characters.`;
        break;
      case "maxLength":
        if (v.length > rule.value) return rule.message ?? `${field.label} must be at most ${rule.value} characters.`;
        break;
      case "pattern":
        if (v && !rule.value.test(v)) return rule.message;
        break;
    }
  }
  return null;
}

export function validateForm<K extends string>(values: Partial<Record<K, string>>, schema: FormSchema<K>): FieldErrors<K> {
  const errors: FieldErrors<K> = {};
  for (const key of Object.keys(schema) as K[]) {
    const err = validateField(values[key], schema[key]);
    if (err) errors[key] = err;
  }
  return errors;
}

export function formDataToValues<K extends string>(data: FormData, schema: FormSchema<K>): Partial<Record<K, string>> {
  const values: Partial<Record<K, string>> = {};
  for (const key of Object.keys(schema) as K[]) {
    const v = data.get(key);
    if (typeof v === "string") values[key] = v;
  }
  return values;
}

/** State returned by form server actions (and rendered by the form). */
export type FormState<K extends string = string> =
  | { status: "idle" }
  | { status: "invalid"; errors: FieldErrors<K>; values: Partial<Record<K, string>> }
  | { status: "error"; message: string; values: Partial<Record<K, string>> }
  | { status: "success"; message: string };
