-- AlterTable
ALTER TABLE "ChatRoom" ADD COLUMN     "guestEmail" TEXT,
ADD COLUMN     "guestName" TEXT,
ADD COLUMN     "targetRole" "Role",
ADD COLUMN     "targetUserId" INTEGER;
