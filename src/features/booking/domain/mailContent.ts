import { routes } from '@/config/routes';
import { absoluteUrl, SITE_NAME } from '@/config/site';

import type { BookingMailEvent, BookingMode, MailRecipient, TimeRange } from '../types';
import { dayKey, dayLabel, durationLabel, minutesBetween, rangeLabel } from './time';

interface MailFacts extends TimeRange {
	mode: BookingMode;
	place: string | null;
	previous?: TimeRange;
	proposed?: TimeRange;
	message?: string;
}

export interface MailInput {
	event: BookingMailEvent;
	recipient: MailRecipient;
	facts: MailFacts;
	guest: { name: string | null; email: string };
}

export interface MailContent {
	subject: string;
	text: string;
	html: string;
}

export const MODE_LABELS: Record<BookingMode, string> = {
	ONLINE: 'Gặp online',
	IN_PERSON: 'Gặp trực tiếp',
};

function escapeHtml(value: string): string {
	return value
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

export function whenLabel({ startAt, endAt }: TimeRange): string {
	const length = durationLabel(minutesBetween(startAt, endAt));
	return `${rangeLabel(startAt, endAt)}, ${dayLabel(dayKey(startAt), { year: true })} (${length}, giờ Việt Nam)`;
}

interface Wording {
	subject: string;
	lead: string;
	/** The one time this mail is about has a plain label unless it needs another. */
	timeLabel?: string;
	button: string;
}

const TO_GUEST: Partial<Record<BookingMailEvent, Wording>> = {
	REQUESTED: {
		subject: 'Đã nhận yêu cầu đặt lịch của bạn',
		lead: 'Khánh đã nhận được yêu cầu của bạn. Giờ này chưa được giữ cho tới khi Khánh xác nhận; bạn sẽ nhận thêm một thư khi có câu trả lời.',
		button: 'Xem yêu cầu',
	},
	APPROVED: {
		subject: 'Lịch hẹn của bạn đã được xác nhận',
		lead: 'Khánh đã xác nhận lịch hẹn của bạn. Hẹn gặp bạn!',
		button: 'Xem lịch hẹn',
	},
	DECLINED: {
		subject: 'Khánh chưa nhận được lịch hẹn này',
		lead: 'Khánh không nhận được cuộc hẹn vào giờ bạn chọn. Bạn có thể chọn một giờ khác.',
		timeLabel: 'Giờ đã chọn',
		button: 'Chọn giờ khác',
	},
	TAKEN: {
		subject: 'Giờ bạn chọn đã có người hẹn',
		lead: 'Khánh vừa xác nhận một cuộc hẹn khác trùng với giờ bạn chọn. Bạn chọn giúp Khánh một giờ khác nhé.',
		timeLabel: 'Giờ đã chọn',
		button: 'Chọn giờ khác',
	},
	MOVED: {
		subject: 'Lịch hẹn đã đổi sang giờ mới',
		lead: 'Khánh đã đồng ý đổi giờ. Lịch hẹn của bạn theo giờ mới dưới đây.',
		timeLabel: 'Giờ mới',
		button: 'Xem lịch hẹn',
	},
	CHANGE_DECLINED: {
		subject: 'Lịch hẹn vẫn giữ giờ cũ',
		lead: 'Khánh chưa đổi được sang giờ bạn đề nghị, nên lịch hẹn vẫn giữ giờ cũ.',
		button: 'Xem lịch hẹn',
	},
	CANCELLED_BY_GUEST: {
		subject: 'Bạn đã hủy lịch hẹn',
		lead: 'Lịch hẹn dưới đây đã được hủy theo yêu cầu của bạn.',
		timeLabel: 'Giờ đã hủy',
		button: 'Đặt lịch khác',
	},
	CANCELLED_BY_OWNER: {
		subject: 'Khánh phải hủy lịch hẹn',
		lead: 'Khánh xin lỗi vì phải hủy lịch hẹn dưới đây. Bạn có thể chọn một giờ khác.',
		timeLabel: 'Giờ đã hủy',
		button: 'Chọn giờ khác',
	},
	PLACE: {
		subject: 'Thông tin gặp cho lịch hẹn của bạn',
		lead: 'Lịch hẹn của bạn đã được xác nhận. Đây là cách gặp Khánh.',
		button: 'Xem lịch hẹn',
	},
};

const TO_OWNER: Partial<Record<BookingMailEvent, Wording>> = {
	REQUESTED: {
		subject: 'Có người xin đặt lịch',
		lead: 'Có một yêu cầu đặt lịch đang chờ bạn duyệt.',
		button: 'Mở để duyệt',
	},
	REQUEST_MOVED: {
		subject: 'Một yêu cầu đặt lịch đã đổi giờ',
		lead: 'Khách đổi giờ cho yêu cầu đang chờ bạn duyệt.',
		timeLabel: 'Giờ mới',
		button: 'Mở để duyệt',
	},
	CHANGE_REQUESTED: {
		subject: 'Khách xin đổi giờ hẹn',
		lead: 'Khách xin đổi giờ một lịch hẹn đã xác nhận. Giờ cũ vẫn được giữ cho tới khi bạn duyệt.',
		timeLabel: 'Giờ đang giữ',
		button: 'Mở để duyệt',
	},
	CANCELLED_BY_GUEST: {
		subject: 'Khách đã hủy lịch hẹn',
		lead: 'Khách vừa hủy lịch hẹn dưới đây. Giờ này trống trở lại.',
		timeLabel: 'Giờ đã hủy',
		button: 'Mở lịch hẹn',
	},
};

/** Words for one mail. Text from people is escaped and never reaches the subject. */
export function mailContent({ event, recipient, facts, guest }: MailInput): MailContent {
	const toOwner = recipient === 'OWNER';
	const wording = (toOwner ? TO_OWNER : TO_GUEST)[event];
	if (!wording) throw new Error(`No ${recipient} mail for ${event}`);

	const lines: [label: string, value: string][] = [];
	if (toOwner) lines.push(['Khách', guest.name ? `${guest.name} (${guest.email})` : guest.email]);
	if (facts.previous) lines.push(['Giờ cũ', whenLabel(facts.previous)]);
	lines.push([wording.timeLabel ?? 'Thời gian', whenLabel(facts)]);
	if (event === 'CHANGE_REQUESTED' && facts.proposed) {
		lines.push(['Giờ khách xin đổi', whenLabel(facts.proposed)]);
	}
	lines.push(['Cách gặp', MODE_LABELS[facts.mode]]);
	if (['APPROVED', 'MOVED', 'CHANGE_DECLINED', 'PLACE'].includes(event)) {
		const label = facts.mode === 'ONLINE' ? 'Link họp' : 'Địa điểm';
		lines.push([label, facts.place ?? 'Khánh sẽ gửi cho bạn trước giờ hẹn']);
	}
	if (facts.message) lines.push(['Lời nhắn của Khánh', facts.message]);

	const greeting = toOwner ? 'Chào Khánh,' : guest.name ? `Chào ${guest.name},` : 'Chào bạn,';
	const url = absoluteUrl(toOwner ? routes.admin.booking : routes.myBooking);
	const footer = toOwner
		? 'Thư tự động từ trang đặt lịch.'
		: 'Bạn xem, đổi hoặc hủy lịch hẹn bằng nút phía trên. Đây là thư tự động, Khánh không đọc được thư trả lời.';

	const text = [
		greeting,
		wording.lead,
		lines.map(([label, value]) => `${label}: ${value}`).join('\n'),
		`${wording.button}: ${url}`,
		footer,
		toOwner ? '' : SITE_NAME,
	]
		.filter(Boolean)
		.join('\n\n');

	const rows = lines
		.map(
			([label, value]) =>
				`<tr><td style="padding:6px 16px 6px 0;color:#6b6257;vertical-align:top;white-space:nowrap">${label}</td><td style="padding:6px 0;color:#2a2520">${escapeHtml(value).replace(/\n/g, '<br>')}</td></tr>`,
		)
		.join('');
	const html = `<div style="max-width:560px;margin:0 auto;padding:24px;font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:1.6;color:#2a2520">
<p style="margin:0 0 12px">${escapeHtml(greeting)}</p>
<p style="margin:0 0 16px">${wording.lead}</p>
<table role="presentation" style="border-collapse:collapse;border-top:1px solid #ddd3c2;border-bottom:1px solid #ddd3c2;width:100%;font-size:15px">${rows}</table>
<p style="margin:24px 0"><a href="${escapeHtml(url)}" style="display:inline-block;padding:12px 20px;border-radius:6px;background:#1f4d3d;color:#ffffff;text-decoration:none">${wording.button}</a></p>
<p style="margin:0;font-size:13px;color:#6b6257">${footer}</p>
</div>`;

	return {
		subject: toOwner ? `[Đặt lịch] ${wording.subject}` : `${SITE_NAME}: ${wording.subject}`,
		text,
		html,
	};
}
