CREATE TABLE IF NOT EXISTS test_fulfillment_queue (
 order_id TEXT PRIMARY KEY REFERENCES test_checkout_orders(id),
 status TEXT NOT NULL DEFAULT 'pending_review' CHECK(status IN ('pending_review','blocked')),
 reason TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
