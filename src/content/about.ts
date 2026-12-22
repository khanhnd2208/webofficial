/** Who Khánh is and what he can work on with others; shown on Về tôi (/ve-toi). */

import type { InquiryType } from '@/features/inquiries/constants';

export const aboutHero = {
	/** Full public name — page H1, schema and metadata */
	fullName: 'Nguyễn Duy Khánh',
	role: 'Giảng viên Quản trị',
	organisation: 'Trường Đại học Hà Nội',
	promise:
		'Học quản trị và cùng phân tích những vấn đề thực tế để tổ chức công việc, cân nhắc lựa chọn và ra quyết định.',
	pillars: ['Quản trị', 'Thiết kế học tập', 'AI ứng dụng'] as const,
	/** Personal line kept for metadata continuity; not shown on the page. */
	quote:
		'Emotion guides us to bad decisions but great lessons, and always to love. Young lecturer, passionate about making education an art.',
	manifesto: 'Tôi vẫn đang học cách trở thành một người thầy tốt hơn.',
} as const;

export const aboutHeroActions = {
	eyebrow: 'Chương 01 · Về tôi',
	backToHome: 'Về trang chủ',
	primaryCta: 'Gửi lời nhắn',
	channelsCta: 'Liên hệ trực tiếp',
	learningCta: 'Ghé Học tập',
	portraitCaption: 'Chân dung minh họa',
	portraitLocation: 'Hà Nội',
} as const;

export const aboutChapterAnchors = [
	{ id: 'dich-vu', index: '01', label: 'Hợp tác' },
	{ id: 'kenh-lien-he', index: '02', label: 'Liên hệ' },
	{ id: 'contact-form', index: '03', label: 'Gửi lời nhắn' },
] as const;

export interface AboutCollaborationItem {
	id: string;
	index: string;
	title: string;
	description: string;
	audience: string;
	inquiryType: InquiryType;
	ctaLabel: string;
}

export const aboutCollaboration = {
	id: 'dich-vu',
	title: 'Chúng ta có thể làm gì cùng nhau?',
	items: [
		{
			id: 'management-learning',
			index: '01',
			title: 'Đào tạo quản trị',
			description:
				'Chương trình cho quản lý, đội nhóm và đơn vị đào tạo, gắn kiến thức với tổ chức công việc và ra quyết định.',
			audience: 'Quản lý · Đội nhóm · Đơn vị đào tạo',
			inquiryType: 'training',
			ctaLabel: 'Trao đổi chủ đề này',
		},
		{
			id: 'applied-ai',
			index: '02',
			title: 'Ứng dụng AI vào công việc',
			description: 'Cùng xác định việc phù hợp, thiết kế quy trình và cách kiểm tra đầu ra.',
			audience: 'Cá nhân · Nhóm làm việc · Workshop',
			inquiryType: 'ai',
			ctaLabel: 'Trao đổi chủ đề này',
		},
		{
			id: 'learning-programs',
			index: '03',
			title: 'Học tập và tiếng Anh',
			description: 'Chương trình phù hợp với mục tiêu, trình độ và bối cảnh sử dụng của người học.',
			audience: 'Sinh viên · Người tự học · Thiết kế riêng',
			inquiryType: 'learning-design',
			ctaLabel: 'Trao đổi chủ đề này',
		},
	] as readonly AboutCollaborationItem[],
} as const;

export const aboutProcess = {
	eyebrow: 'Cách bắt đầu',
	principle: 'Một chương trình phù hợp không bắt đầu từ slide.',
	steps: [
		{
			index: '01',
			title: 'Kể bối cảnh',
			body: 'Vài dòng về người học, công việc hoặc điều bạn đang muốn làm tốt hơn.',
		},
		{
			index: '02',
			title: 'Cùng làm rõ',
			body: 'Tôi đọc kỹ và phản hồi bằng câu hỏi để xem mình có phù hợp hỗ trợ không.',
		},
		{
			index: '03',
			title: 'Chọn hình thức vừa vặn',
			body: 'Một buổi chia sẻ, workshop thực hành hay lộ trình dài hơn tùy mục tiêu.',
		},
	] as const,
} as const;

export const aboutFormPrompts = {
	eyebrow: 'Gợi ý để viết nhanh',
	reassurance: 'Bạn chưa cần một đề bài hoàn chỉnh.',
	items: [
		'Người học hoặc đội ngũ của bạn là ai?',
		'Điều gì đang khiến việc học hay công việc chưa trôi chảy?',
		'Sau chương trình hoặc cuộc trao đổi, bạn mong điều gì thay đổi?',
	] as const,
} as const;

export const aboutCompanion = {
	eyebrow: 'Chương 02 · Tiếp theo',
	title: 'Học tập',
	description: 'Xem khóa học tự học khi có khóa đang mở, hoặc quay lại trang lớp của bạn.',
	coursesCta: 'Xem khóa học',
	classesCta: 'Trang lớp học',
} as const;
