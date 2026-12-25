// GET /api/config — public checkout configuration (no secrets).
export async function onRequestGet({ env }) {
  return new Response(JSON.stringify({
    ok: true,
    amount_cents: 24900,
    currency: "usd",
    checkout_enabled: Boolean(env.POLAR_CHECKOUT_URL),
  }), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
}
