import { AdminComingSoon } from '../AdminComingSoon';
import { requireAdmin } from '../requireAdmin';

export const metadata = {
	title: 'Cài đặt | Admin',
};

export default async function AdminSettingsPage() {
	const denied = await requireAdmin();
	if (denied) return denied;

	return (
		<AdminComingSoon
			title="Cài đặt"
			description="Cấu hình hệ thống sẽ được bổ sung sau khi hoàn tất các domain chính."
		/>
	);
}
