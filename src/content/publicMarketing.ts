export const corePositioning = {
	eyebrow: 'Educator · Explorer',
	manifesto: 'Tôi vẫn đang học cách trở thành một người thầy tốt hơn.',
	thesis:
		'Tôi tin một lớp học tốt cần sự chính xác của học thuật, sự hữu ích của thực hành và sự chăm chút của một tác phẩm.',
	promise:
		'Tôi dạy quản trị, thiết kế chương trình học và khám phá cách AI có thể giúp con người học và làm việc tốt hơn.',
	full: 'Tôi là Nguyễn Duy Khánh, giảng viên tại Hà Nội. Tôi dạy quản trị, thiết kế trải nghiệm học tập và khám phá cách AI có thể giúp con người học và làm việc tốt hơn.',
	overlay: 'Hà Nội · Lớp học · Những thử nghiệm',
} as const;

/** The Về tôi spread of the notebook (`/ve-toi`). */
export const contactPage = {
	intro: [
		'Tôi dạy quản trị, thiết kế trải nghiệm học tập và khám phá cách AI có thể giúp con người học và làm việc tốt hơn.',
		'Với tôi, một lớp học tốt cần kiến thức chính xác, cơ hội thực hành và sự chăm chút trong cách dẫn dắt. Tôi muốn người học hiểu được mối liên hệ giữa các ý tưởng và biết vận dụng vào tình huống của mình.',
	],
	messageLabel: 'Gửi lời nhắn',
	/** In Khánh's hand beside the message line. */
	messageNote: 'vài dòng là đủ',
	channelsTitle: 'Liên hệ trực tiếp',
	collaborationTitle: 'Có thể làm cùng nhau',
} as const;

/** The Học tập spread of the notebook (`/khoa-hoc` for guests). */
export const learningPage = {
	/** The first letter is set as a drop cap. */
	lead: 'Học quản trị ở đây là cùng phân tích những vấn đề thực tế để tổ chức công việc, cân nhắc lựa chọn và ra quyết định.',
	classes: {
		title: 'Lớp học của bạn',
		lead: 'Điểm danh, điểm chuyên cần và tài liệu ôn tập của lớp bạn đang học.',
		empty: 'Trang lớp mở bằng link thầy gửi trong nhóm lớp.',
		/** In Khánh's hand, while no class has been opened on this device. */
		note: ['mở một lần,', 'lần sau lớp sẽ hiện ở đây'],
	},
	courses: {
		title: 'Khóa học tự học',
		lead: 'Xem chương trình trước, chọn điều bạn muốn học. Bạn chỉ cần đăng nhập khi bắt đầu.',
		empty: 'Hiện chưa có khóa học nào đang mở. Khi có khóa mới, chương trình sẽ hiện ở đây.',
		resume: 'Học tiếp khóa của bạn',
		more: 'Xem tất cả khóa học',
	},
	method: {
		title: 'Cách học',
		before: 'Kiến thức cần chính xác, và cần được thực hành. Đừng chỉ nhớ từng ý: hãy tìm ',
		marked: 'mối liên hệ',
		after: ' giữa các ý tưởng, rồi vận dụng vào tình huống của chính mình.',
	},
	closingNote: 'Chưa xong. Và vẫn đang tiếp tục.',
} as const;

/** Direct channels on the Về tôi spread. */
export const contactChannels = [
	{
		id: 'email',
		label: 'Email',
		value: 'khanhnd2208@gmail.com',
		href: 'mailto:khanhnd2208@gmail.com',
		description: 'Công việc, lớp học và hợp tác.',
	},
	{
		id: 'linkedin',
		label: 'LinkedIn',
		value: 'in/khanhnguyenduy',
		href: 'https://www.linkedin.com/in/khanhnguyenduy/',
		description: 'Hồ sơ nghề nghiệp và kết nối công việc.',
	},
	{
		id: 'instagram',
		label: 'Instagram',
		value: '@turamisi.nk',
		href: 'https://www.instagram.com/turamisi.nk/',
		description: 'Nhắn tin nhanh và cập nhật thường ngày.',
		note: 'Khi follow, hãy nhắn cho tôi một tin nhắn để tôi biết bạn là ai trước khi tôi chấp nhận nhé.',
	},
] as const;

/**
 * Entry cover at `/`, with the two doors Về tôi and Học tập.
 * Keep copy short; the page is a single composition, not a marketing dump.
 */
export const introPage = {
	location: 'Hà Nội',
	locationLatin: 'Hanoi',
	year: '2026',
	role: 'Giảng viên Quản trị',
	headline: 'Trở thành',
	partOfSpeech: '[động từ]',
	lines: ['Chưa xong.', 'Và có lẽ, đó mới là điều hay.'] as const,
	/** The dictionary example under the headline; `marked` is the part underlined by hand. */
	example: {
		before: 'Tôi ',
		marked: 'vẫn đang học',
		after: ' cách trở thành một người thầy tốt hơn.',
	},
	/** One plain line under each door, so a first-time visitor knows what is behind it. */
	doorHints: {
		about: 'Công việc giảng dạy và cách nhắn cho tôi',
		learning: 'Khóa học tự học và trang lớp học',
	},
	hereNote: 'tôi đây',
	drawingAlt: 'Hình vẽ Khánh đeo ba lô đứng trên vách đá, nhìn về phía mặt trời',
} as const;
