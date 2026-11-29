# Dela launch checklist

## Implemented in test preview
- Cloudflare Worker, D1, admin login, catalog and CJ draft import with variants.
- CJ inventory/freight estimates, provisional pricing and margin checks.
- US address autocomplete with opt-in and manual fallback.
- Server-side cart validation, up to three distinct lines, per-line freight estimates.
- Expiring ZIP-bound checkout snapshots, scheduled cleanup.
- Stripe test payment history, manual reconciliation, scheduled reconciliation code.
- Test shipping-address sync and fulfillment review queue.

## Launch blockers (do not enable live payments or supplier spending)
1. Verify multi-line preview, scheduled execution and Stripe webhook delivery.
2. Verify CJ freight method compatibility, warehouse availability and combined freight semantics against current supplier documentation and actual quotes.
3. Add durable product/variant eligibility, approved shipping methods, variant pricing and publishing enforcement.
4. Bind full validated address to an expiring single-use checkout, revalidate price/stock/freight before payment, and enforce idempotent payment creation and reconciliation.
5. Confirm tax, refund, cancellation, privacy, address retention and customer support policies.
6. Verify supplier order creation, tracking, cancellation, duplicate prevention, spending caps and approval workflow. Never submit a real supplier order in test mode.
7. Verify end-to-end test payment, address match, fulfillment dry run, tracking and failure recovery.
8. Connect dela.habari.uk custom Worker domain and verify TLS/DNS.
9. Obtain explicit launch approval, configure live credentials separately, and perform controlled launch.

## Known limitations
- Public preview limited to three lines; quota budget weighted by line count.
- Separate freight estimates are provisional, not a guaranteed upper bound.
- Factory-only stock and unconfirmed freight methods cannot authorize payment.
- ZIP snapshots do not bind full street addresses or authorize payment.
- No live Stripe checkout or supplier purchase endpoint is enabled.
- No new paid subscription introduced; usage charges may apply to providers.
