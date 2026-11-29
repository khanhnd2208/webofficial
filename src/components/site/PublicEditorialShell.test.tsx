import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { COVER_ATMOSPHERE_STORAGE_KEY } from '@/components/site/cover/coverAtmosphere';

import PublicEditorialShell from './PublicEditorialShell';

vi.mock('@/components/motion/MotionProvider', () => ({
	useMotionTier: () => ({ reduced: false, tier: 'full' }),
}));

describe('PublicEditorialShell', () => {
	beforeEach(() => {
		window.sessionStorage.clear();
		delete document.documentElement.dataset.coverAtmosphere;
		window.history.replaceState({}, '', '/khoa-hoc');
	});

	afterEach(() => {
		window.sessionStorage.clear();
		delete document.documentElement.dataset.coverAtmosphere;
		window.history.replaceState({}, '', '/');
	});

	it('renders children, archival colophon, and switches Dawn/Night with explicit tooltip', () => {
		window.sessionStorage.setItem(COVER_ATMOSPHERE_STORAGE_KEY, 'dawn');

		render(
			<PublicEditorialShell pageNumber="tr. 02" testId="courses-page">
				<h1>Khóa học</h1>
			</PublicEditorialShell>,
		);

		const shell = screen.getByTestId('courses-page');
		expect(shell).toHaveAttribute('data-editorial-surface', 'true');
		expect(shell).toHaveAttribute('data-atmosphere', 'dawn');
		expect(document.documentElement.dataset.coverAtmosphere).toBe('dawn');

		const toggle = screen.getByTestId('editorial-atmosphere-toggle');
		expect(toggle).toHaveAttribute('aria-pressed', 'false');
		expect(toggle).toHaveAttribute('aria-label', 'Đón đêm sao — Chuyển sang giao diện tối');
		expect(toggle).toHaveAttribute('title', 'Chuyển sang giao diện tối (Đón đêm sao)');

		fireEvent.click(toggle);

		expect(shell).toHaveAttribute('data-atmosphere', 'night');
		expect(document.documentElement.dataset.coverAtmosphere).toBe('night');
		expect(window.sessionStorage.getItem(COVER_ATMOSPHERE_STORAGE_KEY)).toBe('night');
		expect(toggle).toHaveAttribute('aria-pressed', 'true');
		expect(toggle).toHaveAttribute('aria-label', 'Đón nắng sớm — Chuyển sang giao diện sáng');
		expect(toggle).toHaveAttribute('title', 'Chuyển sang giao diện sáng (Đón nắng sớm)');
	});

	it('honors pre-paint night atmosphere and clears html dataset on unmount', () => {
		document.documentElement.dataset.coverAtmosphere = 'night';

		const { unmount } = render(
			<PublicEditorialShell as="div" bareContent testId="student-class-page">
				<p>Lớp học</p>
			</PublicEditorialShell>,
		);

		expect(screen.getByTestId('student-class-page')).toHaveAttribute('data-atmosphere', 'night');

		unmount();
		expect(document.documentElement.dataset.coverAtmosphere).toBeUndefined();
	});
});
