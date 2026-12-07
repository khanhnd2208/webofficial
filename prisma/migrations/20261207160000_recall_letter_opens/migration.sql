-- CreateTable
CREATE TABLE "RecallLetterOpen" (
    "letterId" TEXT NOT NULL,
    "visitorId" TEXT NOT NULL,
    "classId" TEXT NOT NULL DEFAULT '',
    "firstOpenedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "beforeTracking" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "RecallLetterOpen_pkey" PRIMARY KEY ("letterId","visitorId")
);

-- AddForeignKey
ALTER TABLE "RecallLetterOpen" ADD CONSTRAINT "RecallLetterOpen_letterId_fkey" FOREIGN KEY ("letterId") REFERENCES "RecallLetter"("id") ON DELETE CASCADE ON UPDATE CASCADE;
