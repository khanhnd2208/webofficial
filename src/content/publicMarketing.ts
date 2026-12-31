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
		'Tôi dạy quản trị, thiết kế trải nghiệm học tập, và tìm hiểu cách AI có thể giúp chúng ta học và làm việc tốt hơn.',
		'Với tôi, một lớp học tốt cần ba điều: kiến thức chính xác, cơ hội thực hành, và sự chăm chút trong cách dẫn dắt. Tôi mong người học nhìn ra mối liên hệ giữa các ý tưởng, rồi mang chúng vào câu chuyện của chính mình.',
	],
	messageLabel: 'Gửi lời nhắn',
	/** In Khánh's hand beside the message line. */
	messageNote: 'vài dòng là đủ',
	/** Shown only while booking is open. */
	bookingLead: 'Muốn nói chuyện lâu hơn?',
	bookingLabel: 'Đặt lịch với tôi',
	channelsTitle: 'Liên hệ trực tiếp',
	collaborationTitle: 'Những việc ta có thể cùng làm',
} as const;

/** The Học tập spread of the notebook (`/khoa-hoc` for guests). */
export const learningPage = {
	/** The first letter is set as a drop cap. */
	lead: 'Học quản trị ở đây bắt đầu từ những vấn đề thực tế: nhìn cho rõ, cân nhắc các lựa chọn, rồi tập ra quyết định.',
	classes: {
		title: 'Lớp học của bạn',
		lead: 'Nơi bạn xem điểm danh, điểm chuyên cần và tài liệu ôn tập của lớp mình.',
		empty: 'Hãy mở trang lớp bằng link thầy gửi trong nhóm lớp.',
		/** In Khánh's hand, while no class has been opened on this device. */
		note: ['mở một lần,', 'lần sau lớp sẽ hiện ở đây'],
	},
	courses: {
		title: 'Khóa học tự học',
		lead: 'Bạn cứ xem trước chương trình và chọn điều mình muốn học. Đến khi vào bài đầu tiên mới cần đăng nhập.',
		empty: 'Hiện chưa có khóa học nào đang mở. Khi có khóa mới, chương trình sẽ hiện ở đây.',
		resume: 'Đăng nhập để học tiếp',
		more: 'Đăng nhập để xem tất cả khóa học',
	},
	method: {
		title: 'Cách học',
		before: 'Hiểu cho đúng, rồi thực hành. Đừng dừng ở việc nhớ từng ý: hãy tìm ',
		marked: 'mối liên hệ',
		after: ' giữa các ý tưởng, rồi thử dùng chúng trong tình huống của chính bạn.',
	},
	closingNote: 'Chưa xong. Và vẫn đang tiếp tục.',
	/** The same spread for someone who is signed in. */
	learner: {
		lead: 'hôm nay bạn học gì? Tiến độ và ghi chú được lưu theo tài khoản, nên bạn có thể dừng ở đây và học tiếp trên một thiết bị khác.',
		teaching: 'Tất cả lớp đang dạy',
		courses: {
			title: 'Khóa học của bạn',
			lead: 'Mỗi khóa ghi lại phần bạn đã học xong.',
			resume: 'Học tiếp',
			all: 'Xem tất cả khóa học',
			manage: 'Quản lý khóa học',
		},
	},
} as const;

/** The login page, set as a spread of the same book. */
export const loginPage = {
	lead: 'Đăng nhập để lưu tiến độ học và ghi chú của bạn.',
	privacy: 'Trang này chỉ dùng tên, email và ảnh đại diện Google của bạn, và không đăng gì thay bạn.',
	classHint: 'Xem trang lớp thì không cần đăng nhập: bạn mở link thầy gửi trong nhóm lớp.',
	open: {
		title: 'Chưa đăng nhập vẫn xem được',
		classes: 'Trang lớp, bằng link thầy gửi trong nhóm lớp.',
		courses: 'Chương trình các khóa học tự học',
	},
	account: {
		title: 'Đăng nhập rồi thì có thêm',
		before: 'Vào học từng bài, và được ',
		marked: 'lưu lại tiến độ',
		after: ' cùng ghi chú để học tiếp trên mọi thiết bị.',
	},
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
		value: '@toiladuykhanh',
		href: 'https://www.instagram.com/toiladuykhanh/',
		description: 'Nhắn tin nhanh và cập nhật thường ngày.',
		note: 'Khi gửi yêu cầu theo dõi, bạn nhắn thêm một câu để tôi biết mình đang kết nối với ai nhé.',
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
		about: 'Tôi dạy gì, tin điều gì, và cách liên hệ',
		learning: 'Trang lớp của bạn và các khóa học tự học',
	},
	hereNote: 'tôi đây',
	figureHint: 'Lật sang Về tôi',
	drawingAlt: 'Hình vẽ Khánh đeo ba lô đứng trên vách đá, nhìn về phía mặt trời',
} as const;
