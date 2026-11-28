# Dela continuation checkpoint

Confirmed by owner: admin login, product management, CJ authentication. Storefront reads active D1 products; deployment verification pending. CJ search and draft preparation added, untested. No automatic purchasing or live payments.

Next: verify CJ search endpoint, response fields, API points and currency; add persistent token/search cache, variant IDs, shipping quotes and stock checks. Test image editing and draft publication. Configure Stripe test-mode secrets in Worker runtime, implement server-priced Checkout, verified idempotent webhooks and order lifecycle. Add supplier fulfillment with explicit approval, spending caps, duplicate protection and tracking. Confirm tax, shipping, returns, privacy and customer support policies. Security review and integration tests before live launch. Connect dela.habari.uk after checking existing Shopify DNS. Never commit secrets. Review Shopify and AutoDS subscriptions separately.
