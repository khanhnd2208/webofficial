-- CreateTable
CREATE TABLE "RecallLetter" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "bodyHtml" TEXT NOT NULL,
    "signature" TEXT NOT NULL DEFAULT '',
    "status" "PublishStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RecallLetter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecallLetterClass" (
    "letterId" TEXT NOT NULL,
    "classId" TEXT NOT NULL,

    CONSTRAINT "RecallLetterClass_pkey" PRIMARY KEY ("letterId","classId")
);

-- CreateIndex
CREATE INDEX "RecallLetter_courseId_status_publishedAt_idx" ON "RecallLetter"("courseId", "status", "publishedAt" DESC);

-- CreateIndex
CREATE INDEX "RecallLetterClass_classId_idx" ON "RecallLetterClass"("classId");

-- AddForeignKey
ALTER TABLE "RecallLetter" ADD CONSTRAINT "RecallLetter_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "TeachingCourse"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecallLetterClass" ADD CONSTRAINT "RecallLetterClass_letterId_fkey" FOREIGN KEY ("letterId") REFERENCES "RecallLetter"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecallLetterClass" ADD CONSTRAINT "RecallLetterClass_classId_fkey" FOREIGN KEY ("classId") REFERENCES "TeachingClass"("id") ON DELETE CASCADE ON UPDATE CASCADE;
