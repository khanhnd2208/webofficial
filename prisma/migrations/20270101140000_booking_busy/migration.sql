CREATE TABLE "BookingBusy" (
  "id" TEXT PRIMARY KEY,
  "scheduleId" TEXT NOT NULL REFERENCES "BookingSchedule"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "seriesId" TEXT NOT NULL,
  "startAt" TIMESTAMPTZ(3) NOT NULL,
  "endAt" TIMESTAMPTZ(3) NOT NULL,
  CHECK ("startAt" < "endAt" AND MOD(EXTRACT(EPOCH FROM "startAt"), 1800) = 0
    AND MOD(EXTRACT(EPOCH FROM "endAt"), 1800) = 0),
  EXCLUDE USING gist (tstzrange("startAt", "endAt") WITH &&)
);
CREATE INDEX "BookingBusy_scheduleId_startAt_idx" ON "BookingBusy"("scheduleId","startAt");
CREATE INDEX "BookingBusy_seriesId_startAt_idx" ON "BookingBusy"("seriesId","startAt");
