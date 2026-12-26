# Website Portfolio by Muhammad

Fast, professional demo websites for local businesses — designed to shine on large computer displays and fully responsive down to mobile. Static HTML/CSS/JS, no build step, deployed on Cloudflare Pages. All pages are set to `noindex`.

Live showcase: https://myweb-portfolio.pages.dev/

## Personalized demos — plumbing & HVAC
Fourteen demo homepages prepared for real Florida businesses, using their real names, cities, and phone numbers (ratings shown only where verified). Each is a concept preview, not the business's official website.

- `cds-plumbing/` — CDS Plumbing Services, Leesburg
- `ponds-heating-cooling/` — Ponds Heating and Cooling, Ocala
- `charlies-plumbing/` — Charlie's Plumbing, Leesburg
- `dons-plumbing/` — Don's Plumbing, Lecanto
- `aces-drain/` — Aces Drain, Ocala
- `all-brevard-air-heat/` — All Brevard Air & Heat, Cocoa
- `avalon-air-heating/` — Avalon Air & Heating, Spring Hill
- `peace-of-mind-plumbing/` — Peace of Mind Plumbing, Bradenton
- `cj-bass-plumbing/` — CJ Bass Plumbing, Fernandina Beach
- `hh-plumbing/` — H&H Plumbing Contractors, Melbourne
- `platinum-air-solutions/` — Platinum Air Solutions, Dunnellon
- `fresh-air-ac/` — Fresh Air A/C Services, Riverview
- `naples-plumbing/` — Naples Plumbing LLC, Naples
- `echols-plumbing-ac/` — Echols Plumbing & Air Conditioning, Okeechobee

## Concept demos — more industries
Desktop-first concept websites for fictional businesses with sample (555) phone numbers, showing range across industries:

- `roofing-demo/` — Summit Ridge Roofing, Ocala (concept)
- `dental-demo/` — Brightpath Dental Studio, Gainesville (concept)
- `law-firm-demo/` — Harlan & Reed Law, Orlando (concept)
- `restaurant-demo/` — Ember & Oak Kitchen, Winter Park (concept)

## Structure
- `index.html` — portfolio showcase linking all 18 demos
- One folder per demo, each a single self-contained `index.html`

## Order / checkout system
- `order/` — order page: https://myweb-portfolio.pages.dev/order/ ($249 one-time website)
- `functions/api/orders.js` — POST /api/orders: validates form, saves order to D1, uploads optional payment screenshot to private R2, returns reference code + Polar checkout URL
- `functions/api/orders/[ref].js` — GET order status (reference + matching email)
- `functions/api/config.js` — public checkout config
- `functions/api/polar-webhook.js` — Polar webhook (Standard Webhooks signature verified) marking orders paid
- `migrations/0001_orders.sql` — orders table schema
- `wrangler.toml` — Pages bindings: D1 `DB` = myweb-portfolio-orders, R2 `UPLOADS` = myweb-portfolio-uploads (private bucket)

### Polar checkout — LIVE (2026-12-25)
- Product "Complete Business Website" ($249 one-time) in Polar org FreelanceClause.
- Checkout link: https://buy.polar.sh/polar_cl_dXmrphG1hzgHXrymFbT4G4D9V92jpyv96EE1q33EoXg
- `POLAR_CHECKOUT_URL` is set in Cloudflare Pages variables (production + preview) AND in `wrangler.toml` [vars] (wrangler config overrides dashboard variables on deploy, so both must agree).
- Webhook "MyWeb Portfolio Webhook" created in Polar → `https://myweb-portfolio.pages.dev/api/polar-webhook`. **Integration complete 2026-12-25:** Muhammad set `POLAR_WEBHOOK_SECRET` (Secret/encrypted, production) in Cloudflare Pages variables and production was redeployed; unsigned/invalid-signature POST verified returning 401 "Invalid signature." (503 before the secret was set), `/api/config` returns `checkout_enabled:true`. Paid orders auto-mark paid in D1 via the webhook. Never commit the webhook secret to this repo.

### Order alerts, pricing/FAQ, policies, contact (2026-12-25)
- Homepage now has a $249 pricing section (what's included, 3–5 business days, 2 revision rounds), an 8-question FAQ, and Muhammad's contact email muhammadkhuhroedu@gmail.com in the hero, pricing card, and footer. Order page also shows the contact email.
- New pages: `privacy/` (Privacy Policy) and `terms/` (Terms & Refunds — full refund before work starts, partial after first draft, none after launch; no ranking/lead guarantees), linked from homepage and order-page footers.
- **Email order alerts (optional, needs setup):** `functions/api/orders.js` and `functions/api/polar-webhook.js` send a Resend email alert on a new order and on a paid order **only if** `RESEND_API_KEY` and `ORDER_ALERT_EMAIL` are set in Cloudflare Pages variables (`RESEND_FROM` optional, defaults to `onboarding@resend.dev`). Muhammad must create a Resend API key and set `RESEND_API_KEY` as a **Secret** in Pages > myweb-portfolio > Settings > Variables (plus `ORDER_ALERT_EMAIL=muhammadkhuhroedu@gmail.com`), then redeploy. Alerts fail silently and never block an order. Never commit the Resend key.
- A Muse cron job `order-watch` (every 30 minutes) also checks the D1 orders table and notifies Muhammad on WhatsApp about new/paid orders, so he is covered even before Resend is set up.

### Post-payment onboarding — next steps (2026-12-25)
- `next-steps/` — guide page: https://myweb-portfolio.pages.dev/next-steps/ (accepts `?ref=MW-XXXX-XXXX&email=` prefill). Step-by-step admin-access flow (updated 2026-12-25 per Muhammad): 1) free GitHub account + create repo + invite `Kali-linux-king` as **Admin** collaborator (Settings → Collaborators → Add people; or share username for guidance — code lives in client's account), 2) free Cloudflare account + client adds own payment method (domain only, hosting $0) + invite `muhammadkhuhroedu@gmail.com` as **Administrator** member (Manage Account → Members → Invite) so Muhammad buys domain/connects Pages/DNS/SSL in client's account, removable anytime, 3) domain confirmed in form; Muhammad buys it inside client's Cloudflare account only after client confirms name+price (~$10–15/yr, owned by client), 4) logo/photos/services/reviews. Prominent security promises: never share password/card, official invites only, client owns everything, access removable anytime, domain only with explicit confirmation.
- `functions/api/onboarding.js` — POST /api/onboarding: validates reference+email match an order in D1 (friendly 404 otherwise), stores onboarding row incl. optional `github_invite_sent`/`cloudflare_invite_sent` checkboxes, optional logo/photo (images ≤5 MB) to private R2 under `onboarding/`, Resend alert if env set (never blocks).
- `migrations/0002_onboarding.sql` — onboarding table; applied to remote D1 `myweb-portfolio-orders` 2026-12-25. `migrations/0003_onboarding_invites.sql` — invite-confirmation columns; applied remote 2026-12-25.
- `terms/` updated 2026-12-25: account-access section (official Admin/Administrator invites, domain bought in client account after confirmation, never share password/card, access removable anytime).
- Flow wiring: order-page success screen links to `/next-steps/?ref=…&email=…`; terms page and homepage FAQ link to `/next-steps/`.
- **Polar success redirect (Muhammad action):** Polar checkout links take `success_url` as a link setting, not a query-parameter override (per Polar docs, query params only prefill email/name/discount/amount/product). So Muhammad should set the checkout link's **Success URL** in Polar (Checkout Links → "Complete Business Website Checkout" → settings) to `https://myweb-portfolio.pages.dev/next-steps/` so paying clients land on the guide automatically. Until then, the order-page success screen already links there.

### Trust & clarity pass (2026-12-25)
- Homepage: removed misleading aggregate stats (4.9★/393 reviews — those belonged to demo businesses, not Muhammad); fixed hero demo count (24 personalized + 4 concept = 28); added "How it works — 4 simple steps" and honest "About Muhammad" (based in Pakistan, direct/no agency, why $249, demos are concepts not client work, no invented testimonials); pricing now states full cost clearly ($249 total to Muhammad, domain ~$10–15/yr in client's account, hosting $0, no monthly fee, future changes quoted first), what's not included, and refund summary linked to Terms.
- Consistent everywhere (homepage/order/next-steps/terms/FAQ): $249 one-time, 3–5 business days after payment+content+access, 2 revision rounds, domain in client's account after confirmation, hosting $0, replies within 1 business day, changes after launch quoted first.
- Plain-English jargon: GitHub = code storage, Cloudflare = hosting/domain. Payment via Polar, card never seen by Muhammad; official invites only, never password/card; client owns everything, access removable.
- Footers on homepage/order/next-steps/privacy/terms: © Muhammad, email, GitHub github.com/Kali-linux-king, Order/Next-steps/Privacy/Terms links. Privacy now covers next-steps form data (GitHub username, Cloudflare email, domain, logo uploads).
- Remaining recommendations: custom domain for portfolio, a real photo of Muhammad in About, first genuine testimonial after first client, Resend API key for email order alerts.

## Premium portfolio evolution (2026-12-26)
Static HTML/CSS/JS + Cloudflare Pages Functions (no build step). Main pages are indexable; demo pages remain `noindex`.
- `/` homepage (54 demos: 44 personalized + 10 concept), `/about/`, `/services/`, `/demos/` (client-vs-concept classification + filters), `/process/`, `/pricing/` ($249 real package + custom quote), `/contact/` (inquiry form -> POST /api/inquiry -> D1 `inquiries`, migration 0004)
- Industry pages: `/plumbing/`, `/hvac/`, `/roofing/`, `/electrical/`
- New concept demos: `/septic-services/`, `/landscaping/`, `/cleaning-services/`, `/pest-control/`, `/lawn-care/`, `/pressure-washing/` (fictional, 555 numbers, CONCEPT DEMONSTRATION disclaimer)
- `sitemap.xml` + `robots.txt` list indexable main/industry pages only
