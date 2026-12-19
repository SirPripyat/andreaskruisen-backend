-- DropForeignKey
ALTER TABLE "Notification" DROP CONSTRAINT "Notification_seasonId_fkey";

-- DropForeignKey
ALTER TABLE "Notification" DROP CONSTRAINT "Notification_userId_fkey";

-- DropTable
DROP TABLE "Notification";

-- DropEnum
DROP TYPE "NotificationType";
