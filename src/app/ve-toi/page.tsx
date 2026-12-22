import type { Metadata } from 'next';

import { StructuredData } from '@/components/marketing';
import NotebookPage from '@/components/marketing/NotebookPage';
import { routes } from '@/config/routes';
import { SITE_NAME, SITE_ORIGIN, absoluteUrl } from '@/config/site';
import { aboutHero } from '@/content/about';
import { contactChannels, corePositioning } from '@/content/publicMarketing';

export const revalidate = 300;

export const metadata: Metadata = {
	title: 'Về tôi',
	description:
		'Nguyễn Duy Khánh, giảng viên Quản trị tại Trường Đại học Hà Nội. Những việc có thể làm cùng nhau, kênh liên hệ trực tiếp và cách gửi lời nhắn.',
	alternates: { canonical: absoluteUrl(routes.contact) },
	openGraph: {
		title: `Về tôi — ${aboutHero.fullName}`,
		description:
			'Giảng viên Quản trị tại Trường Đại học Hà Nội. Đào tạo quản trị, ứng dụng AI vào công việc, thiết kế học tập và cách liên hệ trực tiếp.',
		url: absoluteUrl(routes.contact),
		siteName: SITE_NAME,
		locale: 'vi_VN',
		type: 'profile',
		images: [
			{
				url: absoluteUrl('/opengraph-image'),
				width: 1200,
				height: 630,
				alt: `${aboutHero.fullName} — ${aboutHero.manifesto}`,
			},
		],
	},
	twitter: {
		card: 'summary_large_image',
		images: [absoluteUrl('/opengraph-image')],
	},
};

/** The notebook, open at Về tôi. */
export default function AboutPage() {
	return (
		<>
			<StructuredData
				data={[
					{
						'@context': 'https://schema.org',
						'@type': 'ContactPage',
						name: `Về tôi — ${aboutHero.fullName}`,
						url: absoluteUrl(routes.contact),
						description: corePositioning.full,
						inLanguage: 'vi-VN',
					},
					{
						'@context': 'https://schema.org',
						'@type': 'Person',
						name: aboutHero.fullName,
						url: SITE_ORIGIN,
						jobTitle: aboutHero.role,
						worksFor: {
							'@type': 'CollegeOrUniversity',
							name: aboutHero.organisation,
						},
						sameAs: contactChannels
							.filter((channel) => channel.href.startsWith('http'))
							.map((channel) => channel.href),
					},
				]}
			/>
			<NotebookPage />
		</>
	);
}
