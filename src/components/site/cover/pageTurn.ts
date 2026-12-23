/** Turns one sheet of the cover notebook over the spine. Pure DOM and WebGL: React never sees it. */
import { CHAPTERS, type Chapter } from './notebookAddress';
import { cssUrl, loadBitmap, printInk } from './inkPrint';
import { DAY_LIGHT } from './notebookLight';
import { PaperRenderer, type Box, type Stage, type Weather } from './paperRenderer';
import { PaperSheet, SEGMENTS, type Point } from './paperSheet';
import { handAt, PointerHand } from './turningHand';

/** Narrow or portrait screens show one page; keep in step with `notebook.css`. */
const SINGLE_PAGE_QUERY = '(max-width: 1000px), (orientation: portrait)';
const MAX_PIXELS = 3.4e6;
/** The sheet counts as landed when nothing of it is higher than this (metres). */
const LANDED_M = 0.0012;
/** Never keep a visitor waiting for paper longer than this. */
const LONGEST_S = 2.4;

export const isSinglePage = () => window.matchMedia(SINGLE_PAGE_QUERY).matches;

/** Where the notebook lies open. `leaf` matters only while a single page shows. */
export interface Place {
	chapter: Chapter;
	leaf: 0 | 1;
}

/** The page at the other side of a turn. A cover always occupies just one stop. */
export function adjacentPage(current: Place, edge: 1 | -1, single: boolean): Place | null {
	if (single && current.chapter !== 'cover' && current.leaf === (edge === 1 ? 0 : 1))
		return { chapter: current.chapter, leaf: edge === 1 ? 1 : 0 };
	const chapter = CHAPTERS[CHAPTERS.indexOf(current.chapter) + edge];
	if (!chapter) return null;
	return { chapter, leaf: single && edge === -1 && chapter !== 'cover' ? 1 : 0 };
}

/** The piece of paper that has to turn, and what it uncovers. */
export interface Sheet {
	/** Lies on the right before a turn forwards (1), on the left before one back (-1). */
	from: 1 | -1;
	/** Printed on the side that faces up on the right, and on its reverse if that can be seen. */
	front: HTMLElement[];
	back: HTMLElement[] | null;
	under: HTMLElement[];
}

/** Null when both places are on the same open spread, or a page is not there yet. */
export function sheetBetween(scene: HTMLElement, at: Place, to: Place): Sheet | null {
	const single = isSinglePage();
	const order = ({ chapter, leaf }: Place) => CHAPTERS.indexOf(chapter) * 2 + (single ? leaf : 0);
	const from = order(to) > order(at) ? 1 : -1;
	if (order(to) === order(at)) return null;
	const [upper, lower] = from === 1 ? [at, to] : [to, at];
	const pages = ({ chapter }: Place) => [
		...scene.querySelectorAll<HTMLElement>(`[data-spread='${chapter}'] > .notebook-page`),
	];
	const [above, below] = [pages(upper), pages(lower)];
	if (above.length !== 2 || below.length !== 2) return null;
	if (!single) return { from, front: [above[1]], back: [below[0]], under: [above[0], below[1]] };
	// On one page the cover's words and drawing share the sheet; a chapter's two pages do not.
	const shown = (place: Place, both: HTMLElement[]) =>
		place.chapter === 'cover' ? both : [both[place.leaf]];
	return { from, front: shown(upper, above), back: null, under: shown(lower, below) };
}

const boxWithin = (el: Element, scene: DOMRect): Box => {
	const { left, top, width, height } = el.getBoundingClientRect();
	return { left: left - scene.left, top: top - scene.top, width, height };
};

function crop(style: CSSStyleDeclaration, box: Box, picture: ImageBitmap): Box {
	if (!style.backgroundSize.startsWith('auto')) return { left: 0, top: 0, width: 1, height: 1 };
	// `auto 100%`: full height, placed sideways by the percentage in background-position.
	const width = (box.height * picture.width) / picture.height / box.width;
	const along = parseFloat(style.backgroundPositionX) / 100;
	return { left: (1 - width) * along, top: 0, width, height: 1 };
}

/**
 * The drawing kit, set up ahead of time: shaders compiled, pictures decoded. Null where the browser
 * has no WebGL 2.
 */
export class Press {
	private readonly pictures = new Map<string, Promise<ImageBitmap>>();

	private constructor(readonly renderer: PaperRenderer) {}

	static open(scene: HTMLElement): Press | null {
		try {
			const press = new Press(new PaperRenderer(document.createElement('canvas'), SEGMENTS));
			for (const url of Object.values(pictureUrls(scene) ?? {}))
				press.picture(url).catch(() => undefined);
			return press;
		} catch {
			return null;
		}
	}

	picture(url: string): Promise<ImageBitmap> {
		let picture = this.pictures.get(url);
		if (!picture) {
			picture = loadBitmap(url);
			this.pictures.set(url, picture);
			picture.catch(() => this.pictures.delete(url));
		}
		return picture;
	}

	close() {
		this.renderer.dispose();
		for (const picture of this.pictures.values()) {
			picture.then((bitmap) => bitmap.close()).catch(() => undefined);
		}
		this.pictures.clear();
	}
}

function pictureUrls(scene: HTMLElement) {
	const [paper, bars, leaves] = [
		scene.querySelector('.notebook-desk'),
		scene.querySelector('.notebook-bars'),
		scene.querySelector('.notebook-leaves'),
	].map((el) => el && cssUrl(getComputedStyle(el).backgroundImage));
	return paper && bars && leaves ? { paper, bars, leaves } : null;
}

async function readStage(scene: HTMLElement, sheet: Sheet, press: Press): Promise<Stage | null> {
	const pane = scene.querySelector<HTMLElement>('.notebook-light');
	const desk = scene.querySelector('.notebook-desk');
	const bars = pane?.querySelector('.notebook-bars');
	const urls = pictureUrls(scene);
	const right = scene.querySelector('.notebook-page-right');
	if (!right || !pane || !desk || !bars || !urls) return null;

	const at = scene.getBoundingClientRect();
	const page = boxWithin(right, at);
	const frame = boxWithin(scene.parentElement ?? scene, at);
	const eye = getComputedStyle(scene);
	const [eyeX, eyeY] = eye.perspectiveOrigin.split(' ').map(parseFloat);
	const paneBox = boxWithin(pane, at);
	// Printed at twice the screen, so the words stay sharp when the page comes closer to the eye.
	const scale = Math.min(
		Math.max(window.devicePixelRatio || 1, 2),
		Math.sqrt(9e6 / (page.width * page.height)),
	);
	const [paper, window_, leaves_, front, back] = await Promise.all([
		press.picture(urls.paper),
		press.picture(urls.bars),
		press.picture(urls.leaves),
		printInk(sheet.front, page.width, page.height, scale),
		sheet.back && printInk(sheet.back, page.width, page.height, scale),
	]);
	return {
		page,
		view: frame,
		eye: { x: eyeX, y: eyeY, distance: parseFloat(eye.perspective) },
		photo: boxWithin(desk, at),
		paper,
		front,
		back,
		light: DAY_LIGHT,
		pane: {
			box: paneBox,
			crop: crop(getComputedStyle(bars), paneBox, window_),
			window: window_,
			leaves: leaves_,
		},
	};
}

/** Reads the window as it is now, so the leaves on the lifted page keep swinging with the rest. */
function readWeather(pane: HTMLElement, box: Box): Weather {
	const leaves = pane.querySelector<HTMLElement>('.notebook-leaves');
	const beam = pane.querySelector<HTMLElement>('.notebook-beam');
	const shade =
		Number(getComputedStyle(pane).opacity) * (beam ? Number(getComputedStyle(beam).opacity) : 1);
	const sway = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
	const style = leaves && getComputedStyle(leaves);
	if (style && style.transform !== 'none') {
		const [ox, oy] = style.transformOrigin.split(' ').map(parseFloat);
		const back = new DOMMatrix()
			.translate(ox, oy)
			.multiply(new DOMMatrix(style.transform))
			.translate(-ox, -oy);
		const { a, b, c, d, e, f } = back.inverse();
		const ratio = box.height / box.width;
		sway.set([a, b / ratio, 0, c * ratio, d, 0, e / box.width, f / box.height, 1]);
	}
	return { sway, shade };
}

/** One page, lifted off the notebook and ready to move. */
export class LiftedPage {
	private readonly sheet: PaperSheet;
	private frame = 0;
	private last: number | undefined;
	private hand: (time: number) => Point | null = () => null;
	private pointer: PointerHand | null = null;
	private grip = 1;
	private started = 0;
	private settle: ((over: boolean) => void) | null = null;

	private constructor(
		private readonly scene: HTMLElement,
		private readonly stage: Stage,
		private readonly renderer: PaperRenderer,
		private readonly pane: HTMLElement,
		private readonly from: Sheet['from'],
	) {
		this.sheet = new PaperSheet(from);
	}

	/** Null when a picture is missing: just move on then. */
	static async from(scene: HTMLElement, sheet: Sheet, press: Press): Promise<LiftedPage | null> {
		const leaf = scene.querySelector<HTMLElement>('.notebook-leaf');
		const pane = scene.querySelector<HTMLElement>('.notebook-light');
		const stage = await readStage(scene, sheet, press).catch(() => null);
		if (!leaf || !pane || !stage) return null;
		const { renderer } = press;
		const { canvas } = renderer;
		const { view } = stage;
		const density = Math.min(
			window.devicePixelRatio || 1,
			2,
			Math.sqrt(MAX_PIXELS / (view.width * view.height)),
		);
		canvas.width = Math.round(view.width * density);
		canvas.height = Math.round(view.height * density);
		canvas.style.cssText = `left:${view.left}px;top:${view.top}px;width:${view.width}px;height:${view.height}px`;
		const page = new LiftedPage(scene, stage, renderer, pane, sheet.from);
		renderer.load(stage);
		page.draw();
		renderer.finish();
		leaf.replaceChildren(canvas);
		for (const el of scene.querySelectorAll<HTMLElement>('.notebook-page'))
			el.dataset.still = sheet.under.includes(el) ? 'shown' : 'hidden';
		scene.dataset.pencil = 'rolled';
		return page;
	}

	private draw() {
		this.renderer.draw(this.sheet, readWeather(this.pane, this.stage.pane.box));
	}

	/** Resolves once the page lies still: true when it went over, false when it fell back. */
	private run(): Promise<boolean> {
		return new Promise((resolve) => {
			this.settle = resolve;
			this.started = this.sheet.time;
			this.last = undefined;
			cancelAnimationFrame(this.frame);
			this.frame = requestAnimationFrame(this.step);
		});
	}

	private readonly step = (now: number) => {
		const { sheet } = this;
		sheet.advance((now - (this.last ?? now)) / 1000, this.hand, this.grip);
		this.last = now;
		this.draw();
		const free = this.hand(sheet.time) === null;
		const late = !this.pointer && sheet.time - this.started > LONGEST_S;
		if ((free && sheet.lift < LANDED_M) || late) this.settle?.(sheet.side * this.from < 0);
		else this.frame = requestAnimationFrame(this.step);
	};

	/** The notebook turns its own page. */
	turn() {
		this.carryOver();
		return this.run();
	}

	/** Turns the page from where it is, also when a visitor who held it only meant to click. */
	carryOver() {
		const start = this.sheet.time;
		this.pointer = null;
		this.started = start;
		this.hand = (time) => {
			const at = handAt(time - start, this.sheet.width);
			return at && { x: at.x * this.from, z: at.z };
		};
	}

	/** A visitor holds the edge of the page at this height on screen. */
	hold(clientY: number) {
		const box = this.scene.getBoundingClientRect();
		const { page } = this.stage;
		this.grip = Math.min(1, Math.max(0, (clientY - box.top - page.top) / page.height));
		const pointer = new PointerHand(this.sheet.width, this.from);
		this.pointer = pointer;
		this.hand = (time) => pointer.at(time);
		return this.run();
	}

	follow(clientX: number) {
		if (!this.pointer) return;
		const box = this.scene.getBoundingClientRect();
		const { page } = this.stage;
		const along = (clientX - box.left - page.left) / page.width;
		// On one sheet the spine is off-screen. Map the full turn to the visible paper.
		this.pointer.target = this.stage.back ? along : 2 * along - 1;
	}

	/** Lets go. Momentum and weight decide which way it falls. */
	release(commit?: boolean) {
		const finger = this.pointer;
		this.pointer = null;
		this.started = this.sheet.time;
		if (finger && commit !== undefined) {
			finger.target = commit ? -this.from : this.from;
			this.hand = (time) => (time - this.started < 0.18 ? finger.at(time) : null);
		} else this.hand = () => null;
	}

	/** Hands over to the real page underneath. */
	remove() {
		cancelAnimationFrame(this.frame);
		this.renderer.canvas.remove();
		for (const el of this.scene.querySelectorAll<HTMLElement>('.notebook-page'))
			delete el.dataset.still;
	}
}
