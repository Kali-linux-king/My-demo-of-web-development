-- myweb-portfolio onboarding invite confirmations (D1: myweb-portfolio-orders)
-- Client confirms they sent Muhammad official admin invites.
ALTER TABLE onboarding ADD COLUMN github_invite_sent INTEGER NOT NULL DEFAULT 0;
ALTER TABLE onboarding ADD COLUMN cloudflare_invite_sent INTEGER NOT NULL DEFAULT 0;
