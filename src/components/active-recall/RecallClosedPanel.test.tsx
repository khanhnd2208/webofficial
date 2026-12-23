import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PublicRecallLetter } from '@/features/active-recall/letters/types';

import RecallClosedPanel from './RecallClosedPanel';

vi.mock('@/components/site/PageSiteHeader', () => ({ default: () => null }));
vi.mock('@/components/site/HistoryBackButton', () => ({ default: () => null }));

const letter: PublicRecallLetter = {
	id: 'goodbye',
	title: 'Lời chào cuối kỳ',
	bodyHtml: '<p>Cảm ơn cả lớp.</p>',
	signature: 'Thầy Khánh',
	postscript: '',
	musicVideoId: null,
	publishedAt: '2026-12-13T02:00:00.000Z',
	forClass: false,
};

describe('RecallClosedPanel', () => {
	beforeEach(() => {
		localStorage.clear();
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));
	});

	it('says goodbye for an ended course and keeps its letters readable', () => {
		render(
			<RecallClosedPanel
				closure={{ closed: true, reopensAt: null, ended: true }}
				letters={[letter]}
				classSlug="lop-a"
			/>,
		);
		expect(screen.getByRole('heading', { name: 'Tạm biệt và hẹn gặp lại' })).toBeInTheDocument();
		expect(screen.queryByText(/tạm đóng/)).not.toBeInTheDocument();
		fireEvent.click(screen.getByRole('button', { name: /thư/i }));
		expect(screen.getByText('Lời chào cuối kỳ')).toBeInTheDocument();
	});

	it('still shows the temporary notice for a scheduled closing', () => {
		render(<RecallClosedPanel closure={{ closed: true, reopensAt: '2026-12-13T04:00:00.000Z' }} />);
		expect(screen.getByRole('heading', { name: 'Ôn tập đang tạm đóng' })).toBeInTheDocument();
		expect(screen.getByText(/11:00, 13\/12\/2026/)).toBeInTheDocument();
	});
});
