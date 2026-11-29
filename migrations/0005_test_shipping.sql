CREATE TABLE IF NOT EXISTS test_shipping_addresses (
 order_id TEXT PRIMARY KEY REFERENCES test_checkout_orders(id),
 recipient TEXT NOT NULL,
 line1 TEXT NOT NULL,
 line2 TEXT NOT NULL DEFAULT '',
 city TEXT NOT NULL,
 state TEXT NOT NULL,
 postal_code TEXT NOT NULL,
 country TEXT NOT NULL CHECK(country='US'),
 fetched_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
