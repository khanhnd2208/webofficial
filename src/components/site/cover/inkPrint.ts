/** Prints part of the notebook onto a canvas, so the words can bend with the paper. */

const images = new Map<string, Promise<HTMLImageElement>>();

/** Loads and decodes once; the browser cache already holds everything the page shows. */
export function loadImage(url: string): Promise<HTMLImageElement> {
	const known = images.get(url);
	if (known) return known;
	const image = new Image();
	image.src = url;
	const loading = image.decode().then(() => image);
	images.set(url, loading);
	loading.catch(() => images.delete(url));
	return loading;
}

/** A picture ready for the graphics card, decoded away from the main thread. */
export async function loadBitmap(url: string): Promise<ImageBitmap> {
	const response = await fetch(url);
	if (!response.ok) throw new Error(`No picture at ${url}`);
	return createImageBitmap(await response.blob(), { premultiplyAlpha: 'premultiply' });
}

export const cssUrl = (value: string) => /url\(["']?([^"')]+)["']?\)/.exec(value)?.[1] ?? null;

const maskUrl = (style: CSSStyleDeclaration) =>
	cssUrl(style.maskImage || style.getPropertyValue('-webkit-mask-image'));

type Context = CanvasRenderingContext2D;

interface Placed {
	x: number;
	y: number;
	width: number;
	height: number;
	/** Radians, about the centre. */
	turn: number;
}

/** An element's own box and tilt, recovered from its (axis-aligned) rectangle on screen. */
function placed(el: HTMLElement, origin: DOMRect): Placed {
	let turn = 0;
	for (
		let at: HTMLElement | null = el;
		at && !at.classList.contains('notebook-page');
		at = at.parentElement
	) {
		const { transform } = getComputedStyle(at);
		if (transform !== 'none') {
			const matrix = new DOMMatrix(transform);
			turn += Math.atan2(matrix.b, matrix.a);
		}
	}
	const box = el.getBoundingClientRect();
	const width = el.offsetWidth;
	const height = el.offsetHeight;
	return {
		x: box.left + box.width / 2 - width / 2 - origin.left,
		y: box.top + box.height / 2 - height / 2 - origin.top,
		width,
		height,
		turn,
	};
}

/** Strokes are masks: draw the shape, then flood it with the pen's colour. */
function drawStrokes(
	ctx: Context,
	image: HTMLImageElement,
	colour: string,
	at: Placed,
	scale: number,
) {
	const stamp = document.createElement('canvas');
	stamp.width = Math.max(1, Math.round(at.width * scale));
	stamp.height = Math.max(1, Math.round(at.height * scale));
	const pen = stamp.getContext('2d');
	if (!pen) return;
	pen.drawImage(image, 0, 0, stamp.width, stamp.height);
	pen.globalCompositeOperation = 'source-in';
	pen.fillStyle = colour;
	pen.fillRect(0, 0, stamp.width, stamp.height);
	ctx.save();
	ctx.translate(at.x + at.width / 2, at.y + at.height / 2);
	ctx.rotate(at.turn);
	ctx.drawImage(stamp, -at.width / 2, -at.height / 2, at.width, at.height);
	ctx.restore();
}

/** Word by word, each fitted to the box the browser gave it, so kerning and wrapping match. */
function drawText(ctx: Context, node: Text, origin: DOMRect) {
	const parent = node.parentElement;
	if (!parent) return;
	const style = getComputedStyle(parent);
	ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
	ctx.fillStyle = style.color;
	ctx.textBaseline = 'alphabetic';
	if ('letterSpacing' in ctx)
		ctx.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
	const range = document.createRange();
	for (const match of node.data.matchAll(/\S+/g)) {
		range.setStart(node, match.index);
		range.setEnd(node, match.index + match[0].length);
		const box = range.getBoundingClientRect();
		if (!box.width) continue;
		const metrics = ctx.measureText(match[0]);
		const ascent = metrics.fontBoundingBoxAscent;
		const baseline = box.top + (box.height * ascent) / (ascent + metrics.fontBoundingBoxDescent);
		ctx.save();
		ctx.translate(box.left - origin.left, baseline - origin.top);
		ctx.scale(box.width / metrics.width, 1);
		ctx.fillText(match[0], 0, 0);
		ctx.restore();
	}
	if (style.textDecorationLine !== 'underline') return;
	range.selectNodeContents(node);
	const line = range.getBoundingClientRect();
	const size = parseFloat(style.fontSize);
	ctx.fillStyle = style.textDecorationColor;
	ctx.fillRect(
		line.left - origin.left,
		line.top - origin.top + size * 1.32,
		line.width,
		Math.max(1, size / 18),
	);
}

function drawLeader(ctx: Context, el: HTMLElement, style: CSSStyleDeclaration, origin: DOMRect) {
	const box = el.getBoundingClientRect();
	const size = parseFloat(style.borderBottomWidth);
	ctx.save();
	ctx.strokeStyle = style.borderBottomColor;
	ctx.lineWidth = size;
	ctx.setLineDash([size, size]);
	ctx.beginPath();
	ctx.moveTo(box.left - origin.left, box.bottom - origin.top - size / 2);
	ctx.lineTo(box.right - origin.left, box.bottom - origin.top - size / 2);
	ctx.stroke();
	ctx.restore();
}

/** Prints `pages` (stacked on the same sheet) at `scale` pixels per CSS pixel. */
export async function printInk(pages: HTMLElement[], width: number, height: number, scale: number) {
	const canvas = document.createElement('canvas');
	canvas.width = Math.round(width * scale);
	canvas.height = Math.round(height * scale);
	const ctx = canvas.getContext('2d');
	if (!ctx) return canvas;
	ctx.scale(canvas.width / width, canvas.height / height);

	for (const page of pages) {
		const origin = page.getBoundingClientRect();
		const strokes: Promise<() => void>[] = [];
		// A spread nobody has opened yet has no handwriting on it.
		const unwritten = page.closest('[data-ink="blank"]') !== null;
		const stroke = (url: string, colour: string, at: Placed) =>
			!unwritten &&
			strokes.push(
				loadImage(url).then((image) => () => drawStrokes(ctx, image, colour, at, scale)),
			);

		const walker = document.createTreeWalker(page, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			if (node instanceof Text) {
				if (!node.parentElement?.closest('.sr-only')) drawText(ctx, node, origin);
				continue;
			}
			if (!(node instanceof HTMLElement)) continue;
			const style = getComputedStyle(node);
			const mask = maskUrl(style);
			if (mask) stroke(mask, style.backgroundColor, placed(node, origin));
			if (node instanceof HTMLImageElement && node.complete && node.naturalWidth) {
				const at = placed(node, origin);
				ctx.drawImage(node, at.x, at.y, at.width, at.height);
			}
			if (style.borderBottomStyle === 'dotted') drawLeader(ctx, node, style, origin);
			const after = getComputedStyle(node, '::after');
			const underline = after.content === 'none' ? null : maskUrl(after);
			if (underline) {
				const box = node.getBoundingClientRect();
				const h = parseFloat(after.height);
				stroke(underline, after.backgroundColor, {
					x: box.left - origin.left + parseFloat(after.left),
					y: box.bottom - origin.top - parseFloat(after.bottom) - h,
					width: parseFloat(after.width),
					height: h,
					turn: 0,
				});
			}
		}
		for (const draw of await Promise.all(strokes)) draw();
	}
	return canvas;
}
