-- How many days a new quotation is valid; set by each company.
ALTER TABLE "organizations" ADD COLUMN "quotation_valid_days" INTEGER NOT NULL DEFAULT 7;
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_quotation_valid_days_check"
  CHECK ("quotation_valid_days" BETWEEN 1 AND 365);
