import type { LightRig } from './notebookLight';
import { shadowSlope } from './notebookLight';
import type { PaperSheet } from './paperSheet';
import {
	FILM_FRAGMENT,
	FILM_VERTEX,
	HEIGHT_FRAGMENT,
	HEIGHT_VERTEX,
	SHEET_FRAGMENT,
	SHEET_VERTEX,
} from './paperShaders';

export interface Box {
	left: number;
	top: number;
	width: number;
	height: number;
}

/** Everything about the scene that does not change while the page is in the air. */
export interface Stage {
	/** The page before it is lifted: its left side is the spine. */
	page: Box;
	/** The part of the scene the canvas covers. */
	view: Box;
	eye: { x: number; y: number; distance: number };
	/** Where the photograph of the paper lies, and the picture itself. */
	photo: Box;
	paper: TexImageSource;
	/** Printed on the right-hand side and, when it has one, on the reverse. */
	front: TexImageSource;
	back: TexImageSource | null;
	light: LightRig;
	/** The window-light layer and the crop of its two pictures. */
	pane: { box: Box; crop: Box; window: TexImageSource; leaves: TexImageSource };
}

/** What the window is doing this very moment. */
export interface Weather {
	/** Column-major 3×3: from a point on the window-light layer to the same point of the leaves. */
	sway: Float32Array;
	shade: number;
}

const ROWS = 10;
const FIELD_SIZE = 1024;

type Uniforms = Record<string, WebGLUniformLocation | null>;
interface Program {
	program: WebGLProgram;
	at: Uniforms;
}

function build(gl: WebGL2RenderingContext, vertex: string, fragment: string): Program {
	const program = gl.createProgram();
	for (const [type, source] of [
		[gl.VERTEX_SHADER, vertex],
		[gl.FRAGMENT_SHADER, fragment],
	] as const) {
		const shader = gl.createShader(type);
		if (!shader) throw new Error('No shader');
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		gl.attachShader(program, shader);
	}
	gl.linkProgram(program);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
		const logs = (gl.getAttachedShaders(program) ?? [])
			.map((s) => gl.getShaderInfoLog(s))
			.join('\n');
		throw new Error(`Page shader: ${gl.getProgramInfoLog(program)} ${logs}`);
	}
	const at: Uniforms = {};
	const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
	for (let i = 0; i < count; i += 1) {
		const name = gl.getActiveUniform(program, i)?.name;
		if (name) at[name] = gl.getUniformLocation(program, name);
	}
	return { program, at };
}

/**
 * Draws the sheet, the light on it and the shadow it throws. Making one compiles the shaders, which
 * is the slow part, so the cover makes it while the visitor is still reading; `load` then only has
 * to upload the pictures.
 */
export class PaperRenderer {
	private readonly gl: WebGL2RenderingContext;
	private readonly height: Program;
	private readonly sheet: Program;
	private readonly film: Program;
	private readonly vertices: Float32Array;
	private readonly buffer: WebGLBuffer;
	private readonly indexCount: number;
	private readonly fields: { frame: WebGLFramebuffer; texture: WebGLTexture }[] = [];
	private pictures: WebGLTexture[] = [];
	private field: Box = { left: 0, top: 0, width: 1, height: 1 };
	private ceiling = 1;
	private stage: Stage | null = null;

	constructor(
		readonly canvas: HTMLCanvasElement,
		private readonly columns: number,
	) {
		const gl = canvas.getContext('webgl2', {
			// Drawn without a graphics card the page would crawl: better to open the door at once.
			failIfMajorPerformanceCaveat: true,
			alpha: true,
			antialias: true,
			premultipliedAlpha: true,
		});
		if (!gl) throw new Error('WebGL 2 is not available');
		this.gl = gl;
		this.height = build(gl, HEIGHT_VERTEX, HEIGHT_FRAGMENT);
		this.sheet = build(gl, SHEET_VERTEX, SHEET_FRAGMENT);
		this.film = build(gl, FILM_VERTEX, FILM_FRAGMENT);

		this.vertices = new Float32Array((columns + 1) * (ROWS + 1) * 8);
		const indices: number[] = [];
		for (let j = 0; j < ROWS; j += 1) {
			for (let i = 0; i < columns; i += 1) {
				const a = j * (columns + 1) + i;
				const b = a + columns + 1;
				// Wound so the printed right-hand side is the front face on screen.
				indices.push(a, b, a + 1, a + 1, b, b + 1);
			}
		}
		this.indexCount = indices.length;
		gl.bindVertexArray(gl.createVertexArray());
		this.buffer = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
		gl.bufferData(gl.ARRAY_BUFFER, this.vertices.byteLength, gl.DYNAMIC_DRAW);
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
		gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
		for (const [slot, size, offset] of [
			[0, 3, 0],
			[1, 3, 12],
			[2, 2, 24],
		]) {
			gl.enableVertexAttribArray(slot);
			gl.vertexAttribPointer(slot, size, gl.FLOAT, false, 32, offset);
		}

		for (let i = 0; i < 2; i += 1) this.fields.push(this.heightField());
	}

	/** Uploads one scene's pictures and measures; call before the first `draw`. */
	load(stage: Stage) {
		this.stage = stage;
		const { page } = stage;
		this.ceiling = page.width * 1.1;
		// Shadows can run about one and a half pages past the notebook.
		this.field = {
			left: page.left - page.width * 1.9,
			top: page.top - page.height * 0.7,
			width: page.width * 3.8,
			height: page.height * 2.4,
		};

		this.pictures.forEach((texture) => this.gl.deleteTexture(texture));
		const { paper, front, back, pane } = stage;
		this.pictures = [paper, front, back, pane.window, pane.leaves].map((picture) =>
			this.picture(picture, picture === front || picture === back),
		);
	}

	private heightField() {
		const { gl } = this;
		const texture = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, FIELD_SIZE, FIELD_SIZE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
		const frame = gl.createFramebuffer();
		gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
		const depth = gl.createRenderbuffer();
		gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
		gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, FIELD_SIZE, FIELD_SIZE);
		gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
		return { frame, texture };
	}

	private picture(source: TexImageSource | null, blurs: boolean) {
		const { gl } = this;
		const texture = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
		if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
		else
			gl.texImage2D(
				gl.TEXTURE_2D,
				0,
				gl.RGBA,
				1,
				1,
				0,
				gl.RGBA,
				gl.UNSIGNED_BYTE,
				new Uint8Array(4),
			);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		gl.texParameteri(
			gl.TEXTURE_2D,
			gl.TEXTURE_MIN_FILTER,
			blurs ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR,
		);
		if (blurs) gl.generateMipmap(gl.TEXTURE_2D);
		return texture;
	}

	/** Straight rulings between the head and foot chains; normals from the surface itself. */
	private shape(sheet: PaperSheet, page: Box) {
		const { vertices, columns } = this;
		const metres = page.width / sheet.width;
		const n = columns;
		let o = 0;
		for (let j = 0; j <= ROWS; j += 1) {
			const v = j / ROWS;
			const mix = (a: Float64Array, b: Float64Array, i: number) => a[i] + (b[i] - a[i]) * v;
			for (let i = 0; i <= n; i += 1) {
				const { head, foot } = sheet;
				const before = Math.max(0, i - 1);
				const after = Math.min(n, i + 1);
				const ux = mix(head.x, foot.x, after) - mix(head.x, foot.x, before);
				const uz = mix(head.z, foot.z, after) - mix(head.z, foot.z, before);
				const wx = foot.x[i] - head.x[i];
				const wy = page.height / metres;
				const wz = foot.z[i] - head.z[i];
				// (ux, 0, uz) × (wx, wy, wz)
				const nx = -uz * wy;
				const ny = uz * wx - ux * wz;
				const nz = ux * wy;
				const length = Math.hypot(nx, ny, nz) || 1;
				vertices[o] = page.left + mix(head.x, foot.x, i) * metres;
				vertices[o + 1] = page.top + v * page.height;
				vertices[o + 2] = mix(head.z, foot.z, i) * metres;
				vertices[o + 3] = nx / length;
				vertices[o + 4] = ny / length;
				vertices[o + 5] = nz / length;
				vertices[o + 6] = i / n;
				vertices[o + 7] = v;
				o += 8;
			}
		}
	}

	private light({ at }: Program, stage: Stage, { sway, shade }: Weather) {
		const { gl, field, ceiling } = this;
		const { light, pane } = stage;
		gl.uniform2f(at.uSlope, ...shadowSlope(light));
		gl.uniform4f(at.uField, field.left, field.top, field.width, field.height);
		gl.uniform1f(at.uCeiling, ceiling);
		gl.uniform1f(at.uLightSize, light.size);
		gl.uniform3f(at.uToward, ...light.toward);
		gl.uniform3f(at.uDirect, ...light.direct);
		gl.uniform3f(at.uAmbient, ...light.ambient);
		gl.uniform4f(at.uPane, pane.box.left, pane.box.top, pane.box.width, pane.box.height);
		gl.uniform4f(at.uPaneCrop, pane.crop.left, pane.crop.top, pane.crop.width, pane.crop.height);
		gl.uniformMatrix3fv(at.uSway, false, sway);
		gl.uniform1f(at.uShade, shade);
		const textures: [string, WebGLTexture][] = [
			['uSunward', this.fields[0].texture],
			['uAbove', this.fields[1].texture],
			['uPaper', this.pictures[0]],
			['uFront', this.pictures[1]],
			['uBack', this.pictures[2]],
			['uWindow', this.pictures[3]],
			['uLeaves', this.pictures[4]],
		];
		textures.forEach(([name, texture], unit) => {
			if (!at[name]) return;
			gl.activeTexture(gl.TEXTURE0 + unit);
			gl.bindTexture(gl.TEXTURE_2D, texture);
			gl.uniform1i(at[name], unit);
		});
	}

	draw(sheet: PaperSheet, weather: Weather) {
		const { gl, stage, field, ceiling } = this;
		if (!stage) return;
		const { page, view, eye, photo, light } = stage;
		this.shape(sheet, page);
		gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
		gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.vertices);
		gl.enable(gl.DEPTH_TEST);
		gl.disable(gl.BLEND);

		gl.useProgram(this.height.program);
		gl.viewport(0, 0, FIELD_SIZE, FIELD_SIZE);
		gl.uniform4f(this.height.at.uField, field.left, field.top, field.width, field.height);
		gl.uniform1f(this.height.at.uCeiling, ceiling);
		[shadowSlope(light), [0, 0]].forEach(([x, y], i) => {
			gl.bindFramebuffer(gl.FRAMEBUFFER, this.fields[i].frame);
			gl.clearColor(0, 0, 0, 0);
			gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
			gl.uniform2f(this.height.at.uSlope, x, y);
			gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0);
		});

		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		gl.viewport(0, 0, this.canvas.width, this.canvas.height);
		gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

		gl.useProgram(this.film.program);
		this.light(this.film, stage, weather);
		gl.uniform4f(this.film.at.uView, view.left, view.top, view.width, view.height);
		const spread = stage.back ? page.width : 0;
		gl.uniform4f(
			this.film.at.uBook,
			page.left - spread,
			page.top,
			page.width + spread,
			page.height,
		);
		this.fence(stage);
		gl.depthMask(false);
		gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
		gl.depthMask(true);
		gl.disable(gl.SCISSOR_TEST);

		gl.useProgram(this.sheet.program);
		this.light(this.sheet, stage, weather);
		gl.uniform3f(this.sheet.at.uEye, eye.x, eye.y, eye.distance);
		gl.uniform4f(this.sheet.at.uView, view.left, view.top, view.width, view.height);
		const crop = (left: number, width: number): [number, number, number, number] => [
			(left - photo.left) / photo.width,
			(page.top - photo.top) / photo.height,
			width / photo.width,
			page.height / photo.height,
		];
		gl.uniform4f(this.sheet.at.uFrontPaper, ...crop(page.left, page.width));
		// The reverse is the left-hand page, or its own front again where only one page shows.
		const back = stage.back ? crop(page.left, -page.width) : crop(page.left, page.width);
		gl.uniform4f(this.sheet.at.uBackPaper, ...back);
		gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0);
	}

	/** Limits the shadow pass to where a shadow can fall: most of the desk never needs it. */
	private fence({ light, view, page }: Stage) {
		const { gl, vertices, canvas } = this;
		const [sx, sy] = shadowSlope(light);
		let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
		for (let o = 0; o < vertices.length; o += 8) {
			const z = vertices[o + 2];
			for (const reach of [0, z]) {
				const x = vertices[o] + reach * sx;
				const y = vertices[o + 1] + reach * sy;
				left = Math.min(left, x);
				right = Math.max(right, x);
				top = Math.min(top, y);
				bottom = Math.max(bottom, y);
			}
		}
		const soft = page.width * (0.2 + light.size);
		const k = canvas.width / view.width;
		const x0 = Math.floor((left - soft - view.left) * k);
		const y0 = Math.floor((view.top + view.height - bottom - soft) * k);
		gl.enable(gl.SCISSOR_TEST);
		gl.scissor(
			Math.max(0, x0),
			Math.max(0, y0),
			Math.max(1, Math.ceil((right - left + soft * 2) * k)),
			Math.max(1, Math.ceil((bottom - top + soft * 2) * k)),
		);
	}

	/** Waits until the graphics card has really finished, so the first movement never stutters. */
	finish() {
		this.gl.readPixels(0, 0, 1, 1, this.gl.RGBA, this.gl.UNSIGNED_BYTE, new Uint8Array(4));
	}

	/** Frees the graphics memory at once instead of waiting for the garbage collector. */
	dispose() {
		this.gl.getExtension('WEBGL_lose_context')?.loseContext();
	}
}
