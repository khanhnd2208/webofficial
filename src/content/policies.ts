import type { PolicyPage } from './types';

/**
 * Policy copy is owner-authored for structure. Mark legalReview pending until
 * professional review — pages can still publish with clear scope language.
 */
export const policies: PolicyPage[] = [
	{
		slug: 'bao-mat',
		title: 'Chính sách bảo mật',
		summary:
			'Website thu thập dữ liệu gì khi bạn đọc bài, đăng nhập, học trong lớp hoặc gửi lời nhắn, ai xem được và bạn có thể yêu cầu gì.',
		updatedAt: '2027-01-01',
		status: 'published',
		legalReview: 'pending',
		sections: [
			{
				heading: 'Ai chịu trách nhiệm',
				body: [
					'Nguyễn Duy Khánh vận hành toiladuykhanh.com và quyết định dữ liệu nào được thu thập, dùng vào việc gì.',
					'Chính sách này áp dụng cho người đọc, người gửi lời nhắn, người có tài khoản và sinh viên trong các lớp dùng website.',
				],
			},
			{
				heading: 'Tài khoản và lời nhắn',
				body: [
					'Khi bạn đăng nhập bằng Google, website nhận tên, email và ảnh đại diện. Website không nhận mật khẩu Google của bạn.',
					'Website lưu ngày bạn đăng nhập. Trường, chuyên ngành, ngày sinh và lời giới thiệu trong hồ sơ là tùy chọn, bạn tự điền và tự sửa được.',
					'Khi bạn gửi lời nhắn, website lưu tên, email, chủ đề, nội dung và những thông tin bạn điền thêm. Nếu bạn đã đăng nhập, lời nhắn được gắn với tài khoản và phản hồi gửi về email của tài khoản đó.',
					'Khi bạn đặt lịch, website lưu tên và email của tài khoản, giờ bạn chọn, cách gặp, chỗ gặp bạn gợi ý và lời nhắn gửi kèm. Người khác chỉ thấy giờ nào không còn trống, không thấy ai đã đặt.',
				],
			},
			{
				heading: 'Sinh viên trong lớp học',
				body: [
					'Danh sách lớp do quản trị viên nhập, gồm họ tên, mã sinh viên, lớp, ngành và có thể có ngày sinh, số điện thoại, email.',
					'Trong quá trình học, website lưu điểm danh, điểm tham gia, ghi chú của giảng viên, nhóm, lựa chọn hình thức học và kết quả từng lượt trả lời trong trò chơi ôn tập trên lớp.',
					'Ai có đường dẫn trang lớp đều xem được họ tên, hai số cuối của mã sinh viên, nhóm và hình thức học đã chọn. Điểm danh và điểm chỉ hiện khi giảng viên bật phần này. Ngày sinh, số điện thoại và email không hiện trên trang lớp.',
					'Nếu danh sách có ngày sinh, ngày sinh được dùng để kiểm tra khi sinh viên vào phần cá nhân của lớp.',
					'Trang lớp được đánh dấu để công cụ tìm kiếm không đưa vào kết quả.',
				],
			},
			{
				heading: 'Khi bạn tự học và ôn tập',
				body: [
					'Với khóa học cần đăng nhập, website lưu mục đã học, ghi chú của bạn, kết quả bài kiểm tra, thời điểm học và thời lượng ước tính. Bộ đếm tạm dừng khi tab bị ẩn hoặc không có thao tác trong 5 phút.',
					'Với thẻ ôn tập, website đếm bộ thẻ đã mở, số lần lật thẻ, thời lượng và lá thư đã đọc theo một mã ngẫu nhiên của trình duyệt. Số liệu này không gắn với tên, email hay tài khoản.',
					'Phiếu khảo sát và bài trắc nghiệm UNRELEASED không hỏi tên hay email. Bạn không nên tự ghi thông tin cá nhân vào ô góp ý.',
				],
			},
			{
				heading: 'Dữ liệu kỹ thuật và cookie',
				body: [
					'Cookie đăng nhập giữ phiên của bạn tối đa một năm kể từ lần dùng gần nhất. Cookie của phần cá nhân trong lớp có hạn 7 ngày. Cookie chứa mã ngẫu nhiên cho thẻ ôn tập có hạn một năm.',
					'Trình duyệt của bạn tự nhớ một số lựa chọn như cỡ chữ, giao diện, các lớp đã mở và tiến độ ôn tập. Bạn có thể xóa chúng trong phần cài đặt trình duyệt.',
					'Để chống gửi hàng loạt, website dùng một mã băm tạm thời tạo từ địa chỉ IP, không lưu địa chỉ IP thô cùng lời nhắn. Nhật ký máy chủ có thể ghi địa chỉ IP, thời điểm và trang được mở để vận hành và xử lý sự cố.',
					'Website không chạy quảng cáo và không bán dữ liệu cá nhân.',
				],
			},
			{
				heading: 'Dữ liệu được dùng để làm gì',
				body: [
					'Cung cấp tài khoản, khóa học, trang lớp và tài liệu ôn tập.',
					'Điểm danh, tính điểm, chia nhóm và hỗ trợ sinh viên trong lớp.',
					'Đọc và trả lời lời nhắn, sắp xếp lịch hẹn.',
					'Hiểu phần nào của bài học hữu ích để cải thiện, và bảo vệ website khỏi lạm dụng.',
				],
			},
			{
				heading: 'Ai xem được và dữ liệu ở đâu',
				body: [
					'Quản trị viên xem được dữ liệu trong hệ thống. Giảng viên chỉ mở được lớp mình phụ trách và không thấy ngày sinh, số điện thoại, email của sinh viên.',
					'Máy chủ của website đặt tại Singapore. Bản sao lưu cơ sở dữ liệu được tạo hằng ngày và lưu thêm trên Google Drive. Vì vậy dữ liệu có thể được lưu ngoài Việt Nam.',
					'Google xử lý việc đăng nhập. Resend chuyển email xác nhận và thông báo lời nhắn, gồm tên, email và phần tóm tắt nội dung. Resend cũng chuyển thư về lịch hẹn, gồm tên, email, giờ hẹn và link họp hoặc địa điểm.',
					'Một số lá thư trong phần ôn tập có nhạc từ YouTube. Khi trình phát được tải, YouTube nhận dữ liệu kỹ thuật từ trình duyệt của bạn.',
				],
			},
			{
				heading: 'Bảo vệ và thời gian lưu',
				body: [
					'Kết nối tới website được mã hóa. Số điện thoại và email trong danh sách lớp được mã hóa khi ghi vào cơ sở dữ liệu. Không hệ thống nào an toàn tuyệt đối.',
					'Dữ liệu tài khoản, lịch hẹn, lớp học và học tập được giữ khi còn cần cho những mục đích trên. Hiện chưa có lịch tự động xóa các dữ liệu này.',
					'Lời nhắn đã đóng và không còn mục đích sử dụng có thể bị xóa sau 12 tháng.',
					'Sau khi dữ liệu được xóa khỏi website, bản sao lưu cũ có thể vẫn còn dữ liệu đó. Bản sao lưu chỉ dùng để khôi phục khi có sự cố.',
				],
			},
			{
				heading: 'Quyền của bạn',
				body: [
					'Bạn có thể yêu cầu xem, sửa hoặc xóa dữ liệu của mình, hoặc rút lại sự đồng ý, qua trang Gửi lời nhắn. Bạn không cần có tài khoản.',
					'Hãy ghi rõ email hoặc lớp học liên quan để tìm đúng dữ liệu. Khánh có thể hỏi thêm để xác nhận bạn là chủ của dữ liệu.',
					'Một số dữ liệu lớp học có thể phải giữ lại để tính điểm hoặc giải quyết thắc mắc về điểm. Khi đó bạn sẽ được cho biết lý do.',
				],
			},
			{
				heading: 'Khi chính sách thay đổi',
				body: [
					'Ngày cập nhật ở đầu trang cho biết bản đang áp dụng. Nội dung được sửa khi cách website xử lý dữ liệu thay đổi.',
					'Cách website dùng AI được viết ở trang Nguyên tắc dùng AI.',
				],
			},
		],
	},
	{
		slug: 'dieu-khoan',
		title: 'Điều khoản chung',
		summary: 'Điều kiện sử dụng website, nội dung và khu học tập.',
		updatedAt: '2026-07-13',
		status: 'published',
		legalReview: 'pending',
		sections: [
			{
				heading: 'Phạm vi',
				body: [
					'Website cung cấp nội dung biên tập, thông tin dịch vụ và (khi mở) chương trình học.',
					'Nội dung mang tính chia sẻ và hỗ trợ học tập, nghề nghiệp — không phải tư vấn pháp lý, y tế hay tài chính.',
				],
			},
			{
				heading: 'Tài khoản & ghi danh',
				body: [
					'Đăng nhập bằng Google. Một số khu vực chỉ dành cho người được ghi danh hoặc quản trị viên.',
					'Việc ghi danh khóa học do quản trị viên thực hiện; website không có chức năng tự đăng ký và thanh toán.',
				],
			},
			{
				heading: 'Sở hữu nội dung',
				body: [
					'Bài viết và tài nguyên thuộc chủ sở hữu website trừ khi ghi chú khác.',
					'Không sao chép hàng loạt để phân phối thương mại khi chưa có sự đồng ý.',
				],
			},
		],
	},
	{
		slug: 'huy-doi-lich',
		title: 'Hủy và đổi lịch',
		summary: 'Cách xử lý khi cần hủy hoặc dời một buổi trao đổi, tư vấn hoặc workshop đã xác nhận.',
		updatedAt: '2027-01-01',
		status: 'published',
		legalReview: 'pending',
		sections: [
			{
				heading: 'Nguyên tắc',
				body: [
					'Thời gian cụ thể được xác nhận bằng văn bản (email) sau khi làm rõ phạm vi.',
					'Vui lòng báo sớm nhất có thể khi cần đổi lịch.',
				],
			},
			{
				heading: 'Lịch đặt trên website',
				body: [
					'Yêu cầu đặt lịch chỉ thành lịch hẹn khi Khánh xác nhận qua email.',
					'Bạn đổi giờ hoặc hủy ở trang Lịch hẹn của bạn, bất cứ lúc nào trước giờ hẹn. Khi xin đổi một lịch đã xác nhận, giờ cũ vẫn được giữ cho tới khi Khánh đồng ý giờ mới.',
					'Nếu Khánh phải hủy, bạn sẽ nhận được email báo.',
				],
			},
			{
				heading: 'Đổi lịch',
				body: [
					'Ưu tiên dời sang khung giờ trống trong vòng 7–14 ngày tùy loại hình.',
					'Việc đổi lịch nhiều lần có thể khiến công việc phải dừng lại để tôn trọng thời gian của hai bên.',
				],
			},
			{
				heading: 'Hủy',
				body: [
					'Điều kiện hủy / hoàn chi phí (nếu có) được ghi trong đề xuất sau khi làm rõ phạm vi — không áp dụng bảng giá chung trên website.',
				],
			},
		],
	},
	{
		slug: 'ai',
		title: 'Nguyên tắc dùng AI',
		summary: 'Cách AI được sử dụng trong giảng dạy, tư vấn và vận hành website.',
		updatedAt: '2026-07-13',
		status: 'published',
		legalReview: 'pending',
		sections: [
			{
				heading: 'Nguyên tắc chung',
				body: [
					'AI hỗ trợ soạn thảo, tóm tắt và thử ý tưởng — không thay thế trách nhiệm chuyên môn của người dùng.',
					'Không đưa dữ liệu nhận dạng cá nhân hoặc bí mật kinh doanh vào công cụ AI công cộng khi chưa được phép.',
				],
			},
			{
				heading: 'Trong trao đổi và tư vấn',
				body: [
					'Ghi chú buổi làm việc được giữ tối thiểu và có mục đích.',
					'Không dùng lời nhắn liên hệ làm dữ liệu huấn luyện công khai.',
				],
			},
			{
				heading: 'Ẩn danh và tình huống thực tế',
				body: [
					'Tình huống thực tế hoặc phản hồi chỉ được công bố khi có sự đồng ý, hoặc khi hai bên đã thống nhất cách ẩn danh.',
					'Bạn có thể yêu cầu rút lại sự đồng ý bằng cách gửi lời nhắn cho Khánh.',
				],
			},
		],
	},
];

export function getPublishedPolicies(): PolicyPage[] {
	return policies.filter((p) => p.status === 'published');
}

export function getPolicyBySlug(slug: string): PolicyPage | undefined {
	return getPublishedPolicies().find((p) => p.slug === slug);
}

export function isPrivacyPolicyPublished(): boolean {
	return Boolean(getPolicyBySlug('bao-mat'));
}
