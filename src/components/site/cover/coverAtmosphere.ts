export type CoverAtmosphere = 'dawn' | 'night';

export interface AtmosphereToggleCopy {
	label: string;
	hint: string;
	ariaLabel: string;
}

/**
 * Shared labels for every Dawn/Night toggle. The visible label names the mode it switches to in
 * plain words, so a first-time visitor knows what the button does; the poetic names stay in the
 * tooltip.
 */
export function atmosphereToggleCopy(atmosphere: CoverAtmosphere): AtmosphereToggleCopy {
	if (atmosphere === 'night') {
		return {
			label: 'Giao diện sáng',
			hint: 'Chuyển sang giao diện sáng (Đón nắng sớm)',
			ariaLabel: 'Chuyển sang giao diện sáng',
		};
	}
	return {
		label: 'Giao diện tối',
		hint: 'Chuyển sang giao diện tối (Đón đêm sao)',
		ariaLabel: 'Chuyển sang giao diện tối',
	};
}

export interface BloomOrigin {
	/** Viewport coordinates (for full-screen View Transition bloom). */
	clientX: number;
	clientY: number;
	/** Normalized 0..1 plate coordinates (for SVG fallback & canvas frontier). */
	plateX: number;
	plateY: number;
}

type ViewTransitionLike = {
	finished: Promise<void>;
	skipTransition?: () => void;
};

type ViewTransitionDocument = Document & {
	startViewTransition?: (update: () => void) => ViewTransitionLike;
};

let activeBloomToken = 0;
let activeViewTransition: ViewTransitionLike | null = null;

/**
 * Interruptible full-viewport atmosphere transition shared by the public pages.
 * Rapid clicks cancel any in-flight View Transition and stamp a monotonic token so
 * stale `.finally()` handlers never strip `.cover-blooming` mid-bloom or drop clicks.
 */
export function runAtmosphereViewTransition(options: {
	clientX: number;
	clientY: number;
	reduced: boolean;
	commit: (usingViewTransition: boolean) => void;
	onFinish?: () => void;
}): void {
	const { clientX, clientY, reduced, commit, onFinish } = options;
	const root = document.documentElement;
	const doc = document as ViewTransitionDocument;

	activeBloomToken += 1;
	const token = activeBloomToken;

	if (activeViewTransition) {
		try {
			activeViewTransition.skipTransition?.();
		} catch {
			// Ignore already-finished transition errors.
		}
		activeViewTransition = null;
	}

	const canViewTransition = !reduced && typeof doc.startViewTransition === 'function';
	if (!canViewTransition) {
		root.classList.remove('cover-blooming');
		commit(false);
		onFinish?.();
		return;
	}

	const vw = window.innerWidth;
	const vh = window.innerHeight;
	const maxCorner = Math.max(
		Math.hypot(clientX, clientY),
		Math.hypot(vw - clientX, clientY),
		Math.hypot(clientX, vh - clientY),
		Math.hypot(vw - clientX, vh - clientY),
	);
	// Precompute concrete pixel lengths for every registered @property lobe so Blink/WebKit
	// smoothly interpolate all four mist layers past every viewport corner without end pop.
	const max1 = Math.ceil(maxCorner + 560);
	const max2 = Math.ceil(maxCorner + Math.hypot(vw * 0.18, vh * 0.12) + 520);
	const max3 = Math.ceil(maxCorner + Math.hypot(vw * 0.15, vh * 0.16) + 500);
	const sweepMax = Math.ceil(Math.hypot(vw, vh) + 680);

	root.style.setProperty('--cover-bloom-x', `${Math.round(clientX)}px`);
	root.style.setProperty('--cover-bloom-y', `${Math.round(clientY)}px`);
	root.style.setProperty('--cover-bloom-r1-a', `${Math.round(max1 * 0.24)}px`);
	root.style.setProperty('--cover-bloom-r1-b', `${Math.round(max1 * 0.62)}px`);
	root.style.setProperty('--cover-bloom-r1-end', `${max1}px`);
	root.style.setProperty('--cover-bloom-r2-b', `${Math.round(max2 * 0.46)}px`);
	root.style.setProperty('--cover-bloom-r2-end', `${max2}px`);
	root.style.setProperty('--cover-bloom-r3-b', `${Math.round(max3 * 0.68)}px`);
	root.style.setProperty('--cover-bloom-r3-end', `${max3}px`);
	root.style.setProperty('--cover-bloom-sweep-b', `${Math.round(sweepMax * 0.44)}px`);
	root.style.setProperty('--cover-bloom-sweep-end', `${sweepMax}px`);
	root.classList.add('cover-blooming');

	try {
		const transition = doc.startViewTransition!(() => {
			commit(true);
		});
		activeViewTransition = transition;
		transition.finished
			.catch(() => undefined)
			.finally(() => {
				if (activeBloomToken !== token) return;
				activeViewTransition = null;
				root.classList.remove('cover-blooming');
				onFinish?.();
			});
	} catch {
		if (activeBloomToken !== token) return;
		activeViewTransition = null;
		root.classList.remove('cover-blooming');
		commit(false);
		onFinish?.();
	}
}

export const COVER_ATMOSPHERE_STORAGE_KEY = 'dk-cover-atmosphere-v1';

/**
 * Synchronous pre-paint bootstrap shared by the public pages so evening visitors
 * open straight into Night indigo at 0ms (no Dawn flash). Without JS, SSR stays warm Dawn paper.
 */
export const COVER_ATMOSPHERE_BOOTSTRAP_SCRIPT = `(()=>{try{var p=new URLSearchParams(location.search).get('mode');var s=sessionStorage.getItem('${COVER_ATMOSPHERE_STORAGE_KEY}');var h=new Date().getHours();var m=p==='dawn'||p==='night'?p:s==='dawn'||s==='night'?s:(h>=6&&h<18?'dawn':'night');document.documentElement.dataset.coverAtmosphere=m;}catch(e){}})();`;

/** Hours 06:00–17:59 open in warm Dawn paper; 18:00–05:59 open in serene Night indigo. */
export function resolveTimeAtmosphere(date: Date = new Date()): CoverAtmosphere {
	const hour = date.getHours();
	return hour >= 6 && hour < 18 ? 'dawn' : 'night';
}

export function parseAtmosphereParam(value: string | null | undefined): CoverAtmosphere | null {
	if (value === 'dawn' || value === 'night') return value;
	return null;
}

export function readStoredAtmosphere(): CoverAtmosphere | null {
	if (typeof window === 'undefined') return null;
	try {
		return parseAtmosphereParam(window.sessionStorage.getItem(COVER_ATMOSPHERE_STORAGE_KEY));
	} catch {
		return null;
	}
}

export function writeStoredAtmosphere(atmosphere: CoverAtmosphere): void {
	if (typeof window === 'undefined') return;
	try {
		window.sessionStorage.setItem(COVER_ATMOSPHERE_STORAGE_KEY, atmosphere);
	} catch {
		// Private browsing or blocked storage leaves the cover fully usable.
	}
}

export function readInitialClientAtmosphere(): CoverAtmosphere {
	if (typeof window === 'undefined') return 'dawn';
	const fromDataset = parseAtmosphereParam(document.documentElement.dataset.coverAtmosphere);
	if (fromDataset) return fromDataset;
	const params = new URLSearchParams(window.location.search);
	return (
		parseAtmosphereParam(params.get('mode')) ?? readStoredAtmosphere() ?? resolveTimeAtmosphere()
	);
}
