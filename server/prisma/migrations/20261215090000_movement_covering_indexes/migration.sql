-- Covering indexes so dashboard and inventory totals are answered from the index alone.
-- DropIndex
DROP INDEX "StockMovement_timestamp_idx";

-- CreateIndex
CREATE INDEX "StockMovement_timestamp_type_productId_locationId_quantity_idx" ON "StockMovement"("timestamp", "type", "productId", "locationId", "quantity");

-- CreateIndex
CREATE INDEX "StockMovement_type_timestamp_productId_locationId_quantity_idx" ON "StockMovement"("type", "timestamp", "productId", "locationId", "quantity");
