# DVLA proxy (Cloudflare Worker)

Keeps the DVLA VES API key off the web page. Deploy once:

    cd dvla-proxy && npm install
    npx wrangler secret put DVLA_API_KEY     # paste the key when prompted
    npx wrangler deploy

Then set `DVLA_PROXY_URL` near the top of the DVLA section in `index.html` to the Worker URL.
Check `ALLOWED_ORIGINS` (the site's origin) and `JWKS_URL` (Neon Auth public keys) in `wrangler.toml` first.
Run `migrations/001_dvla_columns.sql` on the Neon database BEFORE deploying the front end.
