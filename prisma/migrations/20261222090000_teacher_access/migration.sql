-- One lecturer runs a class. The id is a Mongo user, so there is no foreign key.
ALTER TABLE "TeachingClass" ADD COLUMN "teacherUserId" TEXT;
ALTER TABLE "TeachingClass" ADD COLUMN "scoresVisible" BOOLEAN NOT NULL DEFAULT true;
CREATE INDEX "TeachingClass_teacherUserId_status_idx" ON "TeachingClass"("teacherUserId", "status");

-- Replaces the list of course codes in src/config/endedCourses.ts. The courses that list
-- matched today start out ended, so nothing changes for their learners.
ALTER TABLE "TeachingCourse" ADD COLUMN "endedAt" TIMESTAMP(3);
UPDATE "TeachingCourse"
SET "endedAt" = CURRENT_TIMESTAMP
WHERE "courseCode" ILIKE '%ITM%' OR "courseCode" ILIKE '%HRM%';
