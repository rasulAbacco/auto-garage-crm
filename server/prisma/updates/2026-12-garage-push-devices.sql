-- Motor Desk app: phones of garage owners, so new bookings ring with the app closed.
--
-- Run once on the live CRM database BEFORE deploying this version of the server:
--   npm run db:update:push-devices          (uses DATABASE_URL from .env)
--
-- Only adds one new table; nothing is changed or removed. Safe to run more than once.
CREATE TABLE IF NOT EXISTS "GarageDevice" (
    "id" SERIAL NOT NULL,
    "token" TEXT NOT NULL,
    "userId" INTEGER NOT NULL,
    "platform" TEXT NOT NULL DEFAULT 'android',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "GarageDevice_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "GarageDevice_token_key" ON "GarageDevice"("token");
CREATE INDEX IF NOT EXISTS "GarageDevice_userId_idx" ON "GarageDevice"("userId");
