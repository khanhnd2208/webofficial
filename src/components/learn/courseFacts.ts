import { formatMinutes } from '@/features/learn/format';
import { LEARN_LEVEL_LABELS, type LearnLevel } from '@/features/learn/types';

export function courseBlurb(course: { subtitle: string; description: string }) {
	return course.subtitle.trim() || course.description.trim();
}

/** Level · category · lesson count · length, skipping whatever is missing. */
export function courseFacts(course: {
	title?: string;
	level: LearnLevel;
	category: string;
	lessonCount: number;
	totalMinutes: number;
}) {
	const category = course.category.trim();
	// "HRM — Quản trị nhân lực" already says HRM; repeating it in the facts is noise.
	const named = category && course.title?.toLowerCase().includes(category.toLowerCase());
	return [
		LEARN_LEVEL_LABELS[course.level],
		named ? '' : category,
		`${course.lessonCount} bài`,
		course.totalMinutes > 0 ? `khoảng ${formatMinutes(course.totalMinutes)}` : '',
	].filter(Boolean);
}
