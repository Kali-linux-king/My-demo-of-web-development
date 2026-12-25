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


// Optional Resend email alert. Enabled only when RESEND_API_KEY and
// ORDER_ALERT_EMAIL are set (RESEND_FROM optional). Never blocks an order.
function escHtml(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function sendOrderAlert(env, subject, lines){
  try{
    if(!env.RESEND_API_KEY || !env.ORDER_ALERT_EMAIL) return;
    await fetch("https://api.resend.com/emails",{
      method:"POST",
      headers:{Authorization:`Bearer ${env.RESEND_API_KEY}`,"content-type":"application/json"},
      body:JSON.stringify({
        from: env.RESEND_FROM || "Website Orders <onboarding@resend.dev>",
        to:[env.ORDER_ALERT_EMAIL],
        subject,
        text:lines.join("\n"),
        html:"<p>"+lines.map(escHtml).join("<br>")+"</p>"
      })
    });
  }catch{ /* fail silently */ }
}

export async function onRequestPost({ request, env, waitUntil }) {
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
      const before = await env.DB.prepare(
        "SELECT reference, business_name, full_name, email, phone, payment_status FROM orders WHERE reference = ?"
      ).bind(String(reference).toUpperCase()).first();
      await env.DB.prepare(
        "UPDATE orders SET payment_status = 'paid', status = 'paid', polar_order_id = COALESCE(?, polar_order_id), polar_checkout_id = COALESCE(?, polar_checkout_id), updated_at = datetime('now') WHERE reference = ?"
      ).bind(data.id && event.type.startsWith("order.") ? String(data.id) : null,
             data.checkout_id ? String(data.checkout_id) : (event.type === "checkout.updated" && data.id ? String(data.id) : null),
             String(reference).toUpperCase()).run();
      if (before && before.payment_status !== "paid") {
        const alert = sendOrderAlert(env, `Website order PAID ${before.reference} — ${before.business_name}`, [
          `A website order has been paid via Polar.`,
          `Reference: ${before.reference}`,
          `Business: ${before.business_name}`,
          `Name: ${before.full_name}`,
          `Email: ${before.email}`,
          `Phone: ${before.phone}`,
          `Payment status: paid ($249)`,
        ]);
        if (waitUntil) waitUntil(alert); else await alert;
      }
    }
  }
  return json({ ok: true });
}
