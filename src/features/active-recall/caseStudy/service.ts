import type { Prisma } from '@prisma/client';
import { AppError } from '@/lib/appError';
import { prisma } from '@/lib/prisma';

import { recallOpenCourseWhere } from '../closure';
import { parseCaseStudies } from './parser';
import { storedCaseHintsSchema, storedCaseQuestionsSchema } from './schemas';
import type {
	AdminCaseStudyBoard,
	AdminCaseStudyItem,
	CaseImportPreview,
	CaseParseResult,
	CaseStudyStatus,
	ParsedCase,
	PublicCaseStudyDetail,
	PublicCaseStudyIndex,
	PublicCaseStudyListItem,
} from './types';

const caseOrder = [{ lessonNumber: 'asc' }, { number: 'asc' }] as const;

type CaseRow = {
	id: string;
	lessonNumber: number;
	lessonTitle: string;
	number: number;
	title: string;
	context: string;
	teacherNote: string;
	hints: Prisma.JsonValue;
	questions: Prisma.JsonValue;
	source: string;
	status: CaseStudyStatus;
	updatedAt: Date;
};

function toListItem(
	row: Pick<CaseRow, 'id' | 'lessonNumber' | 'lessonTitle' | 'number' | 'title' | 'questions'>,
): PublicCaseStudyListItem {
	return {
		id: row.id,
		lessonNumber: row.lessonNumber,
		lessonTitle: row.lessonTitle,
		number: row.number,
		title: row.title,
		questionCount: storedCaseQuestionsSchema.parse(row.questions).length,
	};
}

function toAdminItem(row: CaseRow): AdminCaseStudyItem {
	return {
		id: row.id,
		lessonNumber: row.lessonNumber,
		lessonTitle: row.lessonTitle,
		number: row.number,
		title: row.title,
		teacherNote: row.teacherNote,
		status: row.status,
		questionCount: storedCaseQuestionsSchema.parse(row.questions).length,
		hintCount: storedCaseHintsSchema.parse(row.hints).length,
		source: row.source,
		updatedAt: row.updatedAt.toISOString(),
	};
}

function caseData(parsed: ParsedCase) {
	return {
		lessonNumber: parsed.lessonNumber,
		lessonTitle: parsed.lessonTitle,
		number: parsed.number,
		title: parsed.title,
		intro: parsed.intro,
		context: parsed.context,
		teacherNote: parsed.teacherNote,
		hints: parsed.hints,
		questions: parsed.questions,
		source: parsed.source,
	};
}

function throwIfInvalid(result: CaseParseResult) {
	if (result.errors.length > 0) {
		const first = result.errors[0];
		throw new AppError(
			`Nội dung chưa hợp lệ (${result.errors.length} lỗi). ${first.where}: ${first.message}`,
			400,
			'CASE_PARSE',
			undefined,
			{ errors: result.errors },
		);
	}
}

async function requireCourse(courseId: string) {
	const course = await prisma.teachingCourse.findUnique({
		where: { id: courseId },
		select: { id: true, status: true, caseStudyEnabled: true },
	});
	if (!course) throw new AppError('Không tìm thấy môn học', 404, 'NOT_FOUND');
	return course;
}

async function requireCase(courseId: string, caseId: string) {
	const row = await prisma.recallCaseStudy.findFirst({ where: { id: caseId, courseId } });
	if (!row) throw new AppError('Không tìm thấy case', 404, 'NOT_FOUND');
	return row;
}

// ─── Admin ──────────────────────────────────────────────────────────────────

export async function getAdminCaseStudyBoard(courseId: string): Promise<AdminCaseStudyBoard> {
	const course = await requireCourse(courseId);
	const rows = await prisma.recallCaseStudy.findMany({
		where: { courseId },
		orderBy: [...caseOrder],
	});
	return { courseId, enabled: course.caseStudyEnabled, cases: rows.map(toAdminItem) };
}

export async function setCaseStudyEnabled(courseId: string, enabled: boolean) {
	await requireCourse(courseId);
	await prisma.teachingCourse.update({
		where: { id: courseId },
		data: { caseStudyEnabled: enabled },
	});
	return { enabled };
}

export async function previewCaseStudyImport(
	courseId: string,
	text: string,
): Promise<CaseImportPreview> {
	await requireCourse(courseId);
	const result = parseCaseStudies(text);
	const existing = await prisma.recallCaseStudy.findMany({
		where: { courseId },
		select: { lessonNumber: true, number: true },
	});
	const keys = new Set(existing.map((row) => `${row.lessonNumber}:${row.number}`));
	return {
		errors: result.errors,
		warnings: result.warnings,
		cases: result.cases.map((item) => ({
			lessonNumber: item.lessonNumber,
			lessonTitle: item.lessonTitle,
			number: item.number,
			title: item.title,
			questionCount: item.questions.length,
			hintCount: item.hints.length,
			action: keys.has(`${item.lessonNumber}:${item.number}`) ? 'update' : 'create',
		})),
	};
}

/** Adds new cases and replaces the content of existing ones (same lesson and number); keeps status. */
export async function importCaseStudies(courseId: string, text: string) {
	await requireCourse(courseId);
	const result = parseCaseStudies(text);
	throwIfInvalid(result);
	let created = 0;
	let updated = 0;
	await prisma.$transaction(async (tx) => {
		for (const parsed of result.cases) {
			const key = {
				courseId_lessonNumber_number: {
					courseId,
					lessonNumber: parsed.lessonNumber,
					number: parsed.number,
				},
			};
			const exists = await tx.recallCaseStudy.findUnique({ where: key, select: { id: true } });
			if (exists) {
				await tx.recallCaseStudy.update({ where: { id: exists.id }, data: caseData(parsed) });
				updated += 1;
			} else {
				await tx.recallCaseStudy.create({ data: { courseId, ...caseData(parsed) } });
				created += 1;
			}
		}
	});
	return { created, updated };
}

export async function updateCaseStudySource(courseId: string, caseId: string, source: string) {
	const row = await requireCase(courseId, caseId);
	const result = parseCaseStudies(source, {
		lesson: { number: row.lessonNumber, title: row.lessonTitle },
	});
	throwIfInvalid(result);
	if (result.cases.length !== 1) {
		throw new AppError('Mỗi lần sửa chỉ được có đúng một case', 400, 'CASE_PARSE');
	}
	const parsed = result.cases[0];
	const clash = await prisma.recallCaseStudy.findFirst({
		where: {
			courseId,
			lessonNumber: parsed.lessonNumber,
			number: parsed.number,
			NOT: { id: caseId },
		},
		select: { id: true },
	});
	if (clash) {
		throw new AppError(
			`Bài ${parsed.lessonNumber} đã có Case ${parsed.number}`,
			409,
			'CASE_NUMBER_TAKEN',
		);
	}
	const saved = await prisma.recallCaseStudy.update({
		where: { id: caseId },
		data: caseData(parsed),
	});
	return toAdminItem(saved);
}

export async function updateCaseStudyStatus(
	courseId: string,
	caseId: string,
	status: CaseStudyStatus,
) {
	await requireCase(courseId, caseId);
	const saved = await prisma.recallCaseStudy.update({ where: { id: caseId }, data: { status } });
	return toAdminItem(saved);
}

export async function deleteCaseStudy(courseId: string, caseId: string) {
	await requireCase(courseId, caseId);
	await prisma.recallCaseStudy.delete({ where: { id: caseId } });
	return { id: caseId };
}

// ─── Students ───────────────────────────────────────────────────────────────

const publishedCases = { status: 'PUBLISHED' } as const;

/** The course behind a public course page, when Case Study is switched on. */
async function openCourse(courseId: string) {
	const course = await prisma.teachingCourse.findUnique({
		where: { id: courseId, status: 'ACTIVE', caseStudyEnabled: true, ...recallOpenCourseWhere() },
		select: { id: true, courseName: true },
	});
	return course ? { courseId: course.id, title: course.courseName } : null;
}

/** The course behind a visible class page, when Case Study is switched on. */
async function openClassCourse(classSlug: string) {
	const teachingClass = await prisma.teachingClass.findFirst({
		where: {
			publicSlug: classSlug,
			attendanceVisible: true,
			status: 'ACTIVE',
			course: { status: 'ACTIVE', caseStudyEnabled: true, ...recallOpenCourseWhere() },
		},
		select: { courseId: true, course: { select: { courseName: true } } },
	});
	return teachingClass
		? { courseId: teachingClass.courseId, title: teachingClass.course.courseName }
		: null;
}

/** How many cases a student can open; 0 when switched off. */
export async function countOpenCaseStudies(courseId: string) {
	const course = await openCourse(courseId);
	if (!course) return 0;
	return prisma.recallCaseStudy.count({ where: { courseId, ...publishedCases } });
}

async function indexFor(
	source: { courseId: string; title: string } | null,
): Promise<PublicCaseStudyIndex | null> {
	if (!source) return null;
	const rows = await prisma.recallCaseStudy.findMany({
		where: { courseId: source.courseId, ...publishedCases },
		orderBy: [...caseOrder],
		select: {
			id: true,
			lessonNumber: true,
			lessonTitle: true,
			number: true,
			title: true,
			questions: true,
		},
	});
	if (!rows.length) return null;
	return { title: source.title, cases: rows.map(toListItem) };
}

async function detailFor(
	source: { courseId: string; title: string } | null,
	caseId: string,
): Promise<PublicCaseStudyDetail | null> {
	const index = await indexFor(source);
	if (!source || !index) return null;
	const position = index.cases.findIndex((item) => item.id === caseId);
	if (position < 0) return null;
	const row = await prisma.recallCaseStudy.findUnique({
		where: { id: caseId },
		select: { intro: true, context: true, hints: true, questions: true },
	});
	if (!row) return null;
	return {
		title: source.title,
		caseStudy: {
			...index.cases[position],
			intro: row.intro,
			context: row.context,
			hints: storedCaseHintsSchema.parse(row.hints),
			questions: storedCaseQuestionsSchema.parse(row.questions),
		},
		previousId: index.cases[position - 1]?.id ?? null,
		nextId: index.cases[position + 1]?.id ?? null,
	};
}

export async function getCaseStudyIndexForCourse(courseId: string) {
	return indexFor(await openCourse(courseId));
}

export async function getCaseStudyIndexForClass(classSlug: string) {
	return indexFor(await openClassCourse(classSlug));
}

export async function getCaseStudyForCourse(courseId: string, caseId: string) {
	return detailFor(await openCourse(courseId), caseId);
}

export async function getCaseStudyForClass(classSlug: string, caseId: string) {
	return detailFor(await openClassCourse(classSlug), caseId);
}
