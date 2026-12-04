-- UI-only settings that used to live in a Firestore document.
ALTER TABLE "SystemSettings" ADD COLUMN "preferences" JSONB;
