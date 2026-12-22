import { AdminComingSoon } from '../AdminComingSoon';
import { requireAdmin } from '../requireAdmin';

export const metadata = {
	title: 'Thư viện tệp | Admin',
};

export default async function AdminMediaPage() {
	const denied = await requireAdmin();
	if (denied) return denied;

	return (
		<AdminComingSoon
			title="Thư viện tệp"
			description="Thư viện media Cloudflare R2 sẽ được bổ sung ở giai đoạn Media migration."
		/>
	);
}
