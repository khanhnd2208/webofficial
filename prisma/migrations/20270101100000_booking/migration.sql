-- CreateTable
CREATE TABLE "BookingSchedule" (
    "id" TEXT NOT NULL DEFAULT 'main',
    "ownerUserId" TEXT NOT NULL,
    "ownerEmail" TEXT NOT NULL,
    "accepting" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "BookingSchedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BookingWindow" (
    "id" TEXT NOT NULL,
    "scheduleId" TEXT NOT NULL,
    "startAt" TIMESTAMPTZ(3) NOT NULL,
    "endAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BookingWindow_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BookingAppointment" (
    "id" TEXT NOT NULL,
    "scheduleId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "displayName" TEXT,
    "email" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "mode" TEXT NOT NULL,
    "suggestedPlace" TEXT,
    "note" TEXT,
    "startAt" TIMESTAMPTZ(3) NOT NULL,
    "endAt" TIMESTAMPTZ(3) NOT NULL,
    "proposedStartAt" TIMESTAMPTZ(3),
    "proposedEndAt" TIMESTAMPTZ(3),
    "place" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "closedBy" TEXT,
    "closeMessage" TEXT,
    "closedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "BookingAppointment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BookingChange" (
    "id" TEXT NOT NULL,
    "appointmentId" TEXT,
    "actorId" TEXT NOT NULL,
    "operation" TEXT NOT NULL,
    "idempotencyKey" TEXT,
    "fingerprint" TEXT,
    "fromStartAt" TIMESTAMPTZ(3),
    "toStartAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BookingChange_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BookingMail" (
    "id" TEXT NOT NULL,
    "appointmentId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "event" TEXT NOT NULL,
    "recipient" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'QUEUED',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leaseUntil" TIMESTAMPTZ(3),
    "sentAt" TIMESTAMPTZ(3),
    "errorCode" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BookingMail_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BookingWindow_scheduleId_startAt_idx" ON "BookingWindow"("scheduleId", "startAt");

-- CreateIndex
CREATE INDEX "BookingAppointment_userId_status_idx" ON "BookingAppointment"("userId", "status");

-- CreateIndex
CREATE INDEX "BookingAppointment_scheduleId_status_startAt_idx" ON "BookingAppointment"("scheduleId", "status", "startAt");

-- CreateIndex
CREATE INDEX "BookingChange_appointmentId_createdAt_idx" ON "BookingChange"("appointmentId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "BookingChange_actorId_operation_idempotencyKey_key" ON "BookingChange"("actorId", "operation", "idempotencyKey");

-- CreateIndex
CREATE INDEX "BookingMail_state_nextAttemptAt_idx" ON "BookingMail"("state", "nextAttemptAt");

-- CreateIndex
CREATE UNIQUE INDEX "BookingMail_appointmentId_version_event_recipient_key" ON "BookingMail"("appointmentId", "version", "event", "recipient");

-- AddForeignKey
ALTER TABLE "BookingWindow" ADD CONSTRAINT "BookingWindow_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES "BookingSchedule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingAppointment" ADD CONSTRAINT "BookingAppointment_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES "BookingSchedule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingChange" ADD CONSTRAINT "BookingChange_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "BookingAppointment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingMail" ADD CONSTRAINT "BookingMail_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "BookingAppointment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Rules the application also checks, kept here so no code path can break them.

-- Free time is whole half-hours and never overlaps itself.
ALTER TABLE "BookingWindow"
    ADD CONSTRAINT "BookingWindow_slots_check" CHECK (
        "startAt" < "endAt"
        AND MOD(EXTRACT(EPOCH FROM "startAt")::BIGINT, 1800) = 0
        AND MOD(EXTRACT(EPOCH FROM "endAt")::BIGINT, 1800) = 0
    ),
    ADD CONSTRAINT "BookingWindow_no_overlap" EXCLUDE USING gist (tstzrange("startAt", "endAt") WITH &&);

ALTER TABLE "BookingAppointment"
    ADD CONSTRAINT "BookingAppointment_status_check" CHECK ("status" IN ('PENDING', 'CONFIRMED', 'DECLINED', 'CANCELLED')),
    ADD CONSTRAINT "BookingAppointment_mode_check" CHECK ("mode" IN ('ONLINE', 'IN_PERSON')),
    ADD CONSTRAINT "BookingAppointment_slots_check" CHECK (
        "startAt" < "endAt"
        AND MOD(EXTRACT(EPOCH FROM "startAt")::BIGINT, 1800) = 0
        AND MOD(EXTRACT(EPOCH FROM "endAt")::BIGINT, 1800) = 0
    ),
    ADD CONSTRAINT "BookingAppointment_proposal_check" CHECK (
        ("proposedStartAt" IS NULL AND "proposedEndAt" IS NULL)
        OR ("proposedStartAt" < "proposedEndAt" AND "status" = 'CONFIRMED')
    ),
    -- Two approved appointments never share a minute. Requests still waiting may.
    ADD CONSTRAINT "BookingAppointment_no_overlap" EXCLUDE USING gist (tstzrange("startAt", "endAt") WITH &&) WHERE ("status" = 'CONFIRMED');
