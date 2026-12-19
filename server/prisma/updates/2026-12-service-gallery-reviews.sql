-- Extra service photos and customer reviews for the Motor Konnect app.
-- Safe to run more than once: only adds what is missing, changes no existing data.
ALTER TABLE "GarageMarketplaceService"
  ADD COLUMN IF NOT EXISTS "gallery" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

CREATE TABLE IF NOT EXISTS "GarageServiceReview" (
  "id" SERIAL NOT NULL,
  "garageServiceId" INTEGER NOT NULL,
  "customerName" TEXT NOT NULL,
  "rating" INTEGER NOT NULL DEFAULT 5,
  "comment" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "GarageServiceReview_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "GarageServiceReview_garageServiceId_idx"
  ON "GarageServiceReview"("garageServiceId");

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'GarageServiceReview_garageServiceId_fkey') THEN
    ALTER TABLE "GarageServiceReview"
      ADD CONSTRAINT "GarageServiceReview_garageServiceId_fkey"
      FOREIGN KEY ("garageServiceId") REFERENCES "GarageMarketplaceService"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
