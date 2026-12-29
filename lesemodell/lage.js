/* Liegt das Blatt quer oder auf dem Kopf? Handys raten das falsch, wenn sie flach über den Tisch gehalten werden. Eigener Code. */
import { boxBlur, maxFilter, workingGray } from './capture/detect.js';
import { schriftSuchen, schriftLesen } from './schrift.js';

/* Notenlinien sind die längsten geraden Striche. Laufen sie waagrecht oder senkrecht? */
export function querLiegend({ data, width, height }) {
  const { gray, w, h } = workingGray(data, width, height, 1200), papier = boxBlur(maxFilter(gray, w, h, 5), w, h, 5), d = new Uint8Array(w * h); for (let i = 0; i < d.length; i++) d[i] = gray[i] < papier[i] * .84 ? 1 : 0;
  const summe = (n, m, bei) => { let s = 0; for (let a = 0; a < n; a++) { let lauf = 0, luecke = 0; for (let b = 0; b <= m; b++) { if (b < m && bei(a, b)) { lauf += 1 + luecke; luecke = 0; } else if (b < m && lauf && luecke < 1) luecke++; else { if (lauf > 24) s += lauf; lauf = luecke = 0; } } } return s; };
  const wa = summe(h, w, (y, x) => d[y * w + x]), se = summe(w, h, (x, y) => d[y * w + x]); return se > 2 * wa && se > 1.5 * h;
}
/* Um viertel Drehungen im Uhrzeigersinn */
export function gedreht({ data, width: w, height: h }, viertel) {
  const v = ((viertel % 4) + 4) % 4; if (!v) return { data, width: w, height: h }; const ein = new Uint32Array(data.buffer, data.byteOffset, w * h), aus = new Uint32Array(w * h), W = v % 2 ? h : w;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = v === 1 ? h - 1 - y : v === 2 ? w - 1 - x : y, Y = v === 1 ? x : v === 2 ? h - 1 - y : w - 1 - x; aus[Y * W + X] = ein[y * w + x]; }
  return { data: new Uint8ClampedArray(aus.buffer), width: W, height: v % 2 ? w : h };
}
/* Die breitesten Textzeilen einmal richtig und einmal auf dem Kopf lesen. Was sich besser liest, stimmt. */
export async function kopfSteht(ort, bild) {
  const l = (await schriftSuchen(ort, bild, [0, 0, bild.width, bild.height], 960)).filter(([a, b, c, d]) => c - a > (d - b) * 1.8 && c - a < bild.width * .7).sort((p, q) => (q[2] - q[0]) - (p[2] - p[0])).slice(0, 10); if (l.length < 2) return false;
  const um = gedreht(bild, 2), note = async (b, k) => { const z = await schriftLesen(ort, b, k), n = (z.text.match(/\p{L}/gu) || []).length; return z.sicher > .6 && n > 2 ? n * z.sicher ** 2 : 0; }; let so = 0, anders = 0;
  for (const k of l) { so += await note(bild, k); anders += await note(um, [bild.width - k[2], bild.height - k[3], bild.width - k[0], bild.height - k[1]]); if (Math.abs(so - anders) > 12 && Math.max(so, anders) > 3 * Math.min(so, anders)) break; } return anders > 6 && anders > 1.6 * so;
}
/* Wie viele Vierteldrehungen fehlen, damit das Blatt richtig liegt */
export async function lage(ort, bild, mitSchrift = true) { const quer = querLiegend(bild) ? 1 : 0; return (mitSchrift || quer) && await kopfSteht(ort, gedreht(bild, quer)) ? quer + 2 : quer; }
