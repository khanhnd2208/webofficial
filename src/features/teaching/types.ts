import {
	ATTENDANCE_MAX_POINTS,
	ABSENCE_DEDUCTION_POINTS,
	CP_MAX_POINTS,
	GIFT_DEDUCTION_POINTS,
	TOTAL_MAX_POINTS,
	type AttendanceStatus,
	type CpPolicy,
	type CpResult,
} from './domain/cp';
import type { PublicRecallLetter } from '@/features/active-recall/letters/types';
import type { RecallClosure } from '@/features/active-recall/closureTime';

import type { ArenaGroup } from './domain/recallArena';
import type { TeachingClassSetupInput } from './schemas';

export type TeachingClassStatus = 'ACTIVE' | 'ARCHIVED';
export type TeachingCourseStatus = 'ACTIVE' | 'ARCHIVED';
export type TeachingEnrollmentStatus = 'ACTIVE' | 'WITHDRAWN';
export type TeachingDependencyCounts = {
	classes?: number;
	activeClasses?: number;
	decks?: number;
	activeDecks?: number;
	classLinks?: number;
	students?: number;
	attendance?: number;
	participation?: number;
	groups?: number;
	notes?: number;
	publicLinks?: number;
	customizedSessions?: number;
	studentPage?: number;
	sharing?: number;
	cards?: number;
};
export type TeachingAttendanceMethod = 'ROLL_CALL' | 'SHORT_TEST';
export type LearningExperienceChoice = 'CHALLENGE' | 'SUPPORT';

export interface TeachingCourseRecord {
	id: string;
	courseCode: string;
	courseName: string;
	status: TeachingCourseStatus;
	createdAt: string;
	updatedAt: string;
	/** Set when the course is over for learners. */
	endedAt?: string | null;
}

export interface TeachingCourseListItem extends TeachingCourseRecord {
	classCount: number;
	activeClassCount: number;
	tutorialCount: number;
	deckCount: number;
	publishedDeckCount: number;
	activeDeckCount: number;
	canDelete: boolean;
	canArchive: boolean;
	archiveBlockers: TeachingDependencyCounts;
	deleteBlockers: TeachingDependencyCounts;
	classes: TeachingClassListItem[];
}

export interface TeachingClassRecallAssignment {
	id: string;
	deckId: string;
	slug: string;
	title: string;
	lessonLabel: string;
	status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
	cardCount: number;
	enabled: boolean;
	displayOrder: number;
}

export interface TeachingClassRecord {
	id: string;
	courseId: string;
	courseCode: string;
	courseName: string;
	groupNo: string;
	classCode?: string;
	term: string;
	credits: number | null;
	lecturerName: string;
	lecturerCode: string;
	totalWeeks: number;
	attendanceMaxPoints: number;
	cpMaxPoints: number;
	absenceDeductionPoints: number;
	lateDeductionPoints: number;
	lateCountsTowardAbsenceThreshold: boolean;
	giftDeductionPoints: number;
	absenceThresholdPercent: number;
	exceedingAbsenceZeroesAttendance: boolean;
	lateGraceMinutes: number;
	status: TeachingClassStatus;
	publicSlug: string | null;
	publicTitle: string;
	publicSummary: string;
	publicDescription: string;
	publicAnnouncement: string;
	attendanceVisible: boolean;
	classRules: string;
	/** Lecturer in charge; null means only the admin runs the class. */
	teacherUserId?: string | null;
	scoresVisible?: boolean;
	createdAt: string;
	updatedAt: string;
}

export interface TeachingClassListItem extends TeachingClassRecord {
	studentCount: number;
	tutorialCount: number;
	sessionsTaken: number;
	sessionCount: number;
	averageAttendance: number | null;
	averageCp: number | null;
	averageTotal: number | null;
	atRiskCount: number;
	bannedCount: number;
	canDelete: boolean;
	deleteBlockers: TeachingDependencyCounts;
}

export interface TeachingTutorialRecord {
	id: string;
	classId: string;
	code: string;
	name: string;
	room: string;
	scheduleNote: string;
	displayOrder: number;
	studentCount: number;
}

export interface TeachingSessionRecord {
	id: string;
	classId: string;
	tutorialClassId: string;
	weekNumber: number;
	heldOn: string | null;
	topic: string;
	method: TeachingAttendanceMethod;
	isCancelled: boolean;
	attendanceTakenAt: string | null;
	attendanceOpen: boolean;
	participationTakenAt: string | null;
	participationOpen: boolean;
}

export interface TeachingAttendanceMark {
	status: AttendanceStatus;
	note: string;
}

export interface TeachingParticipationMark {
	points: number;
	note: string;
}

export interface TeachingGradebookStudent {
	enrollmentId: string;
	studentId: string;
	orderNo: number;
	tutorialClassId: string | null;
	enrolledFromWeek: number;
	status: TeachingEnrollmentStatus;
	giftCount: number;
	studentCode: string;
	familyName: string;
	givenName: string;
	homeClassCode: string;
	majorName: string;
	dateOfBirth: string | null;
	email: string | null;
	note: string;
	marks: Record<string, TeachingAttendanceMark>;
	participation: Record<string, TeachingParticipationMark>;
	cp: CpResult;
}

export interface TeachingGradebook {
	class: TeachingClassRecord;
	policy: CpPolicy;
	tutorials: TeachingTutorialRecord[];
	sessions: TeachingSessionRecord[];
	students: TeachingGradebookStudent[];
	stats: {
		studentCount: number;
		sessionsTaken: number;
		averageAttendance: number | null;
		averageCp: number | null;
		averageTotal: number | null;
		atRiskCount: number;
		bannedCount: number;
	};
}

export interface TeachingAttendanceMutationResult {
	session: TeachingSessionRecord;
	students: TeachingGradebookStudent[];
	stats: TeachingGradebook['stats'];
}

export type TeachingParticipationMutationResult = TeachingAttendanceMutationResult;

export type TeachingGroupAuditAction =
	| 'CONFIGURE'
	| 'OPEN'
	| 'LOCK'
	| 'MOVE'
	| 'UNDO'
	| 'TRANSFER_LEADER'
	| 'RANDOMIZE'
	| 'CLEAR'
	| 'RENAME'
	| 'ADD_BATCH'
	| 'REMOVE'
	| 'UPDATE_CAPACITY';

export interface TeachingGroupAssignmentRecord {
	enrollmentId: string;
	groupId: string;
	groupOrder: number;
	memberOrder: number;
	studentCode: string;
	familyName: string;
	givenName: string;
	learningExperience?: LearningExperienceChoice | null;
}

export interface TeachingGroupRecord {
	id: string;
	displayOrder: number;
	maxSize: number | null;
	effectiveMaxSize: number;
	assignments: TeachingGroupAssignmentRecord[];
}

export interface TeachingGroupBoard {
	classId: string;
	tutorialClassId: string;
	tutorialCode: string;
	tutorialName: string;
	groupCount: number;
	defaultGroupSize: number;
	version: number;
	configured: boolean;
	activeStudentCount: number;
	assignedCount: number;
	groups: TeachingGroupRecord[];
	unassigned: Array<
		Pick<
			TeachingGroupAssignmentRecord,
			'enrollmentId' | 'studentCode' | 'familyName' | 'givenName' | 'learningExperience'
		>
	>;
}

export interface PublicTeachingGroupBoard extends TeachingGroupBoard {
	slug: string;
}

export type GroupNumbersByTutorial = Record<string, Record<string, number>>;

export interface TeachingClassSetupResult {
	gradebook: TeachingGradebook;
	createdStudentCount: number;
}

export type TeachingClassSetupDraft = TeachingClassSetupInput;

export interface TeachingRosterStudent {
	enrollmentId: string;
	studentId: string;
	orderNo: number;
	tutorialClassId: string | null;
	enrolledFromWeek: number;
	status: TeachingEnrollmentStatus;
	giftCount: number;
	studentCode: string;
	familyName: string;
	givenName: string;
	homeClassCode: string;
	majorName: string;
	dateOfBirth: string | null;
	email: string | null;
	note: string;
	learningExperience?: LearningExperienceChoice | null;
	learningExperienceSelectedAt?: string | null;
}

export interface TeachingPublicLink {
	id: string;
	label: string;
	url: string;
	description: string;
	displayOrder: number;
}

export interface TeachingPublicPageConfig {
	class: TeachingClassRecord;
	links: TeachingPublicLink[];
}

export type TeachingClassNoteStatus = 'DRAFT' | 'PUBLISHED' | 'MODIFIED';

export interface TeachingClassNoteRecord {
	id: string;
	classId: string;
	draftTitle: string;
	draftHtml: string;
	publishedTitle: string | null;
	publishedHtml: string | null;
	displayOrder: number;
	publishedAt: string | null;
	updatedAt: string;
	status: TeachingClassNoteStatus;
}

export interface PublicClassNote {
	id: string;
	title: string;
	html: string;
	publishedAt: string;
}

export interface TeachingAttendanceBoardConfig {
	class: TeachingClassRecord;
	attendanceVisible: boolean;
	scoresVisible: boolean;
	classRules: string;
	publicPath: string | null;
}

export interface PublicAttendanceBoardStudent {
	enrollmentId: string;
	orderNo: number;
	tutorialClassId: string | null;
	studentCode: string;
	familyName: string;
	givenName: string;
	/** Capability flag only; the birth date value is never exposed publicly. */
	hasDateOfBirth?: boolean;
	enrolledFromWeek: number;
	/** Lecturer notes stay in Studio: the public board carries status and points only. */
	marks: Record<string, { status: AttendanceStatus }>;
	participation: Record<string, { points: number }>;
	cp: CpResult;
	learningExperience?: LearningExperienceChoice | null;
}

export interface LearningExperienceSession {
	authenticated: boolean;
	accessMode?: LearningExperienceAccessMode;
	student?: {
		enrollmentId: string;
		studentCode: string;
		fullName: string;
	};
	choice?: LearningExperienceChoice | null;
	selectedAt?: string | null;
	/** A saved choice is final for the student; only the lecturer can change it. */
	locked?: boolean;
}

export type LearningExperienceAccessMode = 'OPEN' | 'DOB_PASSWORD';

export interface LearningExperienceStudentOption {
	enrollmentId: string;
	studentCode: string;
	fullName: string;
	accessMode: LearningExperienceAccessMode;
}

export interface TeachingGiftMutationResult {
	student: TeachingGradebookStudent;
	stats: TeachingGradebook['stats'];
}

export interface PublicRecallDeckListItem {
	id: string;
	slug: string;
	title: string;
	lessonLabel: string;
	description: string;
	cardCount: number;
}

export interface PublicClassBoard {
	/** False when the lecturer hid attendance, CP and totals; the marks are then left out. */
	scoresVisible?: boolean;
	slug: string;
	title: string;
	summary: string;
	description: string;
	announcement: string;
	courseId?: string;
	courseCode: string;
	courseName: string;
	groupNo: string;
	classCode?: string;
	term: string;
	credits: number | null;
	lecturerName: string;
	rules: string;
	updatedAt: string;
	policy: CpPolicy;
	tutorials: TeachingTutorialRecord[];
	sessions: TeachingSessionRecord[];
	students: PublicAttendanceBoardStudent[];
	links: TeachingPublicLink[];
	notes?: PublicClassNote[];
	recallDecks?: PublicRecallDeckListItem[];
	/** Case Study entries students can open; 0 when switched off. */
	caseStudyCount?: number;
	/** Lecturer letters behind the envelope in Ôn tập. */
	letters?: PublicRecallLetter[];
	/** When the lecturer has closed Ôn tập for now; the tab then shows a notice instead. */
	recallClosure?: RecallClosure;
}

export type PublicAttendanceBoard = PublicClassBoard;

export function getCpPolicyText(
	policy: Pick<
		CpPolicy,
		| 'absenceThresholdPercent'
		| 'attendanceMaxPoints'
		| 'cpMaxPoints'
		| 'absenceDeductionPoints'
		| 'lateDeductionPoints'
		| 'lateCountsTowardAbsenceThreshold'
		| 'exceedingAbsenceZeroesAttendance'
		| 'giftDeductionPoints'
	>,
): string[] {
	const attendanceMax = policy.attendanceMaxPoints ?? ATTENDANCE_MAX_POINTS;
	const cpMax = policy.cpMaxPoints ?? CP_MAX_POINTS;
	const absenceDeduction = policy.absenceDeductionPoints ?? ABSENCE_DEDUCTION_POINTS;
	const lateDeduction = policy.lateDeductionPoints ?? ABSENCE_DEDUCTION_POINTS;
	const lateRule = policy.lateCountsTowardAbsenceThreshold ?? true;
	const zeroAttendanceRule = policy.exceedingAbsenceZeroesAttendance ?? false;
	const giftDeduction = policy.giftDeductionPoints ?? GIFT_DEDUCTION_POINTS;
	return [
		`Chuyên cần tối đa ${attendanceMax} điểm; vắng không phép trừ ${absenceDeduction.toString().replace('.', ',')} điểm, đi muộn trừ ${lateDeduction.toString().replace('.', ',')} điểm.`,
		`CP hoạt động tối đa ${cpMax} điểm; mỗi tuần có thể chấm 0,5; 1 hoặc 2 điểm. Gift trừ ${giftDeduction.toString().replace('.', ',')} điểm CP.`,
		`Tổng điểm học phần từ Chuyên cần và CP, tối đa ${TOTAL_MAX_POINTS} điểm.`,
		`${lateRule ? 'Đi muộn được tính vào' : 'Đi muộn không tính vào'} ngưỡng vắng ${policy.absenceThresholdPercent}% để xét điều kiện chuyên cần.`,
		zeroAttendanceRule
			? `Vắng không phép vượt quá ${policy.absenceThresholdPercent}% tổng số buổi vẫn được dự thi, nhưng điểm chuyên cần tự động về 0 (điểm CP vẫn tính bình thường).`
			: `Vắng không phép vượt quá ${policy.absenceThresholdPercent}% tổng số buổi sẽ khiến sinh viên không đủ điều kiện thi.`,
		'Vắng có phép không bị trừ điểm chuyên cần.',
	];
}

// Recall arena ("Kiểm tra bài cũ")

export interface RecallArenaPlayer {
	enrollmentId: string;
	/** The student's own class: their CP is always written there. */
	classId: string;
	tutorialClassId: string | null;
	enrolledFromWeek: number;
	studentCode: string;
	familyName: string;
	givenName: string;
	/** Lecturer-only: drives the group filter, never shown on the projector. */
	group: ArenaGroup | null;
	/** Attendance status by session id. */
	attendance: Record<string, AttendanceStatus>;
	/** CP points by session id. */
	cp: Record<string, number>;
}

export interface RecallArenaDeck {
	deckId: string;
	title: string;
	lessonLabel: string;
	status: 'DRAFT' | 'PUBLISHED';
	cardCount: number;
}

export interface RecallArenaCard {
	id: string;
	deckId: string;
	question: string;
	answer: string;
	questionVi: string;
	answerVi: string;
}

/** One active class of the course, with what the setup needs to pick a session. */
export interface RecallArenaClass {
	id: string;
	classCode: string;
	term: string;
	tutorials: Array<{ id: string; code: string; name: string }>;
	/** Sessions that were not cancelled, in week order. */
	sessions: TeachingSessionRecord[];
	defaultSessionId: string | null;
	/** Decks switched on for this class: the starting lesson choice. */
	enabledDeckIds: string[];
}

/** Everything the course-level arena needs: every active class, its roster and every lesson. */
export interface RecallArenaData {
	course: { id: string; courseCode: string; courseName: string };
	/** Today in Vietnam (YYYY-MM-DD): classes meeting today start ticked. */
	todayIso: string;
	classes: RecallArenaClass[];
	players: RecallArenaPlayer[];
	decks: RecallArenaDeck[];
	cards: RecallArenaCard[];
}

/** One saved call in the arena, as the history panel shows it. */
export interface RecallArenaTurnRecord {
	clientId: string;
	/** Epoch milliseconds, like the browser's own history entries. */
	playedAt: number;
	/** Game day in Vietnam (YYYY-MM-DD). */
	playedOn: string;
	/** Null for a player outside the course roster, or a student since removed. */
	enrollmentId: string | null;
	guest: boolean;
	guestGroup: 'CHALLENGE' | 'SUPPORT' | null;
	playerName: string;
	studentCode: string;
	cardId: string | null;
	question: string;
	result: 'pass' | 'fail' | 'skip';
	award: number | null;
	cpAfter: number | null;
	/** Previous mark on a newly committed CP award. */
	cpPrevious?: number;
	giftAfter: number | null;
}

export interface RecallArenaAwardResult {
	enrollmentId: string;
	sessionId: string;
	previous: number;
	points: number;
	changed: boolean;
}
