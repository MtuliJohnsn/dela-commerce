-- Test checkout destination binding; no payment authorization.
CREATE TABLE IF NOT EXISTS test_checkout_intents (
 id TEXT PRIMARY KEY,
 destination_zip TEXT NOT NULL CHECK(length(destination_zip)=5),
 cart_json TEXT NOT NULL,
 subtotal_cents INTEGER NOT NULL CHECK(subtotal_cents>0),
 shipping_status TEXT NOT NULL CHECK(shipping_status IN ('unavailable','review_required')),
 created_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS test_checkout_intents_expiry ON test_checkout_intents(expires_at);
