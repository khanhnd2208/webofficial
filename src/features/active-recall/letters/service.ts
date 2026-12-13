import { AppError } from '@/lib/appError';
import { prisma } from '@/lib/prisma';

import { recallLettersCourseWhere } from '../closure';
import { recallHasContent, sanitizeRecallHtml } from '../richText';
import { youtubeVideoId } from './music';
import { emptyRecallLetterOpenStats, getRecallLetterOpenStats } from './opens';
import type { RecallLetterInput } from './schemas';
import type {
	AdminRecallLetter,
	AdminRecallLetterBoard,
	PublicRecallLetter,
	RecallLetterOpenStats,
	RecallLetterStatus,
} from './types';

const adminSelect = {
	id: true,
	title: true,
	bodyHtml: true,
	signature: true,
	postscript: true,
	musicUrl: true,
	status: true,
	publishedAt: true,
	updatedAt: true,
	classes: { select: { classId: true } },
} as const;

type AdminRow = {
	id: string;
	title: string;
	bodyHtml: string;
	signature: string;
	postscript: string;
	musicUrl: string;
	status: RecallLetterStatus;
	publishedAt: Date | null;
	updatedAt: Date;
	classes: { classId: string }[];
};

function toAdmin(
	row: AdminRow,
	opens: RecallLetterOpenStats = emptyRecallLetterOpenStats(),
): AdminRecallLetter {
	return {
		id: row.id,
		title: row.title,
		bodyHtml: row.bodyHtml,
		signature: row.signature,
		postscript: row.postscript,
		musicUrl: row.musicUrl,
		status: row.status,
		classIds: row.classes.map((link) => link.classId),
		publishedAt: row.publishedAt?.toISOString() ?? null,
		updatedAt: row.updatedAt.toISOString(),
		opens,
	};
}

/** After an edit the Studio list keeps showing how many have opened it. */
async function toAdminWithOpens(row: AdminRow) {
	const stats = await getRecallLetterOpenStats({ letterId: row.id });
	return toAdmin(row, stats.get(row.id));
}

async function requireCourse(courseId: string) {
	const course = await prisma.teachingCourse.findUnique({
		where: { id: courseId },
		select: { id: true },
	});
	if (!course) throw new AppError('Không tìm thấy môn học', 404);
}

async function requireLetter(courseId: string, letterId: string) {
	const letter = await prisma.recallLetter.findFirst({
		where: { id: letterId, courseId },
		select: { id: true, status: true, publishedAt: true, updatedAt: true },
	});
	if (!letter) throw new AppError('Không tìm thấy thư', 404);
	return letter;
}

/** Keeps only classes of this course; an empty list means the whole course. */
async function validClassIds(courseId: string, classIds: string[]) {
	const unique = [...new Set(classIds)];
	if (!unique.length) return [];
	const rows = await prisma.teachingClass.findMany({
		where: { id: { in: unique }, courseId },
		select: { id: true },
	});
	if (rows.length !== unique.length) throw new AppError('Có lớp không thuộc môn này', 400);
	return unique;
}

function cleanBody(bodyHtml: string) {
	const html = sanitizeRecallHtml(bodyHtml);
	if (!recallHasContent(html)) throw new AppError('Hãy viết nội dung thư', 400);
	return html;
}

// ─── Admin ──────────────────────────────────────────────────────────────────

export async function getAdminRecallLetterBoard(courseId: string): Promise<AdminRecallLetterBoard> {
	await requireCourse(courseId);
	const [letters, classes, opens] = await Promise.all([
		prisma.recallLetter.findMany({
			where: { courseId },
			orderBy: [{ updatedAt: 'desc' }],
			select: adminSelect,
		}),
		prisma.teachingClass.findMany({
			where: { courseId },
			orderBy: [{ status: 'asc' }, { term: 'desc' }, { classCode: 'asc' }],
			select: { id: true, classCode: true, groupNo: true, term: true, status: true },
		}),
		getRecallLetterOpenStats({ courseId }),
	]);
	return {
		letters: letters.map((row) => toAdmin(row, opens.get(row.id))),
		classes: classes.map((item) => ({
			id: item.id,
			label: `Lớp ${item.classCode || item.groupNo}${item.status === 'ARCHIVED' ? ' (lưu trữ)' : ''}`,
			term: item.term,
		})),
	};
}

export async function createRecallLetter(courseId: string, input: RecallLetterInput) {
	await requireCourse(courseId);
	const bodyHtml = cleanBody(input.bodyHtml);
	const classIds = await validClassIds(courseId, input.classIds);
	const saved = await prisma.recallLetter.create({
		data: {
			courseId,
			title: input.title,
			bodyHtml,
			signature: input.signature,
			postscript: input.postscript,
			musicUrl: input.musicUrl,
			status: input.status,
			publishedAt: input.status === 'PUBLISHED' ? new Date() : null,
			classes: { create: classIds.map((classId) => ({ classId })) },
		},
		select: adminSelect,
	});
	return toAdmin(saved);
}

export async function updateRecallLetter(
	courseId: string,
	letterId: string,
	input: RecallLetterInput & { expectedUpdatedAt?: string },
) {
	const current = await requireLetter(courseId, letterId);
	if (
		input.expectedUpdatedAt &&
		new Date(input.expectedUpdatedAt).getTime() !== current.updatedAt.getTime()
	) {
		throw new AppError('Thư vừa được sửa ở nơi khác. Hãy tải lại trang.', 409);
	}
	const bodyHtml = cleanBody(input.bodyHtml);
	const classIds = await validClassIds(courseId, input.classIds);
	const saved = await prisma.$transaction(async (tx) => {
		await tx.recallLetterClass.deleteMany({ where: { letterId } });
		return tx.recallLetter.update({
			where: { id: letterId },
			data: {
				title: input.title,
				bodyHtml,
				signature: input.signature,
				postscript: input.postscript,
				musicUrl: input.musicUrl,
				status: input.status,
				publishedAt: publishedAtFor(current, input.status),
				classes: { create: classIds.map((classId) => ({ classId })) },
			},
			select: adminSelect,
		});
	});
	return toAdminWithOpens(saved);
}

/** A letter sent for the first time (or again after a draft) gets today's date. */
function publishedAtFor(
	current: { status: RecallLetterStatus; publishedAt: Date | null },
	next: RecallLetterStatus,
) {
	if (next !== 'PUBLISHED') return current.publishedAt;
	if (current.status === 'PUBLISHED' && current.publishedAt) return current.publishedAt;
	return new Date();
}

export async function setRecallLetterStatus(
	courseId: string,
	letterId: string,
	status: RecallLetterStatus,
) {
	const current = await requireLetter(courseId, letterId);
	const saved = await prisma.recallLetter.update({
		where: { id: letterId },
		data: { status, publishedAt: publishedAtFor(current, status) },
		select: adminSelect,
	});
	return toAdminWithOpens(saved);
}

export async function deleteRecallLetter(courseId: string, letterId: string) {
	await requireLetter(courseId, letterId);
	await prisma.recallLetter.delete({ where: { id: letterId } });
	return { id: letterId };
}

// ─── Learners ───────────────────────────────────────────────────────────────

const publicSelect = {
	id: true,
	title: true,
	bodyHtml: true,
	signature: true,
	postscript: true,
	musicUrl: true,
	publishedAt: true,
	updatedAt: true,
	_count: { select: { classes: true } },
} as const;

type PublicRow = {
	id: string;
	title: string;
	bodyHtml: string;
	signature: string;
	postscript: string;
	musicUrl: string;
	publishedAt: Date | null;
	updatedAt: Date;
	_count: { classes: number };
};

function toPublic(row: PublicRow): PublicRecallLetter {
	return {
		id: row.id,
		title: row.title,
		bodyHtml: sanitizeRecallHtml(row.bodyHtml),
		signature: row.signature,
		postscript: row.postscript,
		musicVideoId: youtubeVideoId(row.musicUrl),
		publishedAt: (row.publishedAt ?? row.updatedAt).toISOString(),
		forClass: row._count.classes > 0,
	};
}

const newestFirst = [{ publishedAt: 'desc' }, { id: 'desc' }] as const;

/** Letters to the whole course, for the public course recall page. */
export async function listRecallLettersForCourse(courseId: string) {
	const rows = await prisma.recallLetter.findMany({
		where: {
			courseId,
			status: 'PUBLISHED',
			course: { status: 'ACTIVE', ...recallLettersCourseWhere() },
			classes: { none: {} },
		},
		orderBy: [...newestFirst],
		select: publicSelect,
	});
	return rows.map(toPublic);
}

/** Letters to the whole course plus those addressed to this class. */
export async function listRecallLettersForClass(courseId: string, classId: string) {
	const rows = await prisma.recallLetter.findMany({
		where: {
			courseId,
			status: 'PUBLISHED',
			course: recallLettersCourseWhere(),
			OR: [{ classes: { none: {} } }, { classes: { some: { classId } } }],
		},
		orderBy: [...newestFirst],
		select: publicSelect,
	});
	return rows.map(toPublic);
}
