-- DropForeignKey
ALTER TABLE "share_link_sections" DROP CONSTRAINT "share_link_sections_link_id_fkey";

-- DropForeignKey
ALTER TABLE "share_link_sections" DROP CONSTRAINT "share_link_sections_section_id_fkey";

-- AlterTable
ALTER TABLE "share_links" ADD COLUMN     "warned_at" TIMESTAMP(3);

-- DropTable
DROP TABLE "share_link_sections";

-- CreateTable
CREATE TABLE "share_link_items" (
    "link_id" TEXT NOT NULL,
    "item_id" TEXT NOT NULL,

    CONSTRAINT "share_link_items_pkey" PRIMARY KEY ("link_id","item_id")
);

-- CreateIndex
CREATE INDEX "share_link_items_item_id_idx" ON "share_link_items"("item_id");

-- AddForeignKey
ALTER TABLE "share_link_items" ADD CONSTRAINT "share_link_items_link_id_fkey" FOREIGN KEY ("link_id") REFERENCES "share_links"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "share_link_items" ADD CONSTRAINT "share_link_items_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

