import 'server-only';

import { deliverDueMailQuietly } from './mailSender';

const SWEEP_MS = 60_000;

const globalForSweep = globalThis as { __bookingMailSweep?: NodeJS.Timeout };

/** Retries, and mail left behind by a restart. New mail is sent right after the change it reports. */
export function startBookingMailSweep(): void {
	if (globalForSweep.__bookingMailSweep) return;
	let running = false;
	globalForSweep.__bookingMailSweep = setInterval(() => {
		if (running) return;
		running = true;
		void deliverDueMailQuietly().finally(() => {
			running = false;
		});
	}, SWEEP_MS);
	globalForSweep.__bookingMailSweep.unref();
}
