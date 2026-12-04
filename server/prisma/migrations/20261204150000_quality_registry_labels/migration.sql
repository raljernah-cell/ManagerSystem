-- Builder labels kept next to the optional lookup/org references so a schema
-- reads back exactly as the UI entered it.
ALTER TABLE "QualityRegistry" ADD COLUMN "categoryLabel" VARCHAR(120);
ALTER TABLE "QualityRegistry" ADD COLUMN "ownerLabel" VARCHAR(200);
