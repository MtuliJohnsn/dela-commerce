CREATE TABLE IF NOT EXISTS test_checkout_orders (
 id TEXT PRIMARY KEY,
 stripe_session_id TEXT UNIQUE,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','session_created','paid','expired','failed')),
 subtotal_cents INTEGER NOT NULL CHECK(subtotal_cents > 0),
 currency TEXT NOT NULL DEFAULT 'USD',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS test_checkout_items (
 order_id TEXT NOT NULL REFERENCES test_checkout_orders(id),
 product_id INTEGER NOT NULL,
 product_name TEXT NOT NULL,
 supplier TEXT NOT NULL,
 supplier_vid TEXT NOT NULL,
 option_label TEXT NOT NULL,
 quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 10),
 unit_price_cents INTEGER NOT NULL CHECK(unit_price_cents > 0),
 PRIMARY KEY(order_id,product_id,supplier_vid)
);