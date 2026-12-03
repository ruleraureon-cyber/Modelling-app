"use server";
import { contactSchema, type ContactField } from "./contact-schema";
import { deliverSubmission } from "./deliver";
import { formDataToValues, validateForm, type FormState } from "./validation";

/**
 * Contact form server action. Validates on the server (never trust the
 * browser), then delivers via the configured adapter.
 *
 * Demo mode: the starter's demo form posts `mode=demo`; it is validated for
 * real but deliberately NOT sent anywhere, and says so.
 */
export async function submitContact(_prev: FormState<ContactField>, data: FormData): Promise<FormState<ContactField>> {
  const values = formDataToValues(data, contactSchema);
  // Honeypot: real people never fill the hidden "website" field.
  if (typeof data.get("website") === "string" && data.get("website") !== "") {
    return { status: "success", message: "Thanks — your message has been received." };
  }
  const errors = validateForm(values, contactSchema);
  if (Object.keys(errors).length > 0) return { status: "invalid", errors, values };

  if (data.get("mode") === "demo") {
    return { status: "success", message: "Demo only: your message passed server-side validation but was not sent anywhere." };
  }

  const result = await deliverSubmission("contact", {
    name: values.name ?? "",
    email: values.email ?? "",
    message: values.message ?? "",
  });
  if (result.ok) return { status: "success", message: "Thanks — your message has been sent. We’ll reply by email." };
  return {
    status: "error",
    message:
      result.reason === "not-configured"
        ? "Sorry, this form isn’t connected yet, so your message could not be sent. Please try another way to get in touch."
        : "Sorry, your message could not be sent. Please try again in a moment.",
    values,
  };
}
