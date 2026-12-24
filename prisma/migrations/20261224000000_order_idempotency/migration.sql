-- Additive only: existing orders keep NULL, and PostgreSQL allows many NULLs in a unique index.
ALTER TABLE "Order" ADD COLUMN "idempotencyKey" TEXT,
ADD COLUMN "idempotencyHash" TEXT;

CREATE UNIQUE INDEX "Order_idempotencyKey_key" ON "Order"("idempotencyKey");
