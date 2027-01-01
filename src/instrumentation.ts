import { assertProductionEnvironment } from './lib/startupEnv';

export async function register(): Promise<void> {
	assertProductionEnvironment();
}
