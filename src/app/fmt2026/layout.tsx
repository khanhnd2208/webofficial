import type { Viewport } from 'next';
import type { ReactNode } from 'react';

import { FMT2026_IS_CLOSED } from '@/features/fmt2026/availability';

export const viewport: Viewport = { colorScheme: FMT2026_IS_CLOSED ? 'light' : 'dark' };

export default function Fmt2026Layout({ children }: { children: ReactNode }) {
	return children;
}
