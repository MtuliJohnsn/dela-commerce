CREATE TABLE IF NOT EXISTS product_variants (
 product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
 supplier_vid TEXT NOT NULL,
 supplier_sku TEXT NOT NULL,
 options TEXT NOT NULL,
 cost_cents INTEGER CHECK(cost_cents >= 0),
 fetched_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(product_id,supplier_vid)
);
