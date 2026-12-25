// POST /api/orders — create a website order, store in D1, screenshot to private R2.
const MAX_FILE = 5 * 1024 * 1024;
const IMAGE_TYPES = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" };

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}
function clean(v, max = 500) {
  return String(v ?? "").trim().slice(0, max);
}
function makeReference() {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let code = "";
  for (const b of bytes) code += chars[b % chars.length];
  return "MW-" + code.slice(0, 4) + "-" + code.slice(4);
}
async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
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
  if (!env.DB) return json({ ok: false, error: "Ordering is temporarily unavailable." }, 503);

  let form;
  try {
    form = await request.formData();
  } catch {
    return json({ ok: false, error: "Invalid form submission." }, 400);
  }

  // Honeypot: bots fill this hidden field.
  if (clean(form.get("company_website_hp"))) return json({ ok: true, reference: makeReference() });

  const fullName = clean(form.get("full_name"), 120);
  const businessName = clean(form.get("business_name"), 160);
  const email = clean(form.get("email"), 200).toLowerCase();
  const phone = clean(form.get("phone"), 40);
  if (!fullName || !businessName || !phone) return json({ ok: false, error: "Please fill in your name, business name, and phone." }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ ok: false, error: "Please enter a valid email address." }, 400);
  if (form.get("consent") !== "yes") return json({ ok: false, error: "Please tick the consent box to continue." }, 400);

  const ip = request.headers.get("cf-connecting-ip") || "";
  const ipHash = ip ? await sha256(ip) : null;

  // Basic rate limit: max 5 orders per IP per hour.
  if (ipHash) {
    const recent = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM orders WHERE ip_hash = ? AND created_at > datetime('now','-1 hour')"
    ).bind(ipHash).first();
    if (recent && recent.n >= 5) return json({ ok: false, error: "Too many orders from this connection. Please try again later." }, 429);
  }

  // Optional payment screenshot -> private R2.
  let screenshotKey = null;
  let screenshotName = null;
  const file = form.get("payment_screenshot");
  const reference = makeReference();
  if (file && typeof file === "object" && file.size > 0) {
    const ext = IMAGE_TYPES[file.type];
    if (!ext) return json({ ok: false, error: "Payment screenshot must be a PNG, JPG, WEBP, or GIF image." }, 400);
    if (file.size > MAX_FILE) return json({ ok: false, error: "Payment screenshot must be 5 MB or smaller." }, 400);
    if (!env.UPLOADS) return json({ ok: false, error: "Screenshot upload is temporarily unavailable. You can submit without it." }, 503);
    screenshotKey = `payment-screenshots/${reference}.${ext}`;
    screenshotName = clean(file.name, 200);
    await env.UPLOADS.put(screenshotKey, file.stream(), {
      httpMetadata: { contentType: file.type },
      customMetadata: { reference, originalName: screenshotName },
    });
  }

  await env.DB.prepare(
    `INSERT INTO orders (reference, full_name, business_name, email, phone, city_state, business_type,
       current_website, services, service_area, preferred_domain, demo_liked, notes,
       screenshot_key, screenshot_name, ip_hash)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    reference, fullName, businessName, email, phone,
    clean(form.get("city_state"), 120) || null,
    clean(form.get("business_type"), 120) || null,
    clean(form.get("current_website"), 300) || null,
    clean(form.get("services"), 1500) || null,
    clean(form.get("service_area"), 500) || null,
    clean(form.get("preferred_domain"), 200) || null,
    clean(form.get("demo_liked"), 120) || null,
    clean(form.get("notes"), 3000) || null,
    screenshotKey, screenshotName, ipHash
  ).run();

  const alert = sendOrderAlert(env, `New website order ${reference} — ${businessName}`, [
    `New website order received.`,
    `Reference: ${reference}`,
    `Business: ${businessName}`,
    `Name: ${fullName}`,
    `Email: ${email}`,
    `Phone: ${phone}`,
    `Payment status: unpaid (awaiting Polar checkout)`,
    screenshotKey ? `Payment screenshot uploaded: yes` : `Payment screenshot uploaded: no`,
  ]);
  if (waitUntil) waitUntil(alert); else await alert;

  const checkoutUrl = env.POLAR_CHECKOUT_URL
    ? env.POLAR_CHECKOUT_URL + (env.POLAR_CHECKOUT_URL.includes("?") ? "&" : "?") +
      "customer_email=" + encodeURIComponent(email) +
      "&metadata[order_reference]=" + encodeURIComponent(reference)
    : null;

  return json({ ok: true, reference, amount_cents: 24900, currency: "usd", checkout_url: checkoutUrl }, 201);
}
