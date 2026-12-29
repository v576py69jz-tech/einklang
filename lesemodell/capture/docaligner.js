// Page corners with DocAligner (DocsaidLab, Apache-2.0,
// https://github.com/DocsaidLab/DocAligner): a heatmap model (lcnet100) that
// predicts one heatmap per page corner from a 256×256 resize of the photo.
// This file holds the runtime-independent parts (input tensor, heatmap →
// corners); the ONNX session is created by the caller (onnxruntime-web in
// the worker, onnxruntime-node in scripts/eval/capture.mjs).

import { boxBlur, maxFilter, workingGray } from "./detect.js";
import { dist, isConvex, orderQuad, quadArea } from "./geometry.js";

export const DOCALIGNER_FILE = "docaligner-lcnet100.onnx";
export const DOCALIGNER_SIZE = 256;
const THRESHOLD = 0.3;

/**
 * The model input: the photo stretched to 256×256 (bilinear, as cv2.resize),
 * CHW, values in [0, 1].
 */
export function docAlignerInput(
	rgba,
	width,
	height,
	{ size = DOCALIGNER_SIZE, bgr = false } = {},
) {
	const out = new Float32Array(3 * size * size);
	const plane = size * size;
	for (let y = 0; y < size; y++) {
		const sy = Math.min(
			height - 1,
			Math.max(0, ((y + 0.5) * height) / size - 0.5),
		);
		const y0 = Math.floor(sy);
		const y1 = Math.min(height - 1, y0 + 1);
		const fy = sy - y0;
		for (let x = 0; x < size; x++) {
			const sx = Math.min(
				width - 1,
				Math.max(0, ((x + 0.5) * width) / size - 0.5),
			);
			const x0 = Math.floor(sx);
			const x1 = Math.min(width - 1, x0 + 1);
			const fx = sx - x0;
			const i00 = 4 * (y0 * width + x0);
			const i01 = 4 * (y0 * width + x1);
			const i10 = 4 * (y1 * width + x0);
			const i11 = 4 * (y1 * width + x1);
			for (let c = 0; c < 3; c++) {
				const value =
					(1 - fy) * ((1 - fx) * rgba[i00 + c] + fx * rgba[i01 + c]) +
					fy * ((1 - fx) * rgba[i10 + c] + fx * rgba[i11 + c]);
				out[(bgr ? 2 - c : c) * plane + y * size + x] = value / 255;
			}
		}
	}
	return out;
}

/**
 * The largest connected region above the threshold, as its weighted
 * centroid (DocAligner's own post-processing takes the centroid of the
 * largest thresholded region).
 */
export function heatmapPeak(map, w, h, threshold = THRESHOLD) {
	const seen = new Uint8Array(w * h);
	let best = null;
	for (let i = 0; i < w * h; i++) {
		if (seen[i] || map[i] < threshold) {
			continue;
		}
		const stack = [i];
		seen[i] = 1;
		let n = 0;
		let sx = 0;
		let sy = 0;
		let sw = 0;
		while (stack.length) {
			const j = stack.pop();
			const x = j % w;
			const y = (j - x) / w;
			n++;
			sw += map[j];
			sx += map[j] * x;
			sy += map[j] * y;
			const next = [
				x > 0 ? j - 1 : -1,
				x < w - 1 ? j + 1 : -1,
				y > 0 ? j - w : -1,
				y < h - 1 ? j + w : -1,
			];
			for (const k of next) {
				if (k >= 0 && !seen[k] && map[k] >= threshold) {
					seen[k] = 1;
					stack.push(k);
				}
			}
		}
		if (!best || n > best.n) {
			best = { n, x: sx / sw, y: sy / sw };
		}
	}
	return best;
}

/**
 * Heatmaps [1, 4, h, w] → the page quad in image pixels (TL, TR, BR, BL), or
 * null when a corner is missing or the four points do not make a plausible
 * page (not convex, or under 10 % of the photo).
 */
export function docAlignerCorners(heatmap, dims, width, height) {
	const [, k, h, w] = dims;
	const points = [];
	for (let c = 0; c < Math.min(4, k); c++) {
		const p = heatmapPeak(heatmap.subarray(c * h * w, (c + 1) * h * w), w, h);
		if (!p) {
			return null;
		}
		// heatmap cell centres → image pixels
		points.push([((p.x + 0.5) * width) / w, ((p.y + 0.5) * height) / h]);
	}
	const quad = orderQuad(points);
	if (!isConvex(quad) || quadArea(quad) < 0.1 * width * height) {
		return null;
	}
	return quad;
}

/**
 * Einklang: Kann das ein fotografiertes Blatt sein? Gegenüberliegende Seiten
 * sind ähnlich lang, die Ecken ungefähr rechtwinklig.
 */
export function wieEinBlatt(q) {
	if (!q) {
		return false;
	}
	const s = [0, 1, 2, 3].map((i) => dist(q[i], q[(i + 1) % 4]));
	const gleich = (a, b) => Math.max(a, b) < 1.5 * Math.min(a, b);
	if (!gleich(s[0], s[2]) || !gleich(s[1], s[3])) {
		return false;
	}
	return q.every((p, i) => {
		const a = q[(i + 1) % 4], b = q[(i + 3) % 4];
		const c = ((a[0] - p[0]) * (b[0] - p[0]) + (a[1] - p[1]) * (b[1] - p[1])) / (dist(a, p) * dist(b, p) || 1);
		return Math.abs(c) < 0.42;
	});
}

/** Wie viele der vier Seiten liegen auf keiner sichtbaren Papierkante? Am Bildrand zählt eine Seite immer. */
export function ohneKante(rgba, width, height, quad) {
	const { gray, w, h, scale } = workingGray(rgba, width, height, 800), papier = boxBlur(maxFilter(boxBlur(gray, w, h, 1), w, h, 3), w, h, 1), q = quad.map(([x, y]) => [x / scale, y / scale]);
	const mx = q.reduce((s, p) => s + p[0], 0) / 4, my = q.reduce((s, p) => s + p[1], 0) / 4;
	let fehlt = 0;
	for (let k = 0; k < 4; k++) {
		const [a, b] = [q[k], q[(k + 1) % 4]], l = dist(a, b) || 1; let nx = (b[1] - a[1]) / l, ny = (a[0] - b[0]) / l;
		if ((mx - a[0]) * nx + (my - a[1]) * ny > 0) { nx = -nx; ny = -ny; }
		let n = 0, da = 0;
		for (let t = 0.06; t <= 0.94; t += 0.02) {
			const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; n++;
			if (Math.min(x, y, w - 1 - x, h - 1 - y) < 0.025 * w) { da++; continue; }
			let sprung = 0;
			for (let v = -6; v <= 6; v += 2) { const p = (d) => papier[Math.min(h - 1, Math.max(0, Math.round(y + ny * (v + d)))) * w + Math.min(w - 1, Math.max(0, Math.round(x + nx * (v + d))))]; sprung = Math.max(sprung, Math.abs(p(5) - p(-5)) / Math.max(20, p(-5))); }
			if (sprung > 0.05) da++;
		}
		if (da < 0.5 * n) fehlt++;
	}
	return fehlt;
}

/** Das Foto mit Rand ringsum und auf Wunsch gespiegelt, klein genug für das Modell. */
function anders(rgba, width, height, rand, spiegel) {
	const size = 512, out = new Uint8ClampedArray(4 * size * size), f = 1 + 2 * rand;
	for (let y = 0; y < size; y++) {
		const sy = Math.min(height - 1, Math.max(0, Math.round((((y + 0.5) / size) * f - rand) * height)));
		for (let x = 0; x < size; x++) {
			const u = ((x + 0.5) / size) * f - rand;
			const sx = Math.min(width - 1, Math.max(0, Math.round((spiegel ? 1 - u : u) * width)));
			const i = 4 * (sy * width + sx), o = 4 * (y * size + x);
			for (let c = 0; c < 4; c++) {
				out[o + c] = rgba[i + c];
			}
		}
	}
	return { rgba: out, size, zurueck: ([x, y]) => {
		const u = (x / size) * f - rand;
		return [(spiegel ? 1 - u : u) * width, ((y / size) * f - rand) * height];
	} };
}

/** Run DocAligner with an ONNX Runtime session (web or node). */
export async function detectCorners(ort, session, { data, width, height }) {
	const lauf = async (rgba, w, h) => {
		const input = new ort.Tensor(
			"float32",
			docAlignerInput(rgba, w, h),
			[1, 3, DOCALIGNER_SIZE, DOCALIGNER_SIZE],
		);
		const outputs = await session.run({ img: input });
		const heatmap = outputs.heatmap ?? outputs[Object.keys(outputs)[0]];
		return docAlignerCorners(heatmap.data, heatmap.dims, w, h);
	};
	const erste = await lauf(data, width, height);
	const gut = (q) => wieEinBlatt(q) && ohneKante(data, width, height, q) < 2;
	if (gut(erste)) {
		return erste;
	}
	// Einklang: Findet das Modell keine vernünftige Seite, schaut es noch einmal anders hin
	for (const [rand, spiegel] of [[0, true], [0.12, false], [0.12, true], [0.3, false], [0.3, true]]) {
		const a = anders(data, width, height, rand, spiegel);
		const q = await lauf(a.rgba, a.size, a.size);
		const quad = q && orderQuad(q.map(a.zurueck));
		if (gut(quad)) {
			return quad;
		}
	}
	return null;
}
