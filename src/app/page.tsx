import type { Metadata } from 'next';

import { StructuredData } from '@/components/marketing';
import NotebookPage from '@/components/marketing/NotebookPage';
import { SITE_NAME, SITE_ORIGIN, absoluteUrl } from '@/config/site';
import { corePositioning, introPage } from '@/content/publicMarketing';

/** The Học tập spread lists the open courses; a new one shows within five minutes. */
export const revalidate = 300;

export const metadata: Metadata = {
	title: { absolute: `${SITE_NAME} — ${introPage.headline}` },
	description:
		'Trang cá nhân của Nguyễn Duy Khánh, giảng viên tại Hà Nội, chia sẻ các dự án giáo dục, trải nghiệm học tập, quản trị và ứng dụng AI.',
	alternates: { canonical: absoluteUrl('/') },
	openGraph: {
		title: `${SITE_NAME} — ${introPage.headline}`,
		description:
			'Trang cá nhân của Nguyễn Duy Khánh, giảng viên tại Hà Nội, chia sẻ các dự án giáo dục, trải nghiệm học tập, quản trị và ứng dụng AI.',
		url: absoluteUrl('/'),
		siteName: SITE_NAME,
		locale: 'vi_VN',
		type: 'website',
		images: [
			{
				url: absoluteUrl('/opengraph-image'),
				width: 1200,
				height: 630,
				alt: 'Duy Khánh — Tôi vẫn đang học cách trở thành một người thầy tốt hơn.',
			},
		],
	},
	twitter: { card: 'summary_large_image', images: [absoluteUrl('/opengraph-image')] },
};

export default function HomePage() {
	return (
		<>
			<StructuredData
				data={[
					{
						'@context': 'https://schema.org',
						'@type': 'Person',
						name: SITE_NAME,
						url: SITE_ORIGIN,
						jobTitle: 'Lecturer and Learning Experience Designer',
						description: corePositioning.full,
					},
					{
						'@context': 'https://schema.org',
						'@type': 'WebSite',
						name: SITE_NAME,
						url: SITE_ORIGIN,
						description: corePositioning.full,
						inLanguage: 'vi-VN',
					},
				]}
			/>
			<NotebookPage />
		</>
	);
}
