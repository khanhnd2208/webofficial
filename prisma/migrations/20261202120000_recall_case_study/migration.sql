-- AlterTable
ALTER TABLE "TeachingCourse" ADD COLUMN "caseStudyEnabled" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "RecallCaseStudy" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "lessonNumber" INTEGER NOT NULL DEFAULT 0,
    "lessonTitle" TEXT NOT NULL DEFAULT '',
    "number" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "context" TEXT NOT NULL,
    "teacherNote" TEXT NOT NULL DEFAULT '',
    "hints" JSONB NOT NULL,
    "questions" JSONB NOT NULL,
    "source" TEXT NOT NULL,
    "status" "PublishStatus" NOT NULL DEFAULT 'PUBLISHED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RecallCaseStudy_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RecallCaseStudy_courseId_status_idx" ON "RecallCaseStudy"("courseId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "RecallCaseStudy_courseId_lessonNumber_number_key" ON "RecallCaseStudy"("courseId", "lessonNumber", "number");

-- AddForeignKey
ALTER TABLE "RecallCaseStudy" ADD CONSTRAINT "RecallCaseStudy_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "TeachingCourse"("id") ON DELETE CASCADE ON UPDATE CASCADE;
