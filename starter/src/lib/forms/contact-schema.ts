import type { FormSchema } from "./validation";

export type ContactField = "name" | "email" | "message" | "consent";

export const contactSchema: FormSchema<ContactField> = {
  name: { label: "Your name", rules: [{ type: "required" }, { type: "maxLength", value: 100 }] },
  email: { label: "Your email address", rules: [{ type: "required" }, { type: "email" }, { type: "maxLength", value: 200 }] },
  message: { label: "A message", rules: [{ type: "required" }, { type: "minLength", value: 10 }, { type: "maxLength", value: 2000 }] },
  consent: { label: "that we may reply to you by email", rules: [{ type: "accepted" }] },
};
