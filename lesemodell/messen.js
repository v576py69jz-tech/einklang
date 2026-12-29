/* Für Einklang geschrieben: Zeichen, die das Lesemodell gern verwechselt, werden am Bild nachgemessen.
   Eine umgedrehte Fermate sieht für das Modell aus wie eine ganze Note, ein Tenutostrich wie ein Akzent, ein Bogenrest wie eine Fermate. */
const GRENZE = 150;
/* Der dunkle Teil in einem Kasten: enger Rahmen und Abfrage nach Anteilen (0 bis 1) */
function tinte({ data, width: B, height: H }, [x0, y0, x1, y1], rand) {
  const a = Math.max(0, Math.floor(x0 - rand)), b = Math.min(B - 1, Math.ceil(x1 + rand)), c = Math.max(0, Math.floor(y0 - rand)), d = Math.min(H - 1, Math.ceil(y1 + rand)); let l = 1e9, r = -1, o = 1e9, u = -1;
  for (let y = c; y <= d; y++) for (let x = a; x <= b; x++) if (data[y * B + x] < GRENZE) { if (x < l) l = x; if (x > r) r = x; if (y < o) o = y; if (y > u) u = y; }
  if (r < l) return null; const w = r - l + 1, h = u - o + 1;
  return { l, r, o, u, w, h, voll: (xa, xb, ya, yb) => { let n = 0, s = 0; for (let y = Math.round(o + ya * h); y < Math.max(Math.round(o + yb * h), Math.round(o + ya * h) + 1); y++) for (let x = Math.round(l + xa * w); x < Math.max(Math.round(l + xb * w), Math.round(l + xa * w) + 1); x++) { n++; if (y < H && x < B && data[y * B + x] < GRENZE) s++; } return n ? s / n : 0; } };
}
/* Fermate: ein Bogen mit Punkt darin. 1: Bogen oben, 2: Bogen unten, 0: keine */
export function fermate(bild, kasten, sp) {
  const t = tinte(bild, kasten, sp * .12); if (!t || t.w < sp * 1.75 || t.w > sp * 4.2 || t.h < sp * .8 || t.h > sp * 2.6) return 0;
  const punkt = (a, b) => t.voll(.38, .62, a, b) > .12, leer = (a, b) => t.voll(.3, .7, a, b) < .15;
  if (leer(0, .1) && t.voll(.35, .65, .78, 1) > .3 && Math.min(t.voll(0, .14, .02, .5), t.voll(.86, 1, .02, .5)) > .27 && punkt(.15, .66)) return 2;
  if (leer(.94, 1) && t.voll(.35, .65, 0, .22) > .3 && Math.min(t.voll(0, .14, .5, .98), t.voll(.86, 1, .5, .98)) > .34 && punkt(.34, .95)) return 1;
  return 0;
}
/* Ein Bogen: Wo fängt er an, wo hört er auf, wölbt er sich nach oben? Von der Mitte aus den dünnen Strich verfolgen. */
export function bogen({ data, width: B, height: H }, [x0, y0, x1, y1], sp, st = null) {
  const linie = y => st && y > st.y0 - sp * .3 && y < st.y1 + sp * .3 && Math.abs((y - st.y0) / sp - Math.round((y - st.y0) / sp)) < .17;
  const dunkel = (x, y) => y >= 0 && y < H && x >= 0 && x < B && data[y * B + x] < GRENZE, weg = [];
  for (let k = 1; k < 24; k++) { const x = Math.round(x0 + (x1 - x0) * k / 24); let an = -1; for (let y = Math.floor(y0 - 2); y <= Math.ceil(y1 + 3); y++) { const d = dunkel(x, y) && y <= y1 + 2; if (d && an < 0) an = y; else if (!d && an >= 0) { if (y - an < sp * .7 && !(y - an < sp * .3 && linie((an + y - 1) / 2))) weg.push([x, (an + y - 1) / 2]); an = -1; } } }
  if (weg.length < 5) return null; const teil = (a, b) => { const l = weg.filter(([x]) => x >= x0 + (x1 - x0) * a && x <= x0 + (x1 - x0) * b).map(p => p[1]).sort((p, q) => p - q); return l.length ? l[l.length >> 1] : null; }, L = teil(0, .14), M = teil(.38, .62), R = teil(.86, 1);
  if (M === null) return null; const h = y1 - y0, rand = [L, R].filter(v => v !== null); if (!rand.length) return null; const m = rand.reduce((a, b) => a + b, 0) / rand.length; return { auf: M < m, y0: L ?? m, y1: R ?? m, tief: Math.abs(M - m), h };
}
/* Vom rechten Rand eines Systems nach links: Gibt es dort einen Bogen, der in die nächste Zeile läuft? Gibt den Anfang zurück. */
export function bogenVomRand({ data, width: B, height: H }, xr, ya, yb, sp, xl, oben) {
  const dunkel = (x, y) => y >= 0 && y < H && data[y * B + x] < GRENZE; let best = null;
  for (let y = Math.round(ya); y <= yb; y++) { if (!dunkel(xr, y) || dunkel(xr, y - 1)) continue; let d = 0; while (dunkel(xr, y + d)) d++; if (d > sp * .45) continue; let x = xr, m = y + (d - 1) / 2, steig = 0, luecke = 0, letzt = xr, ye = m;
    while (x > xl) { x--; if (m < ya - (oben ? 2 * sp : 0) || m > yb + (oben ? 0 : 2 * sp)) break; let da = null; for (const q of [0, -1, 1, -2, 2]) if (dunkel(x, Math.round(m) + q)) { da = Math.round(m) + q; break; } if (da === null) { if (++luecke > 3) break; continue; } luecke = 0; let o = da, u = da; while (dunkel(x, o - 1) && da - o < sp) o--; while (dunkel(x, u + 1) && u - da < sp) u++; if (u - o < sp * .5) { const n = (o + u) / 2; steig = steig * .9 + (n - m) * .1; m += (n - m) * .6; } else m += steig; letzt = x; ye = m; }
    if (xr - letzt > sp * 2.5 && x > xl && (!best || letzt < best.x)) best = { x: letzt, y: ye, yr: y }; } return best;
}
/* Ein kurzer waagerechter Strich um x herum, irgendwo zwischen ya und yb: ein Tenutostrich, den das Modell übersehen hat */
export function kurzstrich(bild, x, ya, yb, sp) {
  const t = tinte(bild, [x - sp * .9, ya, x + sp * .9, yb], 0); if (!t || t.h > sp * .45 || t.w < sp * .8 || t.w > sp * 1.75) return null; const l = tinte(bild, [x - sp * 1.5, ya, x + sp * 1.5, yb], 0); return l && l.w < sp * 1.8 ? [t.l, t.o, t.r, t.u] : null;
}
/* Gehört das Fähnchen zu diesem Kopf? Der Hals steht immer links am Fähnchen, rechts am Kopf nach oben, links am Kopf nach unten. */
function anFahne(f, [x0, y0, x1, y1], sp) { const x = f.box[0], cy = (y0 + y1) / 2; return Math.abs(x1 - x) < .45 * sp && cy > f.box[1] + sp && cy < f.box[3] + 3.5 * sp || Math.abs(x0 - x) < .45 * sp && cy < f.box[3] - sp && cy > f.box[1] - 3.5 * sp; }
/* Weit über oder unter dem System steht keine Note ohne Hilfslinie. Was keine hat, ist eine Fermate, ein Bogen oder Schrift. */
function hatHilfslinie(s, r, st, { data, width: B, height: H }) {
  if (r.grace?.v !== 'none' || Math.abs(r.pos?.v ?? 0) < 6) return true; const sp = st.sp, x = Math.round((s.box[0] + s.box[2]) / 2), hoch = Math.abs(r.pos.v), cy = (s.box[1] + s.box[3]) / 2;
  for (let p = 6; p <= hoch; p += 2) for (let d = -Math.round(sp * .4); d <= sp * .4; d++) { const y = Math.round(cy + (hoch - p) * Math.sign(r.pos.v) * sp / 2) + d; if (y < 0 || y >= H) continue; let lauf = 0; for (let q = Math.round(x - sp * 1.4); q <= x + sp * 1.4; q++) { if (q >= 0 && q < B && data[y * B + q] < 185) { if (++lauf >= sp * 1.15) return true; } else lauf = 0; } }
  return false;
}
/* Übersehene Viertelpausen: ein schmaler, geschlängelter Fleck in der Mitte des Systems, an dem sonst nichts steht */
function suchePausen({ layout: L, tok }, { data, width: B, height: H }) {
  const da = s => (tok.get(s.i)?.real.p ?? 0) >= .5 && !/^(measure|staff|system|hairpin|curve|slur|tie|barLine_none)/.test(tok.get(s.i).cls.v), neu = [];
  for (const [k, st] of L.staves.entries()) { const sp = st.sp, h4 = (st.y1 - st.y0) / 4, ya = Math.round(st.y0 - .4 * sp), yb = Math.round(st.y1 + .4 * sp), hier = L.syms.filter(s => s.staff >= 0 && Math.abs(L.staves[s.staff].y0 - st.y0) < 12 * sp && da(s) && s.box[3] > ya && s.box[1] < yb), linie = y => { const q = (y - st.y0) / h4; return q > -.3 && q < 4.3 && Math.abs(q - Math.round(q)) < .16; };
    for (const [bi, t] of st.bars.entries()) { const b = L.syms[t].box; let an = -1; const x0 = Math.round(b[0] + sp), x1 = Math.round(b[2] - .8 * sp); for (let x = x0; x <= x1; x++) { let voll = false; if (x < x1) for (let y = ya; y < yb && !voll; y++) if (!linie(y) && data[y * B + x] < GRENZE) voll = true; if (voll && an < 0) an = x; if (voll || an < 0) continue; const xa = an, w = x - an; an = -1; if (w < .65 * sp || w > 1.5 * sp || hier.some(s => s.box[0] < x + .15 * sp && s.box[2] > xa - .15 * sp)) continue;
      let o = 1e9, u = -1, n = 0, gerade = 0; for (let q = xa; q < x; q++) { let l = 0; for (let y = ya; y < yb; y++) { if (data[y * B + q] < GRENZE) { l++; if (!linie(y)) { n++; o = Math.min(o, y); u = Math.max(u, y); } gerade = Math.max(gerade, l); } else l = 0; } } const h = u - o, m = (o + u) / 2; if (h < 2.35 * sp || h > 3.4 * sp || Math.abs(m - (st.y0 + st.y1) / 2) > .5 * sp || gerade > 2 * sp || n < .16 * w * h || n > .62 * w * h) continue; neu.push({ k, bar: bi, box: [xa, o, x, u], fuell: n / w / h, gerade: gerade / sp }); } } }
  const vorlage = L.syms.find(s => s.staff >= 0 && da(s) && /^rest_/.test(tok.get(s.i).cls.v)); if (!vorlage) return []; const muster = tok.get(vorlage.i);
  for (const q of neu) { const i = L.syms.length; L.syms.push(Object.assign(Object.create(Object.getPrototypeOf(vorlage)), vorlage, { i, cls: 'rest_quarter', box: q.box, p: .8, staff: q.k, bar: q.bar, cand: false, det: i })); tok.set(i, { ...muster, real: { p: .8 }, cls: { v: 'rest_quarter', p: .8 }, dots: { v: 0, p: .5 }, tup: { v: 'none', p: .5 }, onset: null, onset_p: 0, gefunden: true }); } return neu;
}
/* Übersehene Notenköpfe: Mit dem Durchschnitt der erkannten Köpfe wird das Notensystem abgesucht. Nur was genau auf einer Linie oder in einem Zwischenraum sitzt und einen Hals hat, zählt. */
function sucheKoepfe({ layout: L, tok }, { data, width: B, height: H }) {
  const cls = s => tok.get(s.i)?.cls.v ?? s.cls, da = s => (tok.get(s.i)?.real.p ?? 0) >= .5, dunkel = (x, y) => x >= 0 && x < B && y >= 0 && y < H && data[y * B + x] < GRENZE, neu = [];
  const arten = { voll: /^note_(quarter|eighth|16th|32nd)$/, halb: /^note_half$/ }, muster = {}; for (const [k, r] of Object.entries(arten)) for (const p of [0, 1]) {
    const l = L.syms.filter(s => s.staff >= 0 && da(s) && r.test(cls(s)) && tok.get(s.i).grace?.v === 'none' && tok.get(s.i).pos && Math.abs(tok.get(s.i).pos.v) % 2 === p).slice(0, 24); if (l.length < 4) continue; const mitte = f => { const q = l.map(f).sort((a, b) => a - b); return q[q.length >> 1]; }, w = Math.round(mitte(s => s.box[2] - s.box[0])) - 2, h = Math.round(mitte(s => s.box[3] - s.box[1])), sp = mitte(s => L.staves[s.staff].sp), m = new Float32Array(w * h); let n = 0;
    for (const s of l) { if (Math.abs(s.box[2] - s.box[0] - 2 - w) > sp * .2) continue; n++; const x = Math.round((s.box[0] + s.box[2]) / 2 - w / 2), y = Math.round((s.box[1] + s.box[3]) / 2 - h / 2); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (dunkel(x + i, y + j)) m[j * w + i]++; } if (n < 3) continue; let s = 0; for (const v of m) s += v / n; const kern = []; m.forEach((v, i) => { if (v / n > .92) kern.push(i); }); const d = s / m.length; let z = 0; for (let i = 0; i < m.length; i++) { m[i] = m[i] / n - d; z += m[i] * m[i]; } muster[k + p] = { m, w, h, sp, s, kern, n: Math.sqrt(z), k };
  }
  /* Ein Fähnchen, an dessen Hals kein Kopf steht, verrät einen übersehenen Kopf */
  const waisen = L.syms.filter(s => s.staff >= 0 && cls(s) === 'flag' && (tok.get(s.i)?.real.p ?? 0) >= .8).filter(f => { const sp = L.staves[f.staff].sp; return !L.syms.some(s => s.staff === f.staff && da(s) && /^note_/.test(cls(s)) && anFahne(f, s.box, sp)); });
  for (const [k, st] of L.staves.entries()) for (const M of Object.values(muster)) {
    if (Math.abs(M.sp - st.sp) > st.sp * .1) continue; const p0 = +Object.keys(muster).find(q => muster[q] === M).at(-1), mitte = (st.y0 + st.y1) / 2, hier = L.syms.filter(s => s.staff === k && da(s) && /^(note|rest|clef|accid|meterSig|keySig|dynam|fermata|barLine|artic)/.test(cls(s)));
    for (const [bi, t] of st.bars.entries()) { const b = L.syms[t].box, x0 = Math.round(b[0] + (bi ? .6 : 4) * st.sp), x1 = Math.round(b[2] - 1.4 * st.sp); for (let pos = -8; pos <= 8; pos++) { if (Math.abs(pos) % 2 !== p0) continue; const cy = mitte - pos * st.sp / 2, y = Math.round(cy - M.h / 2); for (let x = x0; x < x1; x++) {
      const cx = x + (M.w >> 1); if (M.k === 'voll' ? !dunkel(cx, Math.round(cy)) || !dunkel(cx - 3, Math.round(cy)) || !dunkel(cx + 3, Math.round(cy)) : false) continue; let s = 0, z = 0; for (let j = 0, i = 0; j < M.h; j++) { const o = (y + j) * B + x; for (let q = 0; q < M.w; q++, i++) if (data[o + q] < GRENZE) { s++; z += M.m[i]; } } if (s < M.s * .6) continue; const N = M.w * M.h, v = z / (Math.sqrt(s * (1 - s / N)) * M.n); const waise = v < .84 && v > .7 && M.k === 'voll' && waisen.some(f => f.staff === k && anFahne(f, [x, y, x + M.w, y + M.h], st.sp)); if (v < .84 && !waise) { /* Neben anderen Hälsen und Fähnchen passt die Schablone schlechter. Dann muss der Kopf selbst lückenlos schwarz sein. */ const paar = v < .75 && hier.some(s => /^note_/.test(cls(s)) && Math.abs(s.box[0] - x) < .2 * st.sp && Math.abs((s.box[1] + s.box[3]) / 2 - cy) < 5.2 * st.sp); if (v < (paar ? .64 : .73) || M.k !== 'voll' || M.kern.length < N * .3) continue; let f = 0; for (const i of M.kern) if (data[(y + (i / M.w | 0)) * B + x + i % M.w] < GRENZE) f++; if (f < M.kern.length * .97) continue; }
      if (hier.some(s => Math.min(s.box[2], x + M.w) - Math.max(s.box[0], x) > .25 * M.w && Math.min(s.box[3], y + M.h) - Math.max(s.box[1], y) > .3 * M.h)) continue; neu.push({ v, k, bar: bi, pos, art: M.k, box: [x - 1, y, x + M.w + 1, y + M.h], cx, cy }); } } }
  }
  const aus = []; for (const q of neu.sort((a, b) => b.v - a.v)) { if (aus.some(o => o.k === q.k && Math.abs(o.cx - q.cx) < q.box[2] - q.box[0] && Math.abs(o.cy - q.cy) < q.box[3] - q.box[1])) continue;
    /* ohne Hals keine Note */
    const sp = L.staves[q.k].sp, lang = (x, s) => { let y = Math.round(q.cy), l = 0, n = 0; while (l < 2 && n < sp * 5) { y += s; n++; if (dunkel(x, y)) l = 0; else l++; } return n; }; let hals = 0; for (let d = -Math.round(.4 * sp); d <= .2 * sp; d++) hals = Math.max(hals, lang(Math.round(q.box[2]) + d, -1), lang(Math.round(q.box[0]) - d, 1)); if (hals < 2.6 * sp) continue; aus.push(q);
  }
  const vorlage = L.syms.find(s => s.staff >= 0 && da(s) && /^note_/.test(cls(s))); for (const q of aus) { const i = L.syms.length, c = q.art === 'voll' ? 'note_quarter' : 'note_half'; q.i = i; L.syms.push(Object.assign(Object.create(Object.getPrototypeOf(vorlage)), vorlage, { i, cls: c, box: q.box, p: q.v, staff: q.k, bar: q.bar, attrs: { stem_dir: '<na>', dots: '<na>' }, cand: false, det: i })); tok.set(i, { real: { p: .8 }, cls: { v: c, p: q.v }, dots: { v: 0, p: .5 }, pos: { v: q.pos, p: 1 }, voice: { v: 1, p: .5 }, tup: { v: 'none', p: .5 }, alter: { v: 'key', p: .5 }, grace: { v: 'none', p: 1 }, chord: 0, tie: 0, onset: null, onset_p: 0, gefunden: true }); }
  /* Zwischen zwei Noten einer Triole ist auch die nachgetragene eine Triole */
  for (const q of aus) { const l = L.syms.filter(s => s.i !== q.i && s.staff === q.k && s.bar === q.bar && da(s) && /^note_/.test(cls(s)) && Math.abs(Number(s.cx) - q.cx) > q.box[2] - q.box[0]).sort((a, b) => a.cx - b.cx), v = l.filter(s => s.cx < q.cx).at(-1), n = l.find(s => s.cx > q.cx), a = v && tok.get(v.i).tup, b = n && tok.get(n.i).tup; if (a && b && a.v !== 'none' && a.v === b.v) tok.get(q.i).tup = { ...a }; }
  return aus;
}
/* Übersehene Vorzeichen: Aus den sicher erkannten Kreuzen, Bes und Auflösungszeichen derselben Seite werden Schablonen, damit wird links neben den Noten nachgesehen. */
const ANKER = { flat: .46, sharp: 0, natural: 0 };
function sucheVorzeichen({ layout: L, tok }, { data, width: B, height: H }) {
  const art = s => tok.get(s.i)?.cls.v ?? s.cls, p = s => tok.get(s.i)?.real.p ?? 0, note = s => /^note_/.test(art(s)) && p(s) >= .5, muster = {}, neu = [];
  const bild = (x0, y0, w, h) => { const a = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = x0 + x, Y = y0 + y; a[y * w + x] = X >= 0 && X < B && Y >= 0 && Y < H && data[Y * B + X] < GRENZE ? 1 : 0; } return a; };
  for (const k of ['flat', 'sharp', 'natural']) {
    const l = L.syms.filter(s => s.staff >= 0 && art(s) === 'accid_' + k && p(s) > .9).map(s => ({ s, sp: L.staves[s.staff].sp, w: s.box[2] - s.box[0], h: s.box[3] - s.box[1] })); if (!l.length) continue; const mitte = f => { const q = l.map(f).sort((a, b) => a - b); return q[q.length >> 1]; }, w = Math.round(mitte(q => q.w)), h = Math.round(mitte(q => q.h)), sp = mitte(q => q.sp);
    /* Zeichen auf einer Linie und im Zwischenraum sehen verschieden aus, die Notenlinien laufen anders hindurch */
    const je = [[], []]; for (const { s } of l.filter(q => Math.abs(q.w - w) < sp * .3 && Math.abs(q.h - h) < sp * .4)) { const st = L.staves[s.staff], cy = (s.box[1] + s.box[3]) / 2 + ANKER[k] * sp, pos = Math.round((cy - (st.y0 + st.y1) / 2) / (sp / 2)); const q = je[Math.abs(pos) % 2]; if (q.length < 8) q.push(bild(Math.round((s.box[0] + s.box[2]) / 2 - w / 2), Math.round((s.box[1] + s.box[3]) / 2 - h / 2), w, h)); }
    const t = je.map(q => { if (!q.length) return null; const m = new Float32Array(w * h); for (const a of q) for (let i = 0; i < m.length; i++) m[i] += a[i] / q.length; let s = 0, z = 0; for (const v of m) s += v; const d = s / m.length; for (let i = 0; i < m.length; i++) { m[i] -= d; z += m[i] * m[i]; } return { m, n: Math.sqrt(z), s }; }); muster[k] = { w, h, sp, t };
  }
  /* Übereinstimmung von 0 bis 1. Die Schablone hat den Mittelwert 0, deshalb zählen nur die dunklen Punkte. */
  let F = null, FB = 0, FX = 0, FY = 0; const fenster = (x0, y0, x1, y1) => { FX = x0; FY = y0; FB = x1 - x0; F = bild(x0, y0, FB, y1 - y0); }, passt = (M, t, x, y) => { let s = 0, z = 0; const N = M.w * M.h; for (let j = 0, i = 0; j < M.h; j++) { let o = (y - FY + j) * FB + x - FX; for (let k = 0; k < M.w; k++, i++, o++) if (F[o]) { s++; z += t.m[i]; } } return s && s < N && s < t.s * 1.9 ? z / (Math.sqrt(s * (1 - s / N)) * t.n) : 0; };
  for (const n of [...L.syms].sort((a, b) => a.box[1] - b.box[1])) {
    if (n.staff < 0 || !note(n) || tok.get(n.i).grace?.v !== 'none') continue; const st = L.staves[n.staff], sp = st.sp, cy = (n.box[1] + n.box[3]) / 2, cx = (n.box[0] + n.box[2]) / 2, pos = Math.round((cy - (st.y0 + st.y1) / 2) / (sp / 2)), par = Math.abs(pos) % 2;
    if (L.syms.some(s => /^accid_/.test(art(s)) && p(s) >= .5 && s.staff === n.staff && Math.abs((s.box[1] + s.box[3]) / 2 + (ANKER[art(s).slice(6)] ?? 0) * sp - cy) < .45 * sp && n.box[0] - s.box[2] > -.5 * sp && n.box[0] - s.box[2] < 5 * sp)) continue;
    let best = null; const links = Math.max(...L.syms.filter(s => note(s) && s.staff === n.staff && s.box[2] < n.box[0] - .2 * sp && Math.abs((s.box[1] + s.box[3]) / 2 - cy) < 1.2 * sp).map(s => +s.box[2]), n.box[0] - 4.8 * sp, st.x0), hoch = Math.max(0, ...Object.values(muster).map(M => M.h)); if (n.box[0] + .5 * sp - links < 4) continue; fenster(Math.round(links) - 1, Math.round(cy - hoch * 1.2), Math.ceil(n.box[0] + .5 * sp) + 2, Math.round(cy + hoch * 1.2));
    for (const [k, M] of Object.entries(muster)) { if (Math.abs(M.sp - sp) > sp * .12) continue; const t = M.t[par] || M.t[1 - par], strafe = M.t[par] ? 0 : .06, my = Math.round(cy - ANKER[k] * sp - M.h / 2); for (let x = Math.round(links); x <= n.box[0] - M.w + .25 * sp; x++) for (const dy of [0, -1, 1, -2, 2]) { const v = passt(M, t, x, my + dy) - strafe - Math.abs(dy) * .01 - Math.max(0, n.box[0] - x - M.w - 2 * sp) / sp * .05; if (!best || v > best.v) best = { v, k, box: [x, my + dy, x + M.w, my + dy + M.h] }; } }
    const vor = best && L.syms.find(s => /^accid_/.test(art(s)) && p(s) > .12 && p(s) < .5 && s.staff === n.staff && Math.min(s.box[2], best.box[2]) - Math.max(s.box[0], best.box[0]) > .4 * sp); if (!best) continue;
    /* Steht dasselbe Zeichen im selben Akkord schon eine Oktave höher oder tiefer, genügt ein schwächerer Treffer */
    const okt = best.v < .72 && L.syms.some(o => o !== n && o.staff === n.staff && note(o) && Math.abs((o.box[0] + o.box[2]) / 2 - cx) < sp && Math.abs(Math.abs((o.box[1] + o.box[3]) / 2 - cy) / (sp / 2) - 7) < .5 && [...neu.map(q => q.box.concat(q.k)), ...L.syms.filter(s => art(s) === 'accid_' + best.k && p(s) >= .5 && s.staff === n.staff).map(s => s.box.concat(best.k))].some(z => z[4] === best.k && Math.abs((z[1] + z[3]) / 2 + ANKER[best.k] * sp - (o.box[1] + o.box[3]) / 2) < .5 * sp && o.box[0] - z[2] > -.5 * sp && o.box[0] - z[2] < 5 * sp));
    if (best.v < (okt ? .6 : vor ? .58 : .72)) continue;
    /* Nicht noch einmal nehmen, was schon als Zeichen oder als Teil der Vorzeichnung erkannt ist */
    const bx = best.box, deckt = s => { const a = Math.min(s.box[2], bx[2]) - Math.max(s.box[0], bx[0]), b = Math.min(s.box[3], bx[3]) - Math.max(s.box[1], bx[1]); return a > .35 * (bx[2] - bx[0]) && b > .4 * (bx[3] - bx[1]); }; if (L.syms.some(s => p(s) >= .5 && /^(accid|note|rest|clef|meterSig|barLine)/.test(art(s)) && deckt(s))) continue;
    neu.push({ n, k: best.k, box: bx, v: best.v });
  }
  const da = []; for (const q of neu.sort((a, b) => b.v - a.v)) { if (da.some(o => o.n.staff === q.n.staff && Math.abs(o.box[0] - q.box[0]) < 3 && Math.abs(o.box[1] - q.box[1]) < 3)) continue; da.push(q); const i = L.syms.length; L.syms.push(Object.assign(Object.create(Object.getPrototypeOf(q.n)), q.n, { i, cls: 'accid_' + q.k, box: q.box, p: q.v, attrs: {}, cand: false })); tok.set(i, { real: { p: .75 }, cls: { v: 'accid_' + q.k, p: q.v } }); }
  return da;
}
function kreuzOderNicht({ data, width: B }, [x0, y0, x1, y1], st) {
  const a = Math.round(x0), b = Math.round(x1), w = b - a, h = y1 - y0, halb = Math.round(w * .5), linie = y => { const q = (y - st.y0) / ((st.y1 - st.y0) / 4); return q > -.2 && q < 4.2 && Math.abs(q - Math.round(q)) < .16; }; if (h < st.sp * 2 || w < st.sp * .45) return null;
  const zaehl = (von, bis) => { let l = 0, r = 0, n = 0; for (let y = Math.round(von); y < bis; y++) { if (linie(y)) continue; n++; let L = 0, R = 0; for (let x = a; x < b; x++) if (data[y * B + x] < GRENZE) x - a < halb ? L++ : R++; if (L) l++; if (R) r++; } return n < 3 ? null : [l / n, r / n]; }, o = zaehl(y0 + 1, y0 + h * .17), u = zaehl(y1 - h * .17, y1 - 1); if (!o || !u) return null;
  if (o[0] > .8 && o[1] < .2 && u[1] > .8 && u[0] < .2) return 'natural'; if (o[1] > .8 && o[0] < .2 && u[0] > .8 && u[1] < .2) return 'sharp'; return null;
}
function beOderNicht({ data, width: B }, [x0, y0, x1, y1], sp) {
  const l = []; for (let x = Math.round(x0 - 1); x <= x1 + 1; x++) { let an = -1, best = null; for (let y = Math.round(y0 - .3 * sp); y <= y1 + .3 * sp; y++) { const d = data[y * B + x] < GRENZE; if (d && an < 0) an = y; if ((!d || y + 1 > y1 + .3 * sp) && an >= 0) { if (!best || y - an > best[1] - best[0]) best = [an, y]; an = -1; } } if (!best || best[1] - best[0] < 1.55 * sp) continue; const v = l.at(-1); if (v && x - v.x1 < 2) { v.x1 = x; v.o = Math.min(v.o, best[0]); v.u = Math.max(v.u, best[1]); } else l.push({ x0: x, x1: x, o: best[0], u: best[1] }); }
  if (l.length === 1 && l[0].x1 - l[0].x0 < .35 * sp) return 'flat'; if (l.length === 2 && l[1].x0 - l[0].x0 > .35 * sp && l[1].x0 - l[0].x0 < 1.1 * sp && l[1].u - l[0].u > .25 * sp && l[1].o - l[0].o > .25 * sp) return 'natural'; if (l.length === 2 && l[1].x0 - l[0].x0 > .3 * sp && l[1].x0 - l[0].x0 < 1.1 * sp && l[0].o - l[1].o > .1 * sp) return 'sharp'; return null;
}
/* Liegt zwischen diesen beiden Noten irgendwo ein dünner Strich, der keine Notenlinie ist? */
const spur = (L, { data, width: B, height: H }) => (a, z) => {
  const st = L.staves[a.staff], sp = st.sp, x0 = a.box[2] + .7 * sp, x1 = z.box[0] - .7 * sp, cy = a.cy; if (x1 - x0 < sp) return true;
  for (const s of [-1, 1]) { let da = 0; for (let k = 1; k < 10; k++) { const x = Math.round(x0 + (x1 - x0) * k / 10); let an = -1; for (let q = .3 * sp; q <= 2.7 * sp; q++) { const y = Math.round(cy + s * q), d = y > 0 && y < H && data[y * B + x] < 170; if (d && an < 0) an = q; else if (!d && an >= 0) { const m = cy + s * (an + q - 1) / 2, l = (m - st.y0) / sp; if (q - an < sp * .4 && !(l > -.3 && l < 4.3 && Math.abs(l - Math.round(l)) < .17)) { da++; break; } an = -1; } } } if (da >= 5) return true; } return false;
};
export function messeNach(rd, bild) {
  const { layout: L, tok } = rd; if (!bild?.data) return; rd.spur = spur(L, bild); suchePausen({ layout: L, tok }, bild); sucheKoepfe({ layout: L, tok }, bild); const HALS = haelse({ layout: L, tok }, bild), FAHNEN = ['note_quarter', 'note_eighth', 'note_16th', 'note_32nd'];
  for (const [i, l] of HALS) {
    const s = L.syms[i], r = tok.get(i), g = s.attrs.stem_dir, m = l.length > 1 ? 'both' : l[0].auf ? 'up' : 'down'; r.haelse = l;
    if (m !== 'both') r.hals = m; else if (g !== 'up' && g !== 'down') { const [a, b] = l, viel = Math.abs(a.koepfe.length - b.koepfe.length); r.hals = g === 'both' || !viel && a.koepfe.length === 1 ? 'both' : (a.koepfe.length >= b.koepfe.length) === a.auf ? 'up' : 'down'; }
    /* Zwei Hälse an einem Kopf: Jede Stimme hat ihren eigenen Wert, etwa Viertel oben und Achtel unten */
    if (r.gefunden && r.cls.v === 'note_quarter') { const n = Math.min(3, Math.max(...l.map(h => h.n))); if (n) r.cls = { ...r.cls, v: FAHNEN[n] }; }
    if (r.hals === 'both') { const w = FAHNEN.indexOf(r.cls.v), A = l.find(h => h.auf), Z = l.find(h => !h.auf), a = A?.n, b = Z?.n; if (w >= 0 && a !== undefined && b !== undefined && a !== b && (a === w ? Z.klar : b === w && A.klar) && Math.max(a, b) < 4) { r.typAuf = FAHNEN[a]; r.typAb = FAHNEN[b]; } }
  }
  /* Kreuz oder Auflösungszeichen: Beim Auflösungszeichen ragt oben nur der linke und unten nur der rechte Strich heraus, beim Kreuz ist es umgekehrt. */
  for (const s of L.syms) { const r = tok.get(s.i), c = r?.cls.v; if (s.staff < 0 || !(r?.real.p >= .5) || c !== 'accid_sharp' && c !== 'accid_natural') continue; const w = kreuzOderNicht(bild, s.box, L.staves[s.staff]); if (w && 'accid_' + w !== c) { r.cls = { ...r.cls, v: 'accid_' + w, war: c }; } }
  /* Be oder Auflösungszeichen: Das Be hat einen langen Strich, das Auflösungszeichen zwei, der rechte reicht tiefer. In Klammern verwechselt das Modell sie. */
  for (const s of L.syms) { const r = tok.get(s.i), c = r?.cls.v; if (s.staff < 0 || !(r?.real.p >= .5) || !/^accid_(flat|natural|sharp)$/.test(c) || c === 'accid_sharp' && s.box[2] - s.box[0] < 1.38 * L.staves[s.staff].sp || c !== 'accid_sharp' && r.cls.p > .9 && (!r.cls.det || r.cls.det === c)) continue; const w = beOderNicht(bild, s.box.map(Number), L.staves[s.staff].sp); if (w && 'accid_' + w !== c) r.cls = { ...r.cls, v: 'accid_' + w, war: c }; }
  const da = sucheVorzeichen({ layout: L, tok }, bild);
  for (const s of L.syms) {
    const r = tok.get(s.i); if (!r || r.real.p < .5 || s.staff < 0) continue; const c = r.cls.v, st = L.staves[s.staff], sp = st.sp, draussen = s.box[1] > st.y1 - .1 * sp || s.box[3] < st.y0 + .1 * sp, setz = v => { r.cls = { ...r.cls, v, war: c }; };
    if ((c === 'note_whole' || c === 'note_half') && draussen) { /* Ohne die Notenlinie, die an den Kasten stößt */ const f = fermate(bild, s.cy > st.y1 ? [s.box[0], Math.max(s.box[1], st.y1 + .32 * sp), s.box[2], s.box[3]] : [s.box[0], s.box[1], s.box[2], Math.min(s.box[3], st.y0 - .32 * sp)], sp) || fermate(bild, s.box, sp); if (f) { setz('fermata'); r.seite = f; } else if (!hatHilfslinie(s, r, st, bild)) { if (s.box[2] - s.box[0] > 1.8 * sp && s.box[3] - s.box[1] > 1.1 * sp) { setz('fermata'); r.seite = s.cy > (st.y0 + st.y1) / 2 ? 2 : 1; } else r.real = { ...r.real, p: 0 }; } }
    else if (/^note_/.test(c) && !hatHilfslinie(s, r, st, bild)) { r.real = { ...r.real, p: 0 }; }
    else if (c === 'fermata') { const f = fermate(bild, s.box, sp); r.seite = f || (s.cy > (st.y0 + st.y1) / 2 ? 2 : 1); if (!f) { const b = bogen(bild, s.box, sp), t = tinte(bild, s.box, 0); if (b && t && t.voll(.38, .62, .5, .95) < .04) setz('curve'); else if (L.syms.some(o => o !== s && o.staff === s.staff && tok.get(o.i)?.real.p > .5 && /^note_/.test(tok.get(o.i).cls.v) && Math.min(o.box[2], s.box[2]) - Math.max(o.box[0], s.box[0]) > sp * .5 && Math.min(o.box[3], s.box[3]) - Math.max(o.box[1], s.box[1]) > sp * .35)) r.real = { ...r.real, p: 0 }; } }
    else if (/^artic_(acc|ten|marc)$/.test(c)) { const t = tinte(bild, s.box, 0); if (!t) continue; if (t.h < sp * .42 && t.w > sp * .7) { if (c !== 'artic_ten') setz('artic_ten'); } else if (c === 'artic_ten' && t.h > sp * .62) setz('artic_acc'); }
  }
}
/* Hälse am Bild: Wo ein Notenkopf seinen Hals hat, in welche Richtung er zeigt, wer sich einen Hals teilt und wie viele Fähnchen oder Balken an der Spitze sitzen.
   Gibt je Symbol eine Liste { x, yt, yb, auf, n, kopf } zurück, höchstens einen Hals nach oben und einen nach unten. */
export function haelse({ layout: L, tok }, { data, width: B, height: H }) {
  const dunkel = (x, y) => x >= 0 && x < B && y >= 0 && y < H && data[y * B + x] < GRENZE, aus = new Map(), alle = [], fertig = [];
  const lauf = (x, y, s) => { let luecke = 0, letzt = y; for (let k = 0; k < H; k++) { y += s; if (dunkel(x, y)) { letzt = y; luecke = 0; } else if (++luecke > 1) break; } return letzt; };
  const koepfe = L.syms.filter(s => s.staff >= 0 && tok.get(s.i)?.real.p >= .5 && /^note_(?!whole|breve)/.test(tok.get(s.i).cls.v));
  for (const s of koepfe) {
    /* Ist der Kasten viel höher als ein Kopf, gilt die Höhe, die zur gelesenen Tonstufe gehört */
    const st = L.staves[s.staff], sp = st.sp, [x0, , x1] = s.box, roh = (s.box[1] + s.box[3]) / 2, pos = tok.get(s.i).pos?.v, soll = (st.y0 + st.y1) / 2 - pos * sp / 2, cy = Math.round(s.box[3] - s.box[1] > 1.35 * sp && Math.abs(soll - roh) < .45 * sp ? soll : roh), best = [];
    /* Regel: rechts am Kopf geht der Hals nach oben, links nach unten. Nur bei versetzten Köpfen (Sekunden) ist es umgekehrt. */
    const such = (a, b, r) => { let w = null; for (let x = Math.round(a); x <= Math.round(b); x++) { let y = null; for (const d of [0, -r, r, -2 * r, 2 * r, -3 * r, 3 * r]) if (dunkel(x, cy + d)) { y = cy + d; break; } if (y === null) continue; const yt = lauf(x, y, -1), yb = lauf(x, y, 1), l = r > 0 ? cy - yt : yb - cy; if (l < 2.1 * sp) continue; if (!w || l > w.l) w = { v: x, b: x, yt, yb, l }; else if (l >= w.l - 2) w.b = x; } return w; }, RE = [x1 - .4 * sp, x1 + .2 * sp], LI = [x0 - .2 * sp, x0 + .4 * sp];
    const auf = such(...RE, 1), ab = such(...LI, -1); if (auf) best.push({ ...auf, x: Math.round((auf.v + auf.b) / 2), rechts: true }); if (ab) best.push({ ...ab, x: Math.round((ab.v + ab.b) / 2), rechts: false });
    if (!best.length) { const u = such(...RE, -1), o = such(...LI, 1), w = !u ? o : !o ? u : u.l > o.l ? u : o; if (w) best.push({ ...w, x: Math.round((w.v + w.b) / 2), rechts: w === o }); }
    for (const h of best) alle.push({ s, sp, ...h });
  }
  /* Köpfe an derselben Linie gehören zusammen */
  const linien = []; for (const h of alle.sort((a, b) => a.x - b.x)) { const l = linien.find(l => l.sys === L.staves[h.s.staff].system && Math.abs(l.x - h.x) <= Math.max(2, h.sp * .16) && Math.min(l.yb, h.yb) - Math.max(l.yt, h.yt) > h.sp * 1.2); if (l) { l.k.push(h); l.yt = Math.min(l.yt, h.yt); l.yb = Math.max(l.yb, h.yb); } else linien.push({ x: h.x, yt: h.yt, yb: h.yb, sp: h.sp, sys: L.staves[h.s.staff].system, k: [h] }); }
  for (const l of linien) {
    const ST = [...new Set(l.k.map(h => h.s.staff))].map(k => L.staves[k]), c = l.k.map(h => h.s.cy), oben = Math.min(...c), unten = Math.max(...c), sp = l.sp, u = oben - l.yt, d = l.yb - unten; if (Math.max(u, d) < 1.7 * sp) continue;
    /* Taktstriche und lange Linien durch mehrere Systeme sind keine Hälse */
    if (u > 1.7 * sp && d > 1.7 * sp) { /* Zwei Hälse an einer Linie: oben Hals nach oben, unten nach unten (Köpfe versetzt) */ if (l.k.length < 2) continue; }
    const teile = u > 1.7 * sp && d > 1.7 * sp ? l.k.some(h => h.rechts) && l.k.some(h => !h.rechts) ? [[true, l.k.filter(h => h.rechts)], [false, l.k.filter(h => !h.rechts)]] : [[true, l.k.filter(h => h.s.cy <= (oben + unten) / 2)], [false, l.k.filter(h => h.s.cy > (oben + unten) / 2)]] : [[u > d, l.k]];
    for (const [auf, k] of teile) {
      if (!k.length) continue; const tip = auf ? l.yt : l.yb, r = auf ? 1 : -1, weit = Math.min(3.3 * sp, Math.max(.8 * sp, Math.abs((auf ? Math.min(...k.map(h => h.s.box[1])) : Math.max(...k.map(h => h.s.box[3]))) - tip) - .5 * sp));
      const zaehle = x => { let n = 0, an = -1; for (let q = -Math.round(.35 * sp); q <= weit + 1; q++) { const y = tip + r * q, da = q <= weit && dunkel(x, y); if (da && an < 0) an = q; else if (!da && an >= 0) { const dick = q - an, y1 = tip + r * (an + q - 1) / 2, linie = dick < sp * .34 && ST.some(st => y1 > st.y0 - sp * .25 && y1 < st.y1 + sp * .25 && Math.abs((y1 - st.y0) / ((st.y1 - st.y0) / 4) - Math.round((y1 - st.y0) / ((st.y1 - st.y0) / 4))) < .2); if (dick >= sp * .17 && !linie) n += dick > sp * 1.15 ? 2 : 1; an = -1; } } return n; };
      let klar = true; const seite = v => { const w = [.38, .5, .62].map(q => zaehle(Math.round(l.x + v * q * sp))).sort((a, b) => a - b); if (w[0] !== w[2]) klar = false; return w[1]; }, n = Math.max(seite(1), seite(-1)), hals = { x: l.x, yt: l.yt, yb: l.yb, auf, n, klar, koepfe: k.map(h => h.s.i), tip, sp, st: ST[0] }; fertig.push(hals);
      for (const h of k) { if (!aus.has(h.s.i)) aus.set(h.s.i, []); aus.get(h.s.i).push(hals); }
    }
  }
  /* Balken: Liegt zwischen den Spitzen zweier Hälse ein durchgehender dicker Strich, sind sie verbunden, sonst haben sie Fähnchen */
  for (const a of fertig) { if (!a.n) continue; const b = fertig.filter(q => q.n && q.auf === a.auf && q.x > a.x + a.sp * .6 && q.x < a.x + a.sp * 16 && Math.abs(q.tip - a.tip) < a.sp * 5 && (q.st === a.st || q.st.system === a.st.system && Math.abs(q.st.y0 - a.st.y0) < a.sp * 26)).sort((p, q) => p.x - q.x)[0]; if (!b) continue; const s = a.auf ? 1 : -1; let da = 0; const N = 28; for (let k = 1; k < N; k++) { const x = Math.round(a.x + (b.x - a.x) * k / N), y = a.tip + (b.tip - a.tip) * k / N + s * a.sp * .26; if (dunkel(x, Math.round(y)) && dunkel(x, Math.round(y + a.sp * .1)) && dunkel(x, Math.round(y - a.sp * .1))) da++; } if (da > (N - 1) * .9) { a.re = true; b.li = true; } }
  return aus;
}
/* Lange Gabeln (crescendo, decrescendo), die das Modell übersehen hat: zwei gerade dünne Striche, die an einem Ende zusammenlaufen und sich zum anderen gleichmäßig öffnen. */
export function sucheGabeln({ layout: L }, { data, width: B, height: H }, da) {
  const aus = [], dunkel = (x, y) => data[y * B + x] < 200;
  for (const [k, st] of L.staves.entries()) for (const oben of [true, false]) {
    const sp = st.sp, nachbar = L.staves.filter(o => o !== st && (oben ? o.y1 < st.y0 : o.y0 > st.y1)).map(o => oben ? o.y1 : o.y0), ya = Math.max(1, Math.round(oben ? Math.max(st.y0 - 6.5 * sp, ...nachbar.map(v => v + sp)) : st.y1 + .28 * sp)), yb = Math.min(H - 2, Math.round(oben ? st.y0 - .28 * sp : Math.min(st.y1 + 7.5 * sp, ...nachbar.map(v => v - sp)))), xa = Math.max(0, Math.round(st.x0)), xb = Math.min(B - 1, Math.round(st.x1 + sp)); if (yb - ya < sp) continue;
    /* Dünne, fast waagerechte Striche verfolgen */
    let offen = []; const fertig = [], zu = t => { if (t.p.length * 2 > sp * 2.6) fertig.push(t); };
    for (let x = xa; x <= xb; x += 2) { const l = []; for (let y = ya; y <= yb; y++) if (dunkel(x, y)) { let e = y; while (e <= yb + 4 && dunkel(x, e)) e++; if (e - y <= sp * .3) l.push((y + e - 1) / 2); y = e; } const neu = [];
      for (const t of offen) { const erw = t.y + t.s * (x - t.x), i = l.reduce((b, v, i) => v !== null && Math.abs(v - erw) < sp * .13 + .6 && (b < 0 || Math.abs(v - erw) < Math.abs(l[b] - erw)) ? i : b, -1); if (i >= 0) { const v = l[i]; l[i] = null; t.p.push([x, v]); const a = t.p[Math.max(0, t.p.length - 24)]; t.s = t.p.length > 6 ? (v - a[1]) / (x - a[0]) : 0; t.x = x; t.y = v; neu.push(t); } else if (x - t.x <= sp * .55) neu.push(t); else zu(t); }
      for (const v of l) if (v !== null) neu.push({ p: [[x, v]], x, y: v, s: 0 }); offen = neu; } offen.forEach(zu);
    /* Schwillt es an und gleich wieder ab, knickt der Strich in der Mitte. Dort wird er geteilt. */
    for (const t of [...fertig]) { const [a, b] = [t.p[0], t.p.at(-1)]; let w = 0, wo = 0; t.p.forEach(([x, y], i) => { const d = Math.abs(y - a[1] - (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])); if (d > w) { w = d; wo = i; } }); if (w > sp * .22 && wo > 8 && wo < t.p.length - 8) fertig.push({ p: t.p.slice(0, wo - 1) }, { p: t.p.slice(wo + 2) }); }
    const gerade = fertig.map(t => { const n = t.p.length, mx = t.p.reduce((a, p) => a + p[0], 0) / n, my = t.p.reduce((a, p) => a + p[1], 0) / n; let xx = 0, xy = 0; for (const [x, y] of t.p) { xx += (x - mx) ** 2; xy += (x - mx) * (y - my); } const m = xy / xx, y = x => my + m * (x - mx), r = Math.sqrt(t.p.reduce((a, [x, v]) => a + (v - y(x)) ** 2, 0) / n); return { x0: t.p[0][0], x1: t.p.at(-1)[0], y, m, r }; }).filter(t => t.r < sp * .09 + .3 && Math.abs(t.m) < .16);
    /* Unterbrochene Striche, die in einer Flucht liegen, gehören zusammen */
    for (const a of [...gerade].sort((a, b) => a.x0 - b.x0)) for (let da = true; da;) { da = false; for (const b of gerade) { const g = b.x0 - a.x1; if (b === a || a.x1 - a.x0 < 4 * sp || g < 0 || g > 1.6 * sp || Math.abs(a.m - b.m) > .012 || Math.abs(a.y(b.x0) - b.y(b.x0)) > sp * .16) continue; const x0 = a.x0, y0 = a.y(x0), x1 = b.x1, m = (b.y(x1) - y0) / (x1 - x0); Object.assign(a, { x1, m, y: x => y0 + m * (x - x0) }); gerade.splice(gerade.indexOf(b), 1); da = true; break; } }
    for (const a of gerade) for (const b of gerade) { if (a === b || a.y((a.x0 + a.x1) / 2) >= b.y((a.x0 + a.x1) / 2)) continue; const x0 = Math.max(a.x0, b.x0), x1 = Math.min(a.x1, b.x1), lang = Math.max(a.x1, b.x1) - Math.min(a.x0, b.x0); if (x1 - x0 < lang * .8 || x1 - x0 < sp * 2.6) continue; const li = b.y(x0) - a.y(x0), re = b.y(x1) - a.y(x1), eng = Math.min(li, re), weit = Math.max(li, re), auf = re > li; if (eng > sp * .75 || eng < -sp * .2 || weit < sp * .55 || weit > sp * 2.8 || weit - eng < sp * .4) continue;
      /* Die Spitze liegt dort, wo sich die beiden Geraden treffen, und muss nah am Ende der Striche sein */
      const spitze = x0 + (x1 - x0) * -li / (re - li); const fern = sp * (eng < sp * .36 ? 14 : 9); if (auf ? x0 - spitze > lang * .75 || x0 - spitze > fern : spitze - x1 > lang * .75 || spitze - x1 > fern) continue; if (eng > sp * .3 && Math.abs(a.m + b.m) > .05) continue;
      const box = [Math.min(a.x0, b.x0), Math.min(a.y(x0), a.y(x1)), Math.max(a.x1, b.x1), Math.max(b.y(x0), b.y(x1))]; if ([...da, ...aus.map(q => q.box)].some(d => Math.min(d[2], box[2]) - Math.max(d[0], box[0]) > .4 * Math.min(lang, d[2] - d[0]) && Math.min(d[3], box[3]) - Math.max(d[1], box[1]) > -sp * .6)) continue; aus.push({ staff: k, box, w: auf ? '<' : '>', oben }); }
  }
  return aus;
}
