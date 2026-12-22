'use client';

import { Sheet } from '@/components/ui';

import type { ContactContextInput } from './ContactContext';
import ContactForm from './ContactForm';

/** The site's one message form: a letter on the book's paper, laid over the page. */
export default function QuickContactPanel({
	open,
	onClose,
	contactContext,
}: {
	open: boolean;
	onClose: () => void;
	contactContext?: ContactContextInput;
}) {
	return (
		<Sheet open={open} onClose={onClose} title="Gửi lời nhắn" side="letter">
			<ContactForm contactContext={contactContext} />
		</Sheet>
	);
}
