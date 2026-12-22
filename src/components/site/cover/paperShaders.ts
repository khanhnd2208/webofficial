/** GLSL for the turning page. Lengths are CSS pixels of the notebook scene; z points at the reader. */

/** Projects like the CSS `perspective` on the scene, so the sheet lines up with the page below. */
const PROJECT = `
uniform vec3 uEye;      // perspective origin x, y and distance
uniform vec4 uView;     // canvas left, top, width, height within the scene
uniform float uCeiling; // tallest the sheet can stand
vec4 project(vec3 p) {
	float w = (uEye.z - p.z) / uEye.z;
	vec2 at = uEye.xy + (p.xy - uEye.xy) / w;
	vec2 ndc = (at - uView.xy) / uView.zw * 2.0 - 1.0;
	return vec4(ndc.x * w, -ndc.y * w, -p.z / uCeiling * 0.8 * w, w);
}`;

/** Heights seen from the light, packed in two bytes. */
export const HEIGHT_VERTEX = `#version 300 es
layout(location = 0) in vec3 aPosition;
uniform vec2 uSlope;
uniform vec4 uField;
uniform float uCeiling;
out float vHeight;
void main() {
	vec2 at = aPosition.xy + aPosition.z * uSlope;
	vHeight = clamp(aPosition.z / uCeiling, 0.0, 1.0);
	gl_Position = vec4((at - uField.xy) / uField.zw * 2.0 - 1.0, -vHeight * 0.9, 1.0);
}`;

export const HEIGHT_FRAGMENT = `#version 300 es
precision highp float;
in float vHeight;
out vec4 colour;
void main() {
	float h = vHeight * 255.0;
	colour = vec4(floor(h) / 255.0, fract(h), 0.0, 1.0);
}`;

/** Shared by the sheet and the pages under it, so one light falls on both. */
const LIGHT = `
uniform sampler2D uSunward;  // heights seen from the light
uniform sampler2D uAbove;    // heights seen from straight above
uniform sampler2D uWindow;
uniform sampler2D uLeaves;
uniform vec2 uSlope;
uniform vec4 uField;
uniform float uCeiling;
uniform float uLightSize;
uniform vec3 uToward;
uniform vec3 uDirect;
uniform vec3 uAmbient;
uniform vec4 uPane;          // the window-light layer's box within the scene
uniform vec4 uPaneCrop;      // offset and scale of its picture inside that box
uniform mat3 uSway;          // where the wind has moved the leaves, in box units
uniform float uShade;        // how dark the window's shadows are

const vec3 SHADE = vec3(0.118, 0.125, 0.204);
// Shade beside an open book is not grey: the lit paper and the wood throw warm light into it.
const vec3 BOUNCE = vec3(1.62, 1.42, 1.26);
// What one sheet of paper still lets through to the page in its shadow.
const float LEAK = 0.16;

// Light arriving, as a share of what a flat page in the open receives.
vec3 received(vec3 direct, vec3 open) {
	vec3 fill = uAmbient * mix(BOUNCE, vec3(1.0), clamp(direct, 0.0, 1.0));
	return (uDirect * direct + fill * open) / (uDirect + uAmbient);
}

float grain(vec2 p) {
	return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

float heightAt(sampler2D field, vec2 at) {
	vec2 uv = (at - uField.xy) / uField.zw;
	if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return 0.0;
	vec2 h = texture(field, uv).rg;
	return (h.r * 255.0 + h.g) / 255.0 * uCeiling;
}

vec2 spiral(int i, int n, float turn) {
	float r = sqrt((float(i) + 0.5) / float(n));
	float a = float(i) * 2.39996 + turn;
	return r * vec2(cos(a), sin(a));
}

// Share of the light source that point p can see. A shadow is crisp where the paper touches the
// page and spreads with the gap, by the angle the source fills.
float reach(vec3 p, float bias) {
	vec2 at = p.xy + p.z * uSlope;
	float turn = grain(gl_FragCoord.xy) * 6.2832;
	float search = max(6.0, uCeiling * uLightSize * 0.8);
	float found = 0.0;
	float gap = 0.0;
	for (int i = 0; i < 16; i++) {
		float h = heightAt(uSunward, at + spiral(i, 16, turn) * search);
		if (h > p.z + bias) { found += 1.0; gap += h - p.z; }
	}
	if (found < 0.5) return 1.0;
	float blur = max(1.2, gap / found * uLightSize / uToward.z);
	float hidden = 0.0;
	for (int i = 0; i < 28; i++) {
		if (heightAt(uSunward, at + spiral(i, 28, turn) * blur) > p.z + bias) hidden += 1.0;
	}
	return 1.0 - hidden / 28.0;
}

// Room light squeezed out where the sheet hangs low over the page.
float openness(vec3 p) {
	float turn = grain(gl_FragCoord.yx) * 6.2832;
	float closed = 0.0;
	for (int i = 0; i < 12; i++) {
		vec2 o = spiral(i, 12, turn) * uCeiling * 0.16;
		float gap = heightAt(uAbove, p.xy + o) - p.z;
		if (gap > 1.0) closed += exp(-gap / (uCeiling * 0.22));
	}
	return 1.0 - 0.75 * closed / 12.0;
}

float pane(sampler2D picture, vec2 uv) {
	uv = (uv - uPaneCrop.xy) / uPaneCrop.zw;
	return texture(picture, uv).a;
}

// Window bars and leaves meet a raised point earlier along the ray, so their shadows slide and bend
// across a lifted page. A leaf cannot darken what a bar already shades.
vec3 throughWindow(vec3 p) {
	vec2 uv = (p.xy + p.z * uSlope - uPane.xy) / uPane.zw;
	float bars = pane(uWindow, uv);
	float leaves = pane(uLeaves, (uSway * vec3(uv, 1.0)).xy);
	return mix(vec3(1.0), SHADE, (bars + leaves * (1.0 - bars)) * uShade);
}`;

export const SHEET_VERTEX = `#version 300 es
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aPage;
${PROJECT}
out vec3 vPosition;
out vec3 vNormal;
out vec2 vPage;
void main() {
	vPosition = aPosition;
	vNormal = aNormal;
	vPage = aPage;
	gl_Position = project(aPosition);
}`;

export const SHEET_FRAGMENT = `#version 300 es
precision highp float;
in vec3 vPosition;
in vec3 vNormal;
in vec2 vPage;
out vec4 colour;
uniform sampler2D uPaper;
uniform sampler2D uFront;
uniform sampler2D uBack;
uniform vec4 uFrontPaper; // offset and scale from page to photograph
uniform vec4 uBackPaper;
${LIGHT}
// Light that soaks through 90 g paper comes out weaker and warmer.
const vec3 THROUGH = vec3(0.34, 0.265, 0.17);

vec3 inked(sampler2D ink, vec2 at, float bias) {
	vec4 c = texture(ink, at, bias);
	return vec3(1.0) - c.a + c.rgb;
}

void main() {
	bool front = gl_FrontFacing;
	vec3 n = normalize(vNormal) * (front ? 1.0 : -1.0);
	vec2 mirrored = vec2(1.0 - vPage.x, vPage.y);
	vec4 crop = front ? uFrontPaper : uBackPaper;
	vec3 paper = texture(uPaper, crop.xy + vPage * crop.zw).rgb;
	vec3 ink = front ? inked(uFront, vPage, 0.0) : inked(uBack, mirrored, 0.0);
	vec3 behind = front ? inked(uBack, mirrored, 2.5) : inked(uFront, vPage, 2.5);

	// Relative to lying flat, because the photograph already holds the light on a flat page.
	float facing = dot(n, uToward) / uToward.z;
	float lit = facing > 0.0 ? pow(facing, 1.15) : 0.0;
	vec3 soaked = max(-facing, 0.0) * THROUGH * behind;
	float seen = reach(vPosition, uCeiling * 0.035);
	float room = mix(0.72, 1.0, clamp(n.z, 0.0, 1.0));
	vec3 sun = (lit + soaked) * mix(LEAK, 1.0, seen);
	vec3 light = received(sun, vec3(room));
	// Paper is already near white when flat; leave it a little headroom instead of burning out.
	vec3 over = max(light - 1.0, 0.0);
	light = min(light, 1.0) + 0.13 * (1.0 - exp(-over / 0.3));

	// Only sunlight can be blocked by the window; a side turned to the room shows no bars.
	vec3 pattern = mix(vec3(1.0), throughWindow(vPosition), clamp(sun, 0.0, 1.0));
	colour = vec4(paper * ink * light * pattern, 1.0);
}`;

/** The shadow of the sheet on everything below it, laid over the page as a dark film. */
export const FILM_VERTEX = `#version 300 es
uniform vec4 uView;
out vec2 vAt;
void main() {
	vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
	vAt = uView.xy + corner * uView.zw;
	gl_Position = vec4(corner.x * 2.0 - 1.0, 1.0 - corner.y * 2.0, 0.9, 1.0);
}`;

export const FILM_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vAt;
out vec4 colour;
${LIGHT}
uniform vec4 uBook;   // the open pages; everything else is wood
void main() {
	vec3 p = vec3(vAt, 0.0);
	float seen = mix(LEAK, 1.0, reach(p, 1.0));
	vec3 left = received(vec3(seen), vec3(openness(p)));
	// The page below already carries the window's pattern; take it back out where the sun is gone.
	vec3 pattern = throughWindow(p);
	left = min(left * mix(vec3(1.0), pattern, seen) / pattern, vec3(1.0));
	float least = min(left.r, min(left.g, left.b));
	if (least > 0.997) discard;
	bool page = all(greaterThan(vAt, uBook.xy)) && all(lessThan(vAt, uBook.xy + uBook.zw));
	vec3 ground = page ? vec3(0.72, 0.68, 0.6) : vec3(0.42, 0.29, 0.18);
	colour = vec4((left - least) * ground, 1.0 - least);
}`;
