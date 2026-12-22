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

/** /ve-toi is the "Về tôi" page: introduction, channels, collaboration, message form. */
export const contactPage = {
	intro: [
		'Tôi dạy quản trị, thiết kế trải nghiệm học tập và khám phá cách AI có thể giúp con người học và làm việc tốt hơn.',
		'Với tôi, một lớp học tốt cần kiến thức chính xác, cơ hội thực hành và sự chăm chút trong cách dẫn dắt. Tôi muốn người học hiểu được mối liên hệ giữa các ý tưởng và biết vận dụng vào tình huống của mình.',
	],
	channelsTitle: 'Liên hệ trực tiếp',
	channelsLead:
		'Chọn kênh tiện nhất với bạn — email cho công việc và lớp học, LinkedIn cho kết nối nghề nghiệp, hoặc Instagram để nhắn nhanh.',
	collaborationTitle: 'Có thể làm cùng nhau',
	collaborationLead: 'Bắt đầu từ người học, vấn đề thực tế và điều họ cần làm được.',
	formTitle: 'Gửi lời nhắn',
	formLead: 'Vài dòng là đủ. Tôi sẽ đọc và phản hồi bằng một câu hỏi hoặc bước tiếp theo.',
} as const;

/** Direct channels on /ve-toi. */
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
	mobileImage: {
		src: '/brand/learning-as-becoming-mobile-ochre.webp',
		alt: 'Chân dung minh họa Nguyễn Duy Khánh trên hành trình',
	},
	mobileNightImage: {
		src: '/brand/learning-as-becoming-mobile-night.webp',
		alt: 'Chân dung minh họa Nguyễn Duy Khánh dưới bầu trời đêm sao',
	},
} as const;
