export type RecallLetterStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

/** A class the letter can be addressed to. */
export type RecallLetterClassOption = {
	id: string;
	label: string;
	term: string;
};

export type AdminRecallLetter = {
	id: string;
	title: string;
	bodyHtml: string;
	signature: string;
	postscript: string;
	musicUrl: string;
	status: RecallLetterStatus;
	/** Empty means the whole course. */
	classIds: string[];
	publishedAt: string | null;
	updatedAt: string;
};

export type AdminRecallLetterBoard = {
	letters: AdminRecallLetter[];
	classes: RecallLetterClassOption[];
};

/** What a learner sees behind the envelope. */
export type PublicRecallLetter = {
	id: string;
	title: string;
	bodyHtml: string;
	signature: string;
	postscript: string;
	/** YouTube video to play while the letter is open. */
	musicVideoId: string | null;
	publishedAt: string;
	/** True when addressed to this class only, not the whole course. */
	forClass: boolean;
};
