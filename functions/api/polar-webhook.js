// POST /api/polar-webhook — Polar (Standard Webhooks) signature-verified.
// Set POLAR_WEBHOOK_SECRET in Pages env vars. Updates order payment status
// using metadata.order_reference sent at checkout.
function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

async function verify(request, bodyText, secret) {
  const id = request.headers.get("webhook-id");
  const timestamp = request.headers.get("webhook-timestamp");
  const signature = request.headers.get("webhook-signature");
  if (!id || !timestamp || !signature) return false;
  // Reject stale timestamps (>5 minutes).
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const secretBytes = Uint8Array.from(atob(secret.replace(/^whsec_/, "")), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("raw", secretBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${timestamp}.${bodyText}`));
  const expected = btoa(String.fromCharCode(...new Uint8Array(mac)));
  return signature.split(" ").some((part) => {
    const value = part.includes(",") ? part.split(",")[1] : part;
    if (!value || value.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < value.length; i++) diff |= value.charCodeAt(i) ^ expected.charCodeAt(i);
    return diff === 0;
  });
}

export async function onRequestPost({ request, env }) {
  if (!env.POLAR_WEBHOOK_SECRET || !env.DB) return json({ ok: false, error: "Webhook not configured." }, 503);
  const bodyText = await request.text();
  let valid = false;
  try { valid = await verify(request, bodyText, env.POLAR_WEBHOOK_SECRET); } catch { valid = false; }
  if (!valid) return json({ ok: false, error: "Invalid signature." }, 401);

  let event;
  try { event = JSON.parse(bodyText); } catch { return json({ ok: false, error: "Invalid JSON." }, 400); }

  const data = event.data || {};
  const reference =
    data.metadata?.order_reference ||
    data.checkout?.metadata?.order_reference ||
    data.custom_field_data?.order_reference ||
    null;

  const paidTypes = ["order.created", "order.paid", "checkout.updated"];
  if (reference && paidTypes.includes(event.type)) {
    const isPaid = event.type !== "checkout.updated" || data.status === "succeeded" || data.status === "confirmed";
    if (isPaid) {
      await env.DB.prepare(
        "UPDATE orders SET payment_status = 'paid', status = 'paid', polar_order_id = COALESCE(?, polar_order_id), polar_checkout_id = COALESCE(?, polar_checkout_id), updated_at = datetime('now') WHERE reference = ?"
      ).bind(data.id && event.type.startsWith("order.") ? String(data.id) : null,
             data.checkout_id ? String(data.checkout_id) : (event.type === "checkout.updated" && data.id ? String(data.id) : null),
             String(reference).toUpperCase()).run();
    }
  }
  return json({ ok: true });
}
