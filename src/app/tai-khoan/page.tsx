import { redirect } from 'next/navigation';

import { auth } from '@/lib/auth';
import { getMyProfile } from '@/services/userProfileService';
import BookSheet from '@/components/site/BookSheet';
import { routes } from '@/config/routes';

import ProfileForm from './ProfileForm';

export const dynamic = 'force-dynamic';

export const metadata = {
	title: 'Tài khoản',
	description: 'Hồ sơ tài khoản Duy Khánh.',
};

export default async function ProfilePage() {
	const session = await auth();
	if (!session?.user?.id || !session.user.email) {
		redirect(`${routes.login}?from=${encodeURIComponent(routes.account)}`);
	}

	const profile = await getMyProfile({
		userId: session.user.id,
		email: session.user.email,
		name: session.user.name ?? '',
		image: session.user.image ?? undefined,
	});

	return (
		<BookSheet testId="account-page">
			<div className="flex items-start justify-between gap-6">
				<div className="min-w-0">
					<p className="book-kicker">Tài khoản</p>
					<h1 className="book-title">Hồ sơ học viên</h1>
				</div>
				{session.user.image ? (
					<img
						src={session.user.image}
						alt=""
						width={72}
						height={72}
						className="book-photo"
						referrerPolicy="no-referrer"
					/>
				) : null}
			</div>
			<p className="book-lead">
				Tên và email lấy từ tài khoản Google. Bạn có thể viết thêm vài dòng về mình.
			</p>
			<ProfileForm initialProfile={profile} />
		</BookSheet>
	);
}
