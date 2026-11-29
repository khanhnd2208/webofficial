/**
 * Site identity & public URL — single source for metadata, brand, and share links.
 * Brand copy that needs owner approval lives in siteProfile (optional fields stay empty).
 */

/** Master brand shown in chrome, metadata, and primary marketing. */
export const SITE_NAME = 'Duy Khánh';

/** Public positioning line — the central idea of the personal education space. */
export const SITE_POSITIONING = 'Tôi dạy, học và viết từ Hà Nội.';

/** Editorial brand for the journal. Not the site-wide wordmark. */
export const EDITORIAL_NAME = 'HANOICAM';

/** Personal mark / signature — not a product brand. */
export const PERSONAL_MARK = 'NDK';

export const SITE_EYEBROW = 'Management Education · Learning Design · Applied AI';

/** Canonical production origin. Override with NEXT_PUBLIC_SITE_URL when needed. */
export const SITE_ORIGIN =
	process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '') ||
	(process.env.NODE_ENV === 'production' ? 'https://toiladuykhanh.com' : 'http://localhost:3000');

export const SITE_DESCRIPTION =
	'Tôi là Nguyễn Duy Khánh, giảng viên và người thiết kế trải nghiệm học tập tại Hà Nội. Tôi dạy quản trị, ứng dụng AI trong công việc và chia sẻ những điều học được trên hành trình ấy.';

export const SITE_CREATOR = SITE_NAME;

export function absoluteUrl(path = '/'): string {
	const normalized = path.startsWith('/') ? path : `/${path}`;
	return `${SITE_ORIGIN}${normalized}`;
}

/**
 * Public brand profile. Empty optional fields must not render in UI.
 * Do not invent contact or identity — only ship owner-approved values.
 */
export type SiteProfile = {
	/** Personal mark shown beside the site brand */
	personalMark: string;
	publicName: string;
	role?: string;
	specialties?: string[];
	shortBio?: string;
	longBio?: string;
	teachingThemes?: string[];
	audiences?: string[];
	learnerOutcomes?: string[];
	contactEmail?: string;
	socialLinks?: { label: string; href: string }[];
	portraitSrc?: string;
};

export const siteProfile: SiteProfile = {
	personalMark: PERSONAL_MARK,
	publicName: SITE_NAME,
	role: SITE_EYEBROW,
	shortBio: 'Management Education · Learning Design · Applied AI',
	portraitSrc: '/brand/portrait-journey.png',
	// contactEmail / socialLinks: leave empty until owner provides
};

/**
 * Shared brand illustration — used on Giới thiệu and as a temporary
 * placeholder on other public pages until real project photos arrive.
 */
export const BRAND_PLACEHOLDER_IMAGE = '/brand/portrait-journey.png';
export const BRAND_PLACEHOLDER_ALT =
	'Minh họa chân dung Nguyễn Duy Khánh đứng trên vách đá nhìn ra hành trình phía trước';

/** Brand hierarchy constants for docs and UI copy. */
export const brandHierarchy = {
	master: SITE_NAME,
	positioning: SITE_POSITIONING,
	editorial: EDITORIAL_NAME,
	personalMark: PERSONAL_MARK,
	tracks: ['Management Education', 'Learning Design', 'Applied AI'] as const,
} as const;
