/**
 * Where form submissions go. The starter ships ONE real, generic adapter: an
 * HTTPS webhook (FORM_WEBHOOK_URL), which works with most form/CRM/automation
 * services. A project replaces or extends this once the owner chooses a
 * service. With nothing configured, delivery fails loudly — it never pretends
 * to have sent anything.
 */
export type DeliveryResult = { ok: true } | { ok: false; reason: "not-configured" | "failed" };

export async function deliverSubmission(kind: string, payload: Record<string, string>, fetchImpl: typeof fetch = fetch): Promise<DeliveryResult> {
  const url = process.env.FORM_WEBHOOK_URL;
  if (!url) return { ok: false, reason: "not-configured" };
  try {
    const res = await fetchImpl(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind, submittedAt: new Date().toISOString(), ...payload }),
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok ? { ok: true } : { ok: false, reason: "failed" };
  } catch {
    return { ok: false, reason: "failed" };
  }
}
