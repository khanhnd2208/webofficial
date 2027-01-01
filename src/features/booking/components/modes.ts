import type { IconName } from '@/components/ui/Icon';

import type { BookingMode } from '../types';

/** Beside an icon, in a place that is already about meeting, one word is enough. */
export const MODE_NAMES: Record<BookingMode, string> = {
	ONLINE: 'Online',
	IN_PERSON: 'Trực tiếp',
};

export const MODE_ICONS: Record<BookingMode, IconName> = {
	ONLINE: 'globe',
	IN_PERSON: 'groups',
};
