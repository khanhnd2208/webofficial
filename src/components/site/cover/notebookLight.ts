/**
 * The light on the desk, the same rig scripts/brand/notebook_cover.py bakes into the photographs.
 * Moving things have to agree with it, or they look pasted on.
 */

export interface LightRig {
	/** Unit vector from the paper towards the light: x right, y down, z up. */
	toward: [number, number, number];
	/** Colour times strength of the direct light, and of the soft light from the room. */
	direct: [number, number, number];
	ambient: [number, number, number];
	/** Angle the source fills as seen from the desk (radians); it sets how fast a shadow blurs. */
	size: number;
}

function toward(azimuth: number, elevation: number): [number, number, number] {
	const a = (azimuth * Math.PI) / 180;
	const e = (elevation * Math.PI) / 180;
	return [Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), Math.sin(e)];
}

const scale = (c: [number, number, number], k: number): [number, number, number] => [
	c[0] * k,
	c[1] * k,
	c[2] * k,
];

/** Low morning sun from the upper left. The sun fills 0.53°, plus a little haze from the pane. */
export const DAY_LIGHT: LightRig = {
	toward: toward(214, 38),
	direct: scale([1, 0.955, 0.87], 0.7),
	ambient: scale([0.95, 0.965, 0.98], 0.4),
	size: 0.022,
};

/** How far a point's shadow travels across the paper for each unit it is raised. */
export function shadowSlope({ toward: [x, y, z] }: LightRig): [number, number] {
	return [-x / z, -y / z];
}
