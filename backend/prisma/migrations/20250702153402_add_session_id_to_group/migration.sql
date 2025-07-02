/*
  Warnings:

  - Added the required column `sessionId` to the `groups` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "groups" ADD COLUMN "sessionId" TEXT;

-- AddForeignKey
ALTER TABLE "groups" ADD CONSTRAINT "groups_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "telegram_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
