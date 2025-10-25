/*
  Warnings:

  - A unique constraint covering the columns `[userId,targetUserId,guestId,status]` on the table `ChatRoom` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "Message" ADD COLUMN     "senderName" TEXT;

-- CreateIndex
CREATE INDEX "ChatRoom_userId_idx" ON "ChatRoom"("userId");

-- CreateIndex
CREATE INDEX "ChatRoom_targetUserId_idx" ON "ChatRoom"("targetUserId");

-- CreateIndex
CREATE UNIQUE INDEX "ChatRoom_userId_targetUserId_guestId_status_key" ON "ChatRoom"("userId", "targetUserId", "guestId", "status");

-- AddForeignKey
ALTER TABLE "ChatRoom" ADD CONSTRAINT "ChatRoom_targetUserId_fkey" FOREIGN KEY ("targetUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
