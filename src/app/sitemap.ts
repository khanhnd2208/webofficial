import type { MetadataRoute } from 'next';

import { routes } from '@/config/routes';
import { absoluteUrl } from '@/config/site';

export default function sitemap(): MetadataRoute.Sitemap {
	const now = new Date();
	return [
		{ url: absoluteUrl(routes.home), lastModified: now, changeFrequency: 'weekly', priority: 1 },
		{
			url: absoluteUrl(routes.learnCourses),
			lastModified: now,
			changeFrequency: 'weekly',
			priority: 0.9,
		},
		{
			url: absoluteUrl(routes.contact),
			lastModified: now,
			changeFrequency: 'monthly',
			priority: 0.8,
		},
	];
}
