import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { getPolicyBySlug, getPublishedPolicies } from '@/content/policies';
import ContactLink from '@/components/contact/ContactLink';
import BookSheet from '@/components/site/BookSheet';
import { routes } from '@/config/routes';
import { absoluteUrl } from '@/config/site';

type PageProps = { params: Promise<{ slug: string }> };

function formatPolicyDate(value: string): string {
	return new Date(`${value}T00:00:00+07:00`).toLocaleDateString('vi-VN', {
		day: 'numeric',
		month: 'long',
		year: 'numeric',
	});
}

export function generateStaticParams() {
	return getPublishedPolicies().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { slug } = await params;
	const policy = getPolicyBySlug(slug);
	if (!policy) return { title: 'Không tìm thấy' };
	return {
		title: policy.title,
		description: policy.summary,
		alternates: { canonical: absoluteUrl(`/chinh-sach/${policy.slug}`) },
	};
}

export default async function PolicyPage({ params }: PageProps) {
	const { slug } = await params;
	const policy = getPolicyBySlug(slug);
	if (!policy) notFound();

	return (
		<BookSheet testId="policy-page">
			<p className="book-kicker">Chính sách</p>
			<h1 className="book-title">{policy.title}</h1>
			<p className="book-lead">{policy.summary}</p>
			<p className="book-hint">Cập nhật ngày {formatPolicyDate(policy.updatedAt)}</p>
			<div className="mt-10 max-w-[42rem] space-y-9">
				{policy.sections.map((section, index) => (
					<section key={section.heading}>
						<h2 className="book-heading">
							<span className="book-number">{index + 1}</span> {section.heading}
						</h2>
						<ul className="book-list">
							{section.body.map((line) => (
								<li key={line}>{line}</li>
							))}
						</ul>
					</section>
				))}
				<p className="text-body">
					Bạn cần xem hoặc xóa dữ liệu cá nhân?{' '}
					<ContactLink
						href={routes.contact}
						contactContext={{ sourcePage: `/chinh-sach/${policy.slug}` }}
						className="book-link"
					>
						Gửi lời nhắn
					</ContactLink>
				</p>
			</div>
		</BookSheet>
	);
}
