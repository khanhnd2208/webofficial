/**
 * Route map — single source of truth for URL paths.
 *
 * Use these constants for links, redirects, and auth page config.
 * Do not hardcode path strings in UI or navigation.
 */

export const routes = {
	// ─── Public marketing ─────────────────────────────────────────────────────
	/** Cover and entry: "Trở thành" with the two doors, Về tôi and Học tập. */
	home: '/',
	/** Parent of the Teaching and course workspaces; the bare path redirects to the cover. */
	mySpace: '/my-space',
	publicCourseRecallRoot: '/active-recall',
	publicCourseRecall: (courseId: string) =>
		`/active-recall/${encodeURIComponent(courseId)}` as const,
	publicCourseRecallDeck: (courseId: string, deckSlug: string) =>
		`/active-recall/${encodeURIComponent(courseId)}/${encodeURIComponent(deckSlug)}` as const,
	/** "Test yourself": a boss quizzes the learner on the decks they pick. */
	publicCourseRecallTest: (courseId: string, deckSlug?: string) =>
		`/active-recall/${encodeURIComponent(courseId)}/test-yourself${deckSlug ? `?deck=${encodeURIComponent(deckSlug)}` : ''}` as const,
	/** Case Study practice under a course's Active Recall, when switched on. */
	publicCourseCaseStudy: (courseId: string, caseId?: string) =>
		`/active-recall/${encodeURIComponent(courseId)}/case-study${caseId ? `/${encodeURIComponent(caseId)}` : ''}` as const,
	/** Legacy public index. Share course-scoped links from Teaching. */
	activeRecall: '/my-space/active-recall',
	/** Legacy standalone deck address. */
	activeRecallDeck: (slug: string) => `/my-space/active-recall/${slug}` as const,
	activeRecallDeckTest: (slug: string) =>
		`/my-space/active-recall/${encodeURIComponent(slug)}?mode=test` as const,
	/**
	 * Self-paced courses. `/khoa-hoc` is the one course address: the Học tập spread of the notebook,
	 * with the learner's progress when signed in. `/khoa-hoc/*` readers are served by the `/my-space/courses/*`
	 * pages (see LEARN_COURSE_ALIASES), so shared links keep working.
	 */
	learnCourses: '/khoa-hoc',
	/** A learner's own courses: the same spread as learnCourses, with progress. */
	myCourses: '/khoa-hoc',
	/** Signed in: every course with covers, search and filters, for more than the spread can list. */
	allCourses: '/khoa-hoc?xem=tat-ca',
	/** Học tập, tab Lớp học: class pages opened on this device (and, for admins, active classes). */
	classes: '/lop',
	learnCourse: (slug: string, sectionId?: string | null) =>
		`/khoa-hoc/${slug}${sectionId ? `?s=${encodeURIComponent(sectionId)}` : ''}` as const,
	learnStudio: (slug: string, sectionId?: string | null) =>
		`/khoa-hoc/${slug}/studio${sectionId ? `?s=${encodeURIComponent(sectionId)}` : ''}` as const,
	mySpaceTeaching: '/my-space/teaching',
	mySpaceTeachingRecallAnalytics: '/my-space/teaching/recall-analytics',
	mySpaceTeachingNew: '/my-space/teaching/new',
	mySpaceTeachingCourseNewClass: (courseId: string) =>
		`/my-space/teaching/new?courseId=${encodeURIComponent(courseId)}` as const,
	mySpaceTeachingImport: '/my-space/teaching/import',
	mySpaceTeachingCourse: (id: string) => `/my-space/teaching/courses/${id}` as const,
	mySpaceTeachingCourseTab: (id: string, tab: string) =>
		`/my-space/teaching/courses/${id}?tab=${tab}` as const,
	mySpaceTeachingRecallNew: (courseId: string) =>
		`/my-space/teaching/courses/${courseId}/recall/new` as const,
	mySpaceTeachingRecallEdit: (courseId: string, deckId: string) =>
		`/my-space/teaching/courses/${courseId}/recall/${deckId}` as const,
	mySpaceTeachingCaseStudy: (courseId: string) =>
		`/my-space/teaching/courses/${courseId}/case-study` as const,
	/** Letters learners open from the envelope on Active Recall. */
	mySpaceTeachingLetters: (courseId: string) =>
		`/my-space/teaching/courses/${courseId}/letters` as const,
	mySpaceTeachingClass: (id: string) => `/my-space/teaching/${id}` as const,
	/** Kiểm tra bài cũ for a whole course; a class id ticks that class first. */
	mySpaceTeachingArena: (courseId: string, classId?: string) =>
		classId
			? (`/my-space/teaching/courses/${courseId}/arena?class=${encodeURIComponent(classId)}` as const)
			: (`/my-space/teaching/courses/${courseId}/arena` as const),
	mySpaceTeachingClassTab: (id: string, tab: string, week?: number, tutorial?: string) => {
		const params = new URLSearchParams({ tab });
		if (week) params.set('week', String(week));
		if (tutorial) params.set('tutorial', tutorial);
		return `/my-space/teaching/${id}?${params.toString()}` as const;
	},
	contact: '/ve-toi',
	/** Pick a free time to meet Khánh. Anyone may look; asking for one needs a sign-in. */
	booking: '/dat-lich',
	/** The guest's own request or appointment, to move or cancel. */
	myBooking: '/dat-lich/cua-toi',
	/** UNRELEASED workshop: pre-workshop quiz and registration. */
	unreleased: '/unreleased',
	/** UNRELEASED workshop: anonymous post-workshop feedback and gift. */
	unreleasedGift: '/unreleasedgift',
	unreleasedGiftThanks: '/unreleasedgift/thank-you',
	/** FMT 2026 booth: PIN-gated prize draw on the event laptop. */
	fmt2026: '/fmt2026',

	// ─── Policies (utility, not primary nav) ──────────────────────────────────
	policyPrivacy: '/chinh-sach/bao-mat',
	policyTerms: '/chinh-sach/dieu-khoan',
	policyCancellation: '/chinh-sach/huy-doi-lich',
	policyAi: '/chinh-sach/ai',

	// ─── Auth & account ───────────────────────────────────────────────────────
	login: '/dang-nhap',
	account: '/tai-khoan',

	// ─── Learning (learner surfaces; not marketing chrome) ────────────────────
	teachingPublicClass: (slug: string) => `/lop/${slug}` as const,
	teachingPublicClassTab: (
		slug: string,
		tab: 'attendance' | 'cp' | 'groups' | 'learning' | 'notes' | 'recall',
		tutorial?: string,
	) => {
		const params = new URLSearchParams({ tab });
		if (tutorial) params.set('tutorial', tutorial);
		return `/lop/${slug}?${params.toString()}` as const;
	},
	teachingPublicRecallDeck: (classSlug: string, deckSlug: string) =>
		`/lop/${classSlug}/active-recall/${deckSlug}` as const,
	teachingPublicRecallTest: (classSlug: string, deckSlug?: string) =>
		`/lop/${classSlug}/test-yourself${deckSlug ? `?deck=${encodeURIComponent(deckSlug)}` : ''}` as const,
	teachingPublicCaseStudy: (classSlug: string, caseId?: string) =>
		`/lop/${classSlug}/case-study${caseId ? `/${encodeURIComponent(caseId)}` : ''}` as const,

	// ─── Admin ────────────────────────────────────────────────────────────────
	admin: {
		home: '/admin',
		archive: '/admin/archive',
		inquiries: '/admin/inquiries',
		booking: '/admin/lich-hen',
		activeRecall: '/admin/tools/active-recall',
		activeRecallNew: '/admin/tools/active-recall/new',
		activeRecallEdit: (id: string) => `/admin/tools/active-recall/${id}` as const,
		/** Every self-paced course. `/admin/courses` stays a permanent redirect, so browsers may cache it. */
		learnCourses: '/admin/learn-courses',
		learnAnalytics: '/admin/learn-analytics',
		recallAnalytics: '/admin/recall-analytics',
		unreleasedQuiz: '/admin/unreleased-quiz',
		unreleasedQuizExport: '/api/admin/unreleased-quiz/export',
		unreleasedGift: '/admin/unreleased-gift',
		unreleasedGiftExport: '/api/admin/unreleased-gift/export',
		fmt2026: '/admin/fmt2026',
		users: '/admin/users',
	},
} as const;

/**
 * Course reader aliases keep existing student links working. `/khoa-hoc/<slug>` is rewritten to the
 * `/my-space/courses/...` route files, and the old `/my-space/courses/...` links keep working
 * untouched, so links already handed to students never break.
 */
export const LEARN_COURSE_ALIASES: ReadonlyArray<{ source: string; destination: string }> = [
	{ source: '/khoa-hoc/:path*', destination: '/my-space/courses/:path*' },
];

/**
 * Permanent redirect map for retired marketing URLs.
 * Legacy hubs point directly to their replacement sections; hubs with no replacement land on
 * the cover, whose two doors lead on, so an old link never strands a visitor.
 * Lab/course detail URLs stay reachable (noindex) via /archive; only hubs redirect.
 */
export const PUBLIC_REDIRECTS: ReadonlyArray<{
	source: string;
	destination: string;
	permanent: boolean;
}> = [
	// The introduction, stories, projects, services and former /lien-he URLs all land on Về tôi (/ve-toi).
	{ source: '/lien-he', destination: routes.contact, permanent: true },
	{ source: '/gioi-thieu', destination: routes.contact, permanent: true },
	{ source: '/trai-nghiem', destination: routes.contact, permanent: true },
	{ source: '/trai-nghiem/:path*', destination: routes.contact, permanent: true },
	{ source: '/du-an', destination: routes.contact, permanent: true },
	{ source: '/du-an/:path*', destination: routes.contact, permanent: true },
	{ source: '/dich-vu', destination: routes.contact, permanent: true },
	{ source: '/dong-hanh', destination: routes.contact, permanent: true },
	{ source: '/dong-hanh/:path*', destination: routes.contact, permanent: true },
	{ source: '/case-study', destination: routes.contact, permanent: true },
	{ source: '/case-study/:path*', destination: routes.contact, permanent: true },
	{ source: '/giang-day', destination: routes.contact, permanent: true },
	{ source: '/goc-cua-khanh', destination: routes.contact, permanent: true },
	{ source: '/goc-cua-khanh/:path*', destination: routes.contact, permanent: true },
	{ source: '/muc-luc', destination: routes.home, permanent: true },
	{ source: '/bai-viet', destination: routes.home, permanent: true },
	{ source: '/bai-viet/:path*', destination: routes.home, permanent: true },
	{ source: '/phat-trien-ban-than', destination: routes.home, permanent: true },
	{ source: '/phat-trien-ban-than/:path*', destination: routes.home, permanent: true },
	{ source: '/archive', destination: routes.home, permanent: true },
	{ source: '/hoc', destination: routes.home, permanent: true },
	{ source: '/hoc/chuong-trinh', destination: routes.home, permanent: true },
	// The retired Chương–Bài course system: its readers now use the self-paced courses.
	{ source: '/hoc/khoa-hoc', destination: routes.learnCourses, permanent: true },
	{ source: '/hoc/khoa-hoc/:path*', destination: routes.learnCourses, permanent: true },
	{ source: '/tai-khoan/hoc', destination: routes.learnCourses, permanent: true },
	{ source: '/admin/courses/:path*', destination: routes.learnCourses, permanent: true },
	{ source: '/admin/enrollments', destination: routes.learnCourses, permanent: true },
	// The catalog's former address, from before /khoa-hoc became the real page.
	{ source: '/kham-pha-khoa-hoc', destination: routes.learnCourses, permanent: true },
	// The signed-in course list moved to /khoa-hoc. Redirect here, before the sign-in layout, so a
	// signed-out visitor with an old link reaches the public page instead of the login form.
	// `?xem=quan-ly` carries over, and that page sends an admin on to the course list in /admin.
	{ source: '/my-space/courses', destination: routes.learnCourses, permanent: false },
];
