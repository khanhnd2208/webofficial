import { assertProductionEnvironment } from './lib/startupEnv';

export async function register(): Promise<void> {
	assertProductionEnvironment();
	// The server has no job runner, so the app itself retries booking mail that did not go out.
	if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.NODE_ENV === 'production') {
		const { startBookingMailSweep } = await import('./features/booking/services/mailSweep');
		startBookingMailSweep();
	}
}
