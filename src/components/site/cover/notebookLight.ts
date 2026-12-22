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
	direct: scale([1, 0.955, 0.86], 0.72),
	ambient: scale([0.93, 0.965, 1], 0.36),
	size: 0.022,
};

/** A desk lamp at the upper right: a shade of about 8 cm, 60 cm away. */
export const NIGHT_LIGHT: LightRig = {
	toward: toward(312, 46),
	direct: scale([1, 0.79, 0.54], 0.9),
	ambient: scale([0.44, 0.5, 0.64], 0.27),
	size: 0.13,
};

/** How far a point's shadow travels across the paper for each unit it is raised. */
export function shadowSlope({ toward: [x, y, z] }: LightRig): [number, number] {
	return [-x / z, -y / z];
}
