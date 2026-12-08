/** A concept in the hint checklist; `correct` marks the theory the case hides. */
export type CaseHint = { label: string; correct: boolean };

export type CaseQuestion = {
	/** Letter shown before the question, such as "a". */
	label: string;
	prompt: string;
	answer: string;
	/** Common mistake shown with the model answer; may be empty. */
	mistake: string;
};

export type ParsedCase = {
	lessonNumber: number;
	lessonTitle: string;
	number: number;
	title: string;
	/** Short teaser shown on the intro card before the case is opened. */
	intro: string;
	context: string;
	teacherNote: string;
	hints: CaseHint[];
	questions: CaseQuestion[];
	/** The authored block, from `#CASE` to `#END CASE`, kept for editing. */
	source: string;
};

export type CaseParseIssue = {
	/** "Case 3" or "Dòng 12" — where the problem is. */
	where: string;
	message: string;
};

export type CaseParseResult = {
	cases: ParsedCase[];
	errors: CaseParseIssue[];
	warnings: CaseParseIssue[];
};

export type CaseStudyStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export type AdminCaseStudyItem = {
	id: string;
	lessonNumber: number;
	lessonTitle: string;
	number: number;
	title: string;
	teacherNote: string;
	status: CaseStudyStatus;
	questionCount: number;
	hintCount: number;
	source: string;
	updatedAt: string;
};

export type AdminCaseStudyBoard = {
	courseId: string;
	enabled: boolean;
	cases: AdminCaseStudyItem[];
};

export type CaseImportPreview = {
	errors: CaseParseIssue[];
	warnings: CaseParseIssue[];
	cases: {
		lessonNumber: number;
		lessonTitle: string;
		number: number;
		title: string;
		questionCount: number;
		hintCount: number;
		action: 'create' | 'update';
	}[];
};

export type PublicCaseStudyListItem = {
	id: string;
	lessonNumber: number;
	lessonTitle: string;
	number: number;
	title: string;
	questionCount: number;
};

/** What a student sees: no teacher note, no source. */
export type PublicCaseStudy = PublicCaseStudyListItem & {
	intro: string;
	context: string;
	hints: CaseHint[];
	questions: CaseQuestion[];
};

export type PublicCaseStudyIndex = {
	title: string;
	cases: PublicCaseStudyListItem[];
};

export type PublicCaseStudyDetail = {
	title: string;
	caseStudy: PublicCaseStudy;
	previousId: string | null;
	nextId: string | null;
};
