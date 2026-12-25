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

### Polar setup (one-time, by Muhammad)
1. In Polar, create a product "Complete Business Website" priced $249 one-time.
2. Create/copy its checkout link.
3. In Cloudflare Pages → myweb-portfolio → Settings → Variables, set `POLAR_CHECKOUT_URL` to that link (production + preview), then redeploy.
4. Optional webhook: in Polar add webhook endpoint `https://myweb-portfolio.pages.dev/api/polar-webhook` (order/checkout events), copy its signing secret, set `POLAR_WEBHOOK_SECRET` in Pages variables.
Until step 3 is done, orders are still recorded in D1 and the page tells the customer Muhammad will email the payment link.
