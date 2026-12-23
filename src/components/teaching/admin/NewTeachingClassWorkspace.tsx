'use client';

import { useState } from 'react';
import { TeachingSectionHeading, TeachingEmpty } from '../ui/TeachingElements';
import { useRouter } from 'next/navigation';

import {
	StudioButton,
	StudioField,
	StudioInput,
	StudioSelect,
} from '@/components/workspace/controls';
import { teachingApi, AdminApiError } from '@/components/teaching/admin/api';
import { TeachingAppHeader } from '@/components/teaching/admin/TeachingAppHeader';
import { routes } from '@/config/routes';
import type { ClassLecturerOption } from '@/components/teaching/admin/SettingsForm';
import type { TeachingClassRecord, TeachingCourseListItem } from '@/features/teaching/types';

export function NewTeachingClassWorkspace({
	courses = [],
	initialCourseId = '',
	termSuggestions = [],
	lecturers = [],
}: {
	courses?: TeachingCourseListItem[];
	initialCourseId?: string;
	termSuggestions?: string[];
	/** Accounts with the lecturer role. */
	lecturers?: ClassLecturerOption[];
}) {
	const router = useRouter();
	const activeCourses = courses.filter((course) => course.status === 'ACTIVE');
	const lockedCourse =
		activeCourses.find((course) => course.id === initialCourseId) ??
		courses.find((course) => course.id === initialCourseId && course.status === 'ACTIVE');
	const courseLocked = Boolean(lockedCourse);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
	const [form, setForm] = useState({
		courseId: lockedCourse?.id ?? '',
		groupNo: '',
		term: '',
		teacherUserId: '',
	});

	async function createClass() {
		setError('');
		setFieldErrors({});
		if (!form.courseId || !form.groupNo.trim() || !form.term.trim()) {
			setError('Hãy chọn môn, nhập mã lớp và học kỳ.');
			return;
		}
		setBusy(true);
		try {
			const created = await teachingApi<TeachingClassRecord>('/api/admin/teaching/classes', {
				method: 'POST',
				body: JSON.stringify({
					courseId: form.courseId,
					groupNo: form.groupNo,
					term: form.term,
					...(form.teacherUserId
						? {
								teacherUserId: form.teacherUserId,
								lecturerName: lecturers.find((item) => item.id === form.teacherUserId)?.name,
							}
						: {}),
				}),
			});
			router.push(routes.mySpaceTeachingClassTab(created.id, 'students'));
		} catch (reason) {
			const typed = reason as AdminApiError;
			setFieldErrors(typed.fields ?? {});
			setError(typed.message || 'Không tạo được lớp');
		} finally {
			setBusy(false);
		}
	}

	return (
		<div className="mc-studio-container max-w-xl px-0 py-8">
			<TeachingAppHeader
				backHref={
					lockedCourse ? routes.mySpaceTeachingCourse(lockedCourse.id) : routes.mySpaceTeaching
				}
				backLabel={lockedCourse ? lockedCourse.courseCode : 'Các môn'}
				eyebrow="Teaching"
				title="Tạo lớp"
				description="Chỉ cần môn, mã lớp và học kỳ. Sinh viên thêm sau ở tab Sinh viên."
				actions={
					<StudioButton variant="quiet" onClick={() => router.back()}>
						Huỷ
					</StudioButton>
				}
			/>

			{activeCourses.length === 0 ? (
				<TeachingEmpty
					icon="course"
					title="Chưa có môn đang hoạt động"
					description="Hãy thêm môn trước khi tạo lớp."
					className="mt-6"
				/>
			) : (
				<section className="mc-surface mt-6 grid gap-4 p-5" aria-label="Thông tin lớp mới">
					<TeachingSectionHeading
						icon="class"
						title="Thông tin lớp"
						description="Chọn môn học, mã lớp và học kỳ để bắt đầu."
					/>
					<StudioField label="Môn học" error={fieldErrors.courseId}>
						<StudioSelect
							required
							disabled={courseLocked}
							value={form.courseId}
							onChange={(event) =>
								setForm((current) => ({ ...current, courseId: event.target.value }))
							}
						>
							<option value="">Chọn môn</option>
							{activeCourses.map((course) => (
								<option key={course.id} value={course.id}>
									{course.courseCode} · {course.courseName}
								</option>
							))}
						</StudioSelect>
					</StudioField>
					<StudioField
						label="Mã lớp"
						error={fieldErrors.groupNo}
						hint="Sẽ được viết hoa và bỏ khoảng trắng thừa."
					>
						<StudioInput
							required
							value={form.groupNo}
							onChange={(event) =>
								setForm((current) => ({ ...current, groupNo: event.target.value }))
							}
							placeholder="39-01"
						/>
					</StudioField>
					<StudioField
						label="Học kỳ"
						error={fieldErrors.term}
						hint="Gợi ý từ các kỳ đã có, vẫn nhập tự do được."
					>
						<StudioInput
							required
							list="new-class-term-suggestions"
							value={form.term}
							onChange={(event) => setForm((current) => ({ ...current, term: event.target.value }))}
							placeholder="HỌC KỲ 1 - NĂM HỌC 2026 - 2027"
						/>
					</StudioField>
					{termSuggestions.length > 0 ? (
						<div className="flex flex-wrap items-center gap-1.5" aria-label="Chọn nhanh học kỳ">
							{termSuggestions.slice(0, 5).map((term) => (
								<button
									key={term}
									type="button"
									className="teaching-filter-pill"
									data-active={form.term === term}
									onClick={() => setForm((current) => ({ ...current, term }))}
								>
									{term}
								</button>
							))}
						</div>
					) : null}
					<datalist id="new-class-term-suggestions">
						{termSuggestions.map((term) => (
							<option key={term} value={term} />
						))}
					</datalist>
					<StudioField
						label="Giáo viên phụ trách"
						error={fieldErrors.teacherUserId}
						hint={
							lecturers.length
								? 'Người này điểm danh, chấm điểm và chạy game của lớp. Đổi lại được ở phần Thiết lập.'
								: 'Chưa có giáo viên nào. Cấp quyền Giáo viên ở trang Người dùng, rồi giao lớp ở phần Thiết lập.'
						}
					>
						<StudioSelect
							value={form.teacherUserId}
							disabled={lecturers.length === 0}
							onChange={(event) =>
								setForm((current) => ({ ...current, teacherUserId: event.target.value }))
							}
						>
							<option value="">Chỉ admin</option>
							{lecturers.map((item) => (
								<option key={item.id} value={item.id}>
									{item.name} · {item.email}
								</option>
							))}
						</StudioSelect>
					</StudioField>
					<div className="flex justify-end">
						<StudioButton disabled={busy} onClick={() => void createClass()}>
							{busy ? 'Đang tạo…' : 'Tạo lớp trống'}
						</StudioButton>
					</div>
				</section>
			)}
			{error ? <p className="mt-4 text-sm font-semibold text-error">{error}</p> : null}
		</div>
	);
}
