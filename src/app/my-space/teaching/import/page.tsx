import { ImportWorkspace } from '@/components/teaching/admin/ImportWorkspace';
import { TeachingAppHeader } from '@/components/teaching/admin/TeachingAppHeader';
import { routes } from '@/config/routes';
import { getTeachingAdmin } from '@/app/my-space/teaching/viewer';

export const dynamic = 'force-dynamic';

export default async function MySpaceTeachingImportPage() {
	if (!(await getTeachingAdmin())) return null;
	return (
		<div className="mx-auto max-w-6xl py-3 sm:py-5">
			<TeachingAppHeader
				backHref={routes.mySpaceTeaching}
				backLabel="Các lớp"
				eyebrow="Teaching"
				title="Nhập danh sách"
				description="Tải CSV mẫu, dán bảng, hoặc import Excel danh sách sinh viên."
			/>
			<div className="mt-4 sm:mt-5">
				<ImportWorkspace />
			</div>
		</div>
	);
}
