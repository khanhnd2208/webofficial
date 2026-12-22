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

export interface AboutCollaborationItem {
	id: string;
	title: string;
	description: string;
	inquiryType: InquiryType;
}

export const aboutCollaboration = {
	items: [
		{
			id: 'management-learning',
			title: 'Đào tạo quản trị',
			description:
				'Chương trình cho quản lý, đội nhóm và đơn vị đào tạo, gắn kiến thức với tổ chức công việc và ra quyết định.',
			inquiryType: 'training',
		},
		{
			id: 'applied-ai',
			title: 'Ứng dụng AI vào công việc',
			description: 'Cùng chọn đúng việc nên giao cho AI, dựng quy trình và cách kiểm tra kết quả.',
			inquiryType: 'ai',
		},
		{
			id: 'learning-programs',
			title: 'Học tập và tiếng Anh',
			description: 'Chương trình may đo theo mục tiêu, trình độ và hoàn cảnh sử dụng của người học.',
			inquiryType: 'learning-design',
		},
	] as readonly AboutCollaborationItem[],
} as const;
