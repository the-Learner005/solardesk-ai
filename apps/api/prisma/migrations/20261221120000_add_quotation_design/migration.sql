-- Quotation design: company images, theme, numbering, extra contact details,
-- product descriptions, a memo per quotation line, and the printed number.

-- AlterTable
ALTER TABLE "organizations" ADD COLUMN     "branch_address" TEXT,
ADD COLUMN     "cover_image_key" TEXT,
ADD COLUMN     "logo_key" TEXT,
ADD COLUMN     "phone2" TEXT,
ADD COLUMN     "quotation_digits" INTEGER NOT NULL DEFAULT 4,
ADD COLUMN     "quotation_prefix" TEXT NOT NULL DEFAULT 'Q-',
ADD COLUMN     "quotation_theme" TEXT NOT NULL DEFAULT 'solar-green',
ADD COLUMN     "show_cover_page" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "stamp_key" TEXT,
ADD COLUMN     "theme_primary" TEXT,
ADD COLUMN     "theme_secondary" TEXT,
ADD COLUMN     "website" TEXT;

-- AlterTable
ALTER TABLE "products" ADD COLUMN     "description" TEXT;

-- AlterTable
ALTER TABLE "quotation_items" ADD COLUMN     "memo" TEXT;

-- Existing quotations get the number they were shown with until now ("Q-0001"),
-- then the column becomes required.
ALTER TABLE "quotations" ADD COLUMN     "reference" TEXT;
UPDATE "quotations" SET "reference" = 'Q-' || lpad("number"::text, 4, '0');
ALTER TABLE "quotations" ALTER COLUMN "reference" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "quotations_organization_id_reference_key" ON "quotations"("organization_id", "reference");

-- Hand-written rules (Prisma cannot express CHECK constraints).
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_quotation_digits_check"
  CHECK ("quotation_digits" BETWEEN 1 AND 9);
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_quotation_prefix_check"
  CHECK (length("quotation_prefix") <= 10);
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_theme_colours_check"
  CHECK (("theme_primary" IS NULL OR "theme_primary" ~ '^#[0-9a-f]{6}$')
     AND ("theme_secondary" IS NULL OR "theme_secondary" ~ '^#[0-9a-f]{6}$'));
