-- CreateEnum
CREATE TYPE "ExchangeStatus" AS ENUM ('active', 'cancelled');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'exchange_added';
ALTER TYPE "NotificationType" ADD VALUE 'exchange_cancelled';

-- CreateTable
CREATE TABLE "gift_exchanges" (
    "id" TEXT NOT NULL,
    "creator_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "ends_on" DATE NOT NULL,
    "price_limit" DECIMAL(12,2),
    "currency" TEXT NOT NULL DEFAULT 'ARS',
    "status" "ExchangeStatus" NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gift_exchanges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exchange_participants" (
    "exchange_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "recipient_id" TEXT NOT NULL,

    CONSTRAINT "exchange_participants_pkey" PRIMARY KEY ("exchange_id","user_id")
);

-- CreateIndex
CREATE INDEX "exchange_participants_user_id_idx" ON "exchange_participants"("user_id");

-- CreateIndex
CREATE INDEX "exchange_participants_user_id_recipient_id_idx" ON "exchange_participants"("user_id", "recipient_id");

-- AddForeignKey
ALTER TABLE "gift_exchanges" ADD CONSTRAINT "gift_exchanges_creator_id_fkey" FOREIGN KEY ("creator_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exchange_participants" ADD CONSTRAINT "exchange_participants_exchange_id_fkey" FOREIGN KEY ("exchange_id") REFERENCES "gift_exchanges"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exchange_participants" ADD CONSTRAINT "exchange_participants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exchange_participants" ADD CONSTRAINT "exchange_participants_recipient_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

