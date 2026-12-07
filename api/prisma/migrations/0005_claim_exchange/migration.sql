-- AlterTable
ALTER TABLE "item_claims" ADD COLUMN     "exchange_id" TEXT;

-- CreateIndex
CREATE INDEX "item_claims_exchange_id_idx" ON "item_claims"("exchange_id");

-- AddForeignKey
ALTER TABLE "item_claims" ADD CONSTRAINT "item_claims_exchange_id_fkey" FOREIGN KEY ("exchange_id") REFERENCES "gift_exchanges"("id") ON DELETE SET NULL ON UPDATE CASCADE;

