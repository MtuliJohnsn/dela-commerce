# Dela Commerce

Dela is a general store for winter accessories, travel and tech, and workwear. The launch package uses Shopify for the storefront, cart, checkout, and order management. The Cloudflare Worker in this repository provides the existing catalog and fulfillment test preview.

## Shopify launch package

- [Store theme](shopify/Dela-Shopify-Theme.zip) is ready to upload as a draft Shopify theme.
- [Product catalog](shopify/Dela-Shopify-Draft-Products.csv) contains five unpublished drafts with zero inventory.
- [Launch setup](shopify/Dela-Launch-Setup.md) covers the store menu, supplier variant mapping, shipping, domain connection, and checkout verification.

The planned storefront address is `dela.habari.uk`. The launch setup describes how to route this subdomain to Shopify while keeping the Habari tools site at `habari.uk`.

## Cloudflare Worker preview

The preview uses Cloudflare Workers, D1, CJdropshipping inventory and freight estimates, and Stripe test payments. See [preview status and checks](NEXT_STEPS.md) for the Worker implementation and its launch limitations.

Run `npm install` and `npm run dev` to start the local Worker. With the correct Cloudflare account and D1 database configured, `npm run deploy` deploys the preview. Keep service credentials in Cloudflare secrets.
