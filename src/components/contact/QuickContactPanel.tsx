'use client';

import { useEffect, useState } from 'react';

import { Sheet } from '@/components/ui';

import type { ContactContextInput } from './ContactContext';
import ContactForm from './ContactForm';

function useSheetSide(): 'bottom' | 'right' {
	const [side, setSide] = useState<'bottom' | 'right'>('bottom');

	useEffect(() => {
		const media = window.matchMedia('(min-width: 768px)');
		const sync = () => setSide(media.matches ? 'right' : 'bottom');
		sync();
		media.addEventListener('change', sync);
		return () => media.removeEventListener('change', sync);
	}, []);

	return side;
}

/** The site's one message form, in a sheet over whatever page the visitor is on. */
export default function QuickContactPanel({
	open,
	onClose,
	contactContext,
}: {
	open: boolean;
	onClose: () => void;
	contactContext?: ContactContextInput;
}) {
	const side = useSheetSide();
	return (
		<Sheet open={open} onClose={onClose} title="Gửi lời nhắn" side={side}>
			<ContactForm contactContext={contactContext} />
		</Sheet>
	);
}
