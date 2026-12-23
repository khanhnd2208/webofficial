'use client';

import { usePathname } from 'next/navigation';

import { isSiteHeaderPath, type SiteCrumb } from '@/config/navigation';

import SiteHeader from './SiteHeader';

/**
 * The site header on a page that ends a visit (404, error, goodbye), at an address where the root
 * layout leaves it out, so the visitor always has Về tôi, Học tập and the cover one tap away.
 */
export default function PageSiteHeader({ trail = [] }: { trail?: SiteCrumb[] }) {
	const pathname = usePathname();
	return isSiteHeaderPath(pathname) ? null : <SiteHeader trail={trail} />;
}
