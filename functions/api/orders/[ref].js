// GET /api/orders/:ref?email=... — order status, requires matching email.
function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

export async function onRequestGet({ request, env, params }) {
  if (!env.DB) return json({ ok: false, error: "Unavailable." }, 503);
  const email = (new URL(request.url).searchParams.get("email") || "").trim().toLowerCase();
  if (!email) return json({ ok: false, error: "Email required." }, 400);
  const row = await env.DB.prepare(
    "SELECT reference, business_name, status, payment_status, amount_cents, currency, created_at FROM orders WHERE reference = ? AND email = ?"
  ).bind(String(params.ref || "").toUpperCase(), email).first();
  if (!row) return json({ ok: false, error: "Order not found." }, 404);
  return json({ ok: true, order: row });
}
