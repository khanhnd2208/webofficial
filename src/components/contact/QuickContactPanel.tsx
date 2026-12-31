'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { Sheet } from '@/components/ui';
import { routes } from '@/config/routes';
import { contactPage } from '@/content/publicMarketing';
import { useBookingStatus } from '@/features/booking/components/useBookingStatus';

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
	const pathname = usePathname();
	const booking = useBookingStatus(open);
	const offerBooking = booking.open && pathname !== routes.booking;
	return (
		<Sheet open={open} onClose={onClose} title="Gửi lời nhắn" side="letter">
			{offerBooking ? (
				<p className="mb-5 text-subhead text-ink-secondary">
					{contactPage.bookingLead}{' '}
					<Link
						href={routes.booking}
						onClick={onClose}
						className="inline-block py-2 font-medium text-ink underline underline-offset-4"
						data-testid="message-booking"
					>
						{contactPage.bookingLabel}
					</Link>
				</p>
			) : null}
			<ContactForm contactContext={contactContext} />
		</Sheet>
	);
}
