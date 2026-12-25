// POST /api/onboarding — post-payment client onboarding details.
// Validates order reference + email against D1 orders, stores onboarding row,
// optional logo/photo to private R2, optional Resend alert (never blocks).
const MAX_FILE = 5 * 1024 * 1024;
const IMAGE_TYPES = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif", "image/svg+xml": "svg" };

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}
function clean(v, max = 500) {
  return String(v ?? "").trim().slice(0, max);
}
async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function escHtml(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function sendAlert(env, subject, lines){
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
  if (!env.DB) return json({ ok: false, error: "Onboarding is temporarily unavailable. Please email Muhammad instead." }, 503);

  let form;
  try {
    form = await request.formData();
  } catch {
    return json({ ok: false, error: "Invalid form submission." }, 400);
  }

  // Honeypot
  if (clean(form.get("company_website_hp"))) return json({ ok: true });

  const reference = clean(form.get("reference"), 40).toUpperCase();
  const email = clean(form.get("email"), 200).toLowerCase();
  if (!reference) return json({ ok: false, error: "Please enter your order reference code (it looks like MW-XXXX-XXXX)." }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ ok: false, error: "Please enter the email address you used when ordering." }, 400);

  const order = await env.DB.prepare(
    "SELECT reference, business_name, full_name, email, payment_status FROM orders WHERE reference = ?"
  ).bind(reference).first();
  if (!order || order.email.toLowerCase() !== email) {
    return json({ ok: false, error: "We could not match that reference code with that email. Please check both — the reference is on your order confirmation — or email Muhammad for help." }, 404);
  }

  const ip = request.headers.get("cf-connecting-ip") || "";
  const ipHash = ip ? await sha256(ip) : null;
  if (ipHash) {
    const recent = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM onboarding WHERE ip_hash = ? AND created_at > datetime('now','-1 hour')"
    ).bind(ipHash).first();
    if (recent && recent.n >= 10) return json({ ok: false, error: "Too many submissions from this connection. Please try again later." }, 429);
  }

  const githubUsername = clean(form.get("github_username"), 100).replace(/^@/, "") || null;
  const cloudflareEmail = clean(form.get("cloudflare_email"), 200).toLowerCase() || null;
  if (cloudflareEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cloudflareEmail)) {
    return json({ ok: false, error: "Please enter a valid Cloudflare account email, or leave it blank for now." }, 400);
  }
  const domainName = clean(form.get("domain_name"), 200) || null;
  const domainStatus = clean(form.get("domain_status"), 40) || null;
  const notes = clean(form.get("notes"), 3000) || null;
  const githubInviteSent = form.get("github_invite_sent") ? 1 : 0;
  const cloudflareInviteSent = form.get("cloudflare_invite_sent") ? 1 : 0;

  // Optional logo/photo -> private R2
  let logoKey = null;
  let logoName = null;
  const file = form.get("logo");
  if (file && typeof file === "object" && file.size > 0) {
    const ext = IMAGE_TYPES[file.type];
    if (!ext) return json({ ok: false, error: "Logo/photo must be a PNG, JPG, WEBP, GIF, or SVG image." }, 400);
    if (file.size > MAX_FILE) return json({ ok: false, error: "Logo/photo must be 5 MB or smaller. You can email larger files instead." }, 400);
    if (!env.UPLOADS) return json({ ok: false, error: "Upload is temporarily unavailable. Submit without the file and email it to Muhammad." }, 503);
    logoKey = `onboarding/${reference}-${Date.now()}.${ext}`;
    logoName = clean(file.name, 200);
    await env.UPLOADS.put(logoKey, file.stream(), {
      httpMetadata: { contentType: file.type },
      customMetadata: { reference, originalName: logoName },
    });
  }

  await env.DB.prepare(
    `INSERT INTO onboarding (reference, email, github_username, cloudflare_email,
       domain_name, domain_status, logo_key, logo_name, notes, ip_hash,
       github_invite_sent, cloudflare_invite_sent)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(reference, email, githubUsername, cloudflareEmail, domainName, domainStatus, logoKey, logoName, notes, ipHash, githubInviteSent, cloudflareInviteSent).run();

  const alert = sendAlert(env, `Onboarding received ${reference} — ${order.business_name}`, [
    `Client onboarding details received.`,
    `Reference: ${reference}`,
    `Business: ${order.business_name}`,
    `Email: ${email}`,
    `Payment status: ${order.payment_status}`,
    `GitHub username: ${githubUsername || "(not provided yet)"} — Admin invite sent: ${githubInviteSent ? "YES" : "not yet"}`,
    `Cloudflare email: ${cloudflareEmail || "(not provided yet)"} — Administrator invite sent: ${cloudflareInviteSent ? "YES" : "not yet"}`,
    `Domain: ${domainName || "(none yet)"} — status: ${domainStatus || "(not stated)"}`,
    logoKey ? `Logo/photo uploaded: yes` : `Logo/photo uploaded: no`,
    notes ? `Notes: ${notes}` : ``,
  ].filter(Boolean));
  if (waitUntil) waitUntil(alert); else await alert;

  return json({ ok: true, reference, payment_status: order.payment_status }, 201);
}
