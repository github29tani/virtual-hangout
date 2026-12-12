-- AlterTable
ALTER TABLE "RoomMember" ADD COLUMN "mutedUntil" DATETIME;

-- AlterTable
ALTER TABLE "RoomSettings" ADD COLUMN "enableMusic" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "UserReport" ADD COLUMN "reportedRoomId" TEXT;
ALTER TABLE "UserReport" ADD COLUMN "reportedMessageId" TEXT;
