# Dela Commerce — Phase 1 preview
A dependency-free browser storefront with demo catalog, category filters, search and a persistent local cart. No real products, payment, backend, admin, or supplier integration yet.

## Deploy
Upload the contents of this folder (not the ZIP itself) to your GitHub repository. In Cloudflare Workers & Pages create a Worker from the Git repository. Use npm install if a build command is required and npx wrangler deploy as the deploy command. Alternatively run npm install and npm run deploy locally after authenticating Wrangler. Preview the workers.dev URL first. Do not change existing Shopify DNS until ready.

## Next phases
Server-owned catalog and pricing in D1; authenticated admin; Stripe test checkout with signed webhook verification and idempotent order creation; authorized supplier integration with stock and price checks, spending limits and tracking; privacy, returns, shipping and tax configuration. Never store secrets in GitHub source. Demo prices and items are illustrative.
