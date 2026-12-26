// POST /api/inquiry — project inquiry from /contact/.
// Validates JSON, honeypot silently ok, simple rate limit (same email >=5/hour,
// plus same IP hash >=10/hour like onboarding), inserts into D1 inquiries,
// optional Resend alert (never blocks). Style follows onboarding.js.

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
  if (!env.DB) return json({ ok: false, error: "The inquiry form is temporarily unavailable. Please email Muhammad at muhammadkhuhroedu@gmail.com instead." }, 503);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "Invalid submission. Please try again or email Muhammad instead." }, 400);
  }
  if (!body || typeof body !== "object") {
    return json({ ok: false, error: "Invalid submission. Please try again or email Muhammad instead." }, 400);
  }

  // Honeypot: bots fill the hidden field — pretend success, store nothing.
  if (clean(body.company_website_confirm)) return json({ ok: true });

  const name = clean(body.name, 120);
  const businessName = clean(body.business_name, 160) || null;
  const email = clean(body.email, 200).toLowerCase();
  const phone = clean(body.phone, 40) || null;
  const industry = clean(body.industry, 60) || null;
  const existingWebsite = clean(body.existing_website, 300) || null;
  const websiteType = clean(body.website_type, 80) || null;
  const description = clean(body.description, 4000);
  const budgetRange = clean(body.budget_range, 60) || null;

  if (!name) return json({ ok: false, error: "Please enter your name." }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return json({ ok: false, error: "Please enter a valid email address so Muhammad can reply." }, 400);
  }
  if (description.length < 10) {
    return json({ ok: false, error: "Please add a short project description (at least a sentence)." }, 400);
  }

  const ip = request.headers.get("cf-connecting-ip") || "";
  const ipHash = ip ? await sha256(ip) : null;

  // Rate limits: same email >=5 in the last hour, or same IP >=10/hour.
  const byEmail = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM inquiries WHERE email = ? AND created_at > datetime('now','-1 hour')"
  ).bind(email).first();
  if (byEmail && byEmail.n >= 5) {
    return json({ ok: false, error: "Several inquiries from this email were already received in the last hour. Muhammad replies within 1 business day — or email him directly." }, 429);
  }
  if (ipHash) {
    const byIp = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM inquiries WHERE ip_hash = ? AND created_at > datetime('now','-1 hour')"
    ).bind(ipHash).first();
    if (byIp && byIp.n >= 10) {
      return json({ ok: false, error: "Too many submissions from this connection. Please try again later, or email Muhammad directly." }, 429);
    }
  }

  await env.DB.prepare(
    `INSERT INTO inquiries (name, business_name, email, phone, industry,
       existing_website, website_type, description, budget_range, ip_hash)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(name, businessName, email, phone, industry, existingWebsite, websiteType, description, budgetRange, ipHash).run();

  const alert = sendAlert(env, `New website inquiry — ${businessName || name}`, [
    `New project inquiry from /contact/.`,
    `Name: ${name}`,
    businessName ? `Business: ${businessName}` : ``,
    `Email: ${email}`,
    phone ? `Phone: ${phone}` : ``,
    industry ? `Industry: ${industry}` : ``,
    websiteType ? `Website type: ${websiteType}` : ``,
    existingWebsite ? `Existing website: ${existingWebsite}` : ``,
    budgetRange ? `Budget range: ${budgetRange}` : ``,
    `Description: ${description}`,
  ].filter(Boolean));
  if (waitUntil) waitUntil(alert); else await alert;

  return json({ ok: true }, 201);
}

// POST only: Pages Functions automatically returns 405 for other methods
// when only onRequestPost is exported.
