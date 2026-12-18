-- Additive: backup job liveness (heartbeat + owning process) so abandoned RUNNING rows can be told apart from active ones.
ALTER TABLE "BackupRecord" ADD COLUMN "heartbeatAt" TIMESTAMP(3);
ALTER TABLE "BackupRecord" ADD COLUMN "ownerInstance" TEXT;
