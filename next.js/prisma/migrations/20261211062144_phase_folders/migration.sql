-- CreateEnum
CREATE TYPE "RequestStatus" AS ENUM ('ABIERTA', 'ATENDIDA');

-- DropIndex
DROP INDEX "ProjectFile_projectId_createdAt_idx";

-- AlterTable
ALTER TABLE "Phase" ADD COLUMN     "folderId" TEXT;

-- AlterTable
ALTER TABLE "ProjectFile" ADD COLUMN     "requestId" TEXT;

-- CreateTable
CREATE TABLE "ChangeRequest" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "authorId" TEXT,
    "text" TEXT NOT NULL,
    "status" "RequestStatus" NOT NULL DEFAULT 'ABIERTA',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),

    CONSTRAINT "ChangeRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PhaseFolder" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "parentId" TEXT,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PhaseFolder_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ChangeRequest_projectId_createdAt_idx" ON "ChangeRequest"("projectId", "createdAt");

-- CreateIndex
CREATE INDEX "PhaseFolder_projectId_idx" ON "PhaseFolder"("projectId");

-- CreateIndex
CREATE INDEX "ProjectFile_projectId_createdAt_requestId_idx" ON "ProjectFile"("projectId", "createdAt", "requestId");

-- AddForeignKey
ALTER TABLE "Phase" ADD CONSTRAINT "Phase_folderId_fkey" FOREIGN KEY ("folderId") REFERENCES "PhaseFolder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectFile" ADD CONSTRAINT "ProjectFile_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "ChangeRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChangeRequest" ADD CONSTRAINT "ChangeRequest_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChangeRequest" ADD CONSTRAINT "ChangeRequest_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PhaseFolder" ADD CONSTRAINT "PhaseFolder_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PhaseFolder" ADD CONSTRAINT "PhaseFolder_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "PhaseFolder"("id") ON DELETE SET NULL ON UPDATE CASCADE;
