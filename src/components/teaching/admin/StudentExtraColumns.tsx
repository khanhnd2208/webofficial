import { useTeachingAdmin } from '@/components/teaching/TeachingAccess';
import type { BoardGridStudent } from '@/components/teaching/board/gridTypes';

import { formatDob } from './attendanceLabels';

function cellClass(column: string, desktopOnly: boolean) {
	return `mc-grid-freeze-left ${column} ${desktopOnly ? 'mc-grid-desktop-only' : ''}`;
}

/** Home class, major and, for admins only, date of birth: shared by the attendance and CP grids. */
export function StudentExtraHeads({ desktopOnly }: { desktopOnly: boolean }) {
	const isAdmin = useTeachingAdmin();
	return (
		<>
			<th title="Mã lớp hành chính" className={cellClass('mc-grid-home', desktopOnly)}>
				Mã lớp
			</th>
			<th title="Ngành học của sinh viên" className={cellClass('mc-grid-major', desktopOnly)}>
				Tên ngành
			</th>
			{isAdmin ? (
				<th title="Ngày sinh của sinh viên" className={cellClass('mc-grid-dob', desktopOnly)}>
					Ngày sinh
				</th>
			) : null}
		</>
	);
}

export function StudentExtraCells({
	student,
	desktopOnly,
}: {
	student: Pick<BoardGridStudent, 'homeClassCode' | 'majorName' | 'dateOfBirth'>;
	desktopOnly: boolean;
}) {
	const isAdmin = useTeachingAdmin();
	return (
		<>
			<td className={cellClass('mc-grid-home', desktopOnly)}>{student.homeClassCode}</td>
			<td className={cellClass('mc-grid-major', desktopOnly)}>{student.majorName}</td>
			{isAdmin ? (
				<td className={cellClass('mc-grid-dob mc-num', desktopOnly)}>
					{formatDob(student.dateOfBirth ?? null)}
				</td>
			) : null}
		</>
	);
}
