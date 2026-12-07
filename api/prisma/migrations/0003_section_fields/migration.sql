-- CreateTable
CREATE TABLE "section_fields" (
    "id" TEXT NOT NULL,
    "section_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "name_key" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "section_fields_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "item_field_values" (
    "item_id" TEXT NOT NULL,
    "field_id" TEXT NOT NULL,
    "value" TEXT NOT NULL,

    CONSTRAINT "item_field_values_pkey" PRIMARY KEY ("item_id","field_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "section_fields_section_id_name_key_key" ON "section_fields"("section_id", "name_key");

-- CreateIndex
CREATE INDEX "item_field_values_field_id_idx" ON "item_field_values"("field_id");

-- AddForeignKey
ALTER TABLE "section_fields" ADD CONSTRAINT "section_fields_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_field_values" ADD CONSTRAINT "item_field_values_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_field_values" ADD CONSTRAINT "item_field_values_field_id_fkey" FOREIGN KEY ("field_id") REFERENCES "section_fields"("id") ON DELETE CASCADE ON UPDATE CASCADE;

