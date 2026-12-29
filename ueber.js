/* Was über den Systemen steht: Taktzahlen, Marken, Abschnitte, Tempoworte, Lautstärken und Akkorde.
   Gelesen wird es als Schrift, hier bekommt jedes Stück seine Bedeutung und seinen Platz im Takt. */
import { dauer, laenge, soll, geteilt } from './noten.js';
const DYN = /^(p{1,3}|m[pf]|f{1,3}|sfz?|s?fp|sp)$/, ABSCHNITT = /(vers\b|strophe|refrain|chorus|bridge|zwischenspiel|vorspiel|nachspiel|intro|interlude|coda|schluss|ending|outro|\bteil\b)/i;
export const TEMPO = /^((poco|molto|un poco|meno|più|piu|sempre|subito|etwas|sehr|nicht zu|nicht|zu|ziemlich|recht|con|assai|mit)\s+)*(rit|ritard|ritardando|rall|rallentando|accel|accelerando|a tempo|tempo|mosso|andante|andantino|allegro|allegretto|adagio|moderato|largo|lento|vivace|presto|maestoso|cantabile|moto|langsam|rasch|munter|heiter|m(ä|a|ae)(ß|ss)ig|innig|getragen|gehend|schnell|lebhaft|ruhig|bewegt|frei|breit|feierlich|majestätisch)\b/i;
const WORT = /\b(solo|soli|tutti|unis|unisono|chor|frauen|männer|a cappella|cresc|decresc|dim|diminuendo|fine|d\.? ?[cs]\.?|da capo|dal segno|coda|segno|dolce|legato|staccato|marcato|espr|espressivo|sostenuto|tenuto|gesummt|summen|gesprochen|instrumental|klavier|orgel|wdh|wiederholung|möglich|freiwillig)\b/i;
const AKKORD = /^([A-H])([b#]?)(maj|min|dim|aug|m|\+|°|ø)?(%|[245679]|1[13])?((?:sus|add)\d)?(\((?:sus|add|no|b|#)?\d{0,2}\))?(?:\/([A-H])([b#]?))?$/;
/* Aus dem Gelesenen einen Akkord machen: „F(SuS4)“ wird „F(sus4)“ */
export function akkord(w) { let t = w.replace(/♭/g, 'b').replace(/♯/g, '#').replace(/s+us+/gi, 'sus').replace(/add/gi, 'add').replace(/susA\b/, 'sus4').replace(/^([A-H])69$/, '$1b9').replace(/\((sus\d)$/, '($1)').replace(/^([A-H][b#]?m?\d*)sus(\d)\)$/, '$1(sus$2)').replace(/\s+/g, '').replace(/^([A-H][b#]?)[0o](?=7)/, '$1°'); return AKKORD.test(t) ? t : null; }
/* Wörter einer Zeile mit ihrem Ort */
const woerter = z => { const aus = []; let w = null; for (const c of z.zeichen) { if (/\s/.test(c.c)) { w = null; continue; } if (!w) aus.push(w = { t: '', x: c.x }); w.t += c.c; w.x1 = c.x; } return aus; };
/* zeilen: gelesene Schrift über einem System. band: { x0, y1, sp } der obersten Linie. */
export function deute(zeilen, band) {
  const aus = [], sp = band.sp, d = z => (band.y0 - (z.y0 + z.y1) / 2) / sp; zeilen = zeilen.filter(z => { if (!z.bruch) return true; aus.push({ art: 'akkord', w: z.text, br: 1, o: [z.x0, z.oben ?? z.y0, z.x1, z.y1].map(v => Math.round(v * 10) / 10), x: z.x0, m: (z.x0 + z.x1) / 2, y: d(z) }); return false; });
  for (const z of zeilen.filter(z => z.sicher > .55 && d(z) > 0 && d(z) < 19).sort((a, b) => a.x0 - b.x0)) {
    let t = z.text.trim(), x = z.x0; const h = (z.y1 - z.y0) / sp, ab = d(z), rand = z.art === undefined && !z.marke ? (z.y1 - z.y0) * .17 : 0, ort = (a = x, b = z.x1) => [a + rand, z.y0, b - rand, z.y1].map(v => Math.round(v * 10) / 10), teil = w => { /* Steht das Wort nur in einem Teil der Zeile, gilt auch nur dessen Platz */ const roh = z.zeichen?.map(c => c.c).join('') || '', k = w.replace(/\.$/, ''), i = roh.indexOf(k); if (i < 0 || !k || i === 0 && k.length > roh.trim().length - 2) return ort(); const h = (z.y1 - z.y0) * .25, e = z.zeichen[i + k.length - 1]; return ort(i ? z.zeichen[i].x - h - rand : x, i + k.length > roh.trim().length - 2 ? z.x1 : e.x + h + rand); }, rein = (art, w) => aus.push({ art, w, x, o: art === 'tempo' ? teil(w) : ort(), m: (x + z.x1) / 2, y: ab, ...(z.kasten && art !== 'marke' ? { kasten: 1 } : {}), ...(z.bis ? { bis: z.bis } : {}), ...(z.art !== undefined ? { s: z.art.replace('k', '') } : {}) });
    const vorn = !z.marke && z.x0 < band.x0 + sp * 3 && ab < 7 && t.match(/^(\d{1,3})(\s*\(\d+\))?(?=\s|$)/); if (vorn) { aus.push({ art: 'nr', y: ab, n: +vorn[1], zwei: !!vorn[2], x, w: vorn[0].trim(), o: ort(z.x0, vorn[0].length < t.length ? z.zeichen[Math.min(vorn[0].length, z.zeichen.length - 1)]?.x ?? z.x1 : z.x1) }); t = t.slice(vorn[0].length).trim(); if (!t) continue; }
    const q = t.match(/^(\d{1,3})\s*[-–—]\s*(\d{1,3})$/); if (q) { if (+q[2] > +q[1]) aus.push({ art: 'pause', n: +q[2] - +q[1] + 1, x: (z.x0 + z.x1) / 2 }); continue; } if (/^\d+$/.test(t)) { if (ab < 2.6 && h > 2.4 && +t > 1 && +t < 65) aus.push({ art: 'pause', n: +t, x: (z.x0 + z.x1) / 2 }); continue; }
    if (z.marke) { rein('marke', t); continue; }
    if (/^[A-Z]$/.test(t) && h > 3 && ab > 7.2) { rein('marke', t); continue; } const mark = ab > 7.2 && z.sicher > .85 && t.match(/^([A-Z])\s+(?=\S)(.*)$/); if (mark && ABSCHNITT.test(mark[2])) { rein('marke', mark[1]); t = mark[2]; }
    if (z.sicher > .8 && ABSCHNITT.test(t) && t.length < 34) { rein('abschnitt', t.replace(/\.{2,}$/, '.')); continue; }
    if (z.sicher > .8 && TEMPO.test(t) && t.length < 34) { rein('tempo', t.replace(/\s*[(=♩].*$/, '').replace(/\s+[.Jqehw]\.?$/, '').replace(/[.\s_-]{2,}$/, '.').trim()); continue; }
    /* Neues Tempo mitten im Stück: „G ♩ = 130“ */
    const schlag = z.sicher > .7 && t.match(/^(?:([A-H][^\s=]*?)\s*)?[^\w=]*J?\.?\s*=\s*(\d{2,3})$/); if (schlag && +schlag[2] > 29 && +schlag[2] < 261) { const w = schlag[1] && akkord(schlag[1]); if (w) aus.push({ art: 'akkord', w, x, o: ort(x, x + (z.y1 - z.y0) * .8 * w.length), m: x + (z.y1 - z.y0) * .3, y: ab }); const gl = z.zeichen.find(c => c.c === '='); aus.push({ art: 'tempo', w: '', bpm: +schlag[2], o: ort(gl ? gl.x - (z.y1 - z.y0) * .8 : x),  x: w ? x + (z.y1 - z.y0) : x, m: x, y: ab }); continue; }
    if (/^N\.?\s?C\.?$/.test(t) && ab < 9) { rein('wort', 'N.C.'); continue; }
    if (DYN.test(t) && z.sicher > .7 && ab < 5) { rein('dyn', t); continue; }
    const ws = !/\s/.test(t) && !vorn ? [{ t, x: z.x0, x1: z.x1 }] : woerter(z).slice(vorn ? vorn[0].trim().split(/\s+/).length : 0), ak = ws.map(w => akkord(w.t)); if (ak.length && ak.every(Boolean) && ab < 11) { if (z.sicher > .7) ws.forEach((w, i) => aus.push({ art: 'akkord', w: ak[i], o: ws.length > 1 || vorn ? ort(w.x - sp * .5, w.x1 + sp * .5) : ort(), x: ws.length > 1 ? w.x - sp * .5 : x, m: ws.length > 1 ? (w.x + w.x1) / 2 : (x + z.x1) / 2, y: ab })); continue; }
    if (z.sicher > .9 && t.length < 30 && ab < 9 && (WORT.test(t) || /^alle:?$/i.test(t))) rein('wort', t);
  }
  /* Akkord über Basston: zwei Zeichen genau übereinander */
  const a = aus.filter(q => q.art === 'akkord'); for (const o of a) for (const u of a) if (o !== u && !u.weg && !o.weg && !o.w.includes('/') && Math.abs(o.x - u.x) < sp * 2 && o.y - u.y > 1.2 && o.y - u.y < 4 && /^[A-H][b#]?$/.test(u.w)) { o.w += '/' + u.w; o.y = u.y; if (o.o && u.o) o.o = [Math.min(o.o[0], u.o[0]), o.o[1], Math.max(o.o[2], u.o[2]), u.o[3]]; o.zwei = 1; u.weg = true; }
  /* Der untere Rand eines Kästchens [A] ist kein Bruchstrich: Der Buchstabe darin gehört zur Marke, nicht zum Akkord */
  for (const q of aus) if (q.art === 'akkord' && q.br && q.o) { const m = aus.find(m => m.art === 'marke' && m.w === q.w.split('/')[0] && m.o[2] > q.o[0] && m.o[0] < q.o[2] && Math.abs(q.o[1] - m.o[3]) < sp * 4.5); if (m) { q.w = q.w.split('/')[1]; delete q.br; q.o[1] = q.o[3] - sp * 2.2; } }
  return aus.filter(q => !q.weg);
}
/* Eine Gabel am Bild nachmessen: Auf welcher Seite geht sie auf? Gibt { w: '<' oder '>', x0, x1 } zurück, oder null, wenn es ein Bogen oder etwas anderes ist. bild: Bildpunkte, kasten in Punkten */
export function gabelAmBild(bild, [x0, y0, x1, y1], sp) {
  const { data, width: B, height: H } = bild, rand = sp * .35, a = Math.max(0, Math.round(y0 - rand)), b = Math.min(H - 1, Math.round(y1 + rand)), weite = [], spalten = [], N = 48; if (x1 - x0 < sp * 2) return null;
  for (let i = 0; i < N; i++) {
    const x = Math.min(B - 1, Math.max(0, Math.round(x0 + (x1 - x0) * (i + .5) / N))), laeufe = []; let an = -1; for (let y = a; y <= b + 1; y++) { const p = (y * B + x) * 4, dunkel = y <= b && data[p] + data[p + 1] + data[p + 2] < 420; if (dunkel && an < 0) an = y; else if (!dunkel && an >= 0) { laeufe.push([(an + y - 1) / 2, y - an]); an = -1; } }
    const fein = laeufe.filter(l => l[1] < sp * .55); spalten.push([x, fein]); weite.push(fein.length ? fein.at(-1)[0] - fein[0][0] : laeufe.length ? 0 : null);
  }
  const mitte = l => { const q = l.filter(v => v !== null).sort((a, b) => a - b); return q.length ? q[q.length >> 1] : null; }, t = [0, 1, 2, 3].map(k => mitte(weite.slice(k * N / 4, (k + 1) * N / 4))); if (t.some(v => v === null)) return null;
  const auf = t[3] - t[0], steigt = [0, 1, 2].filter(k => Math.sign(t[k + 1] - t[k]) === Math.sign(auf)).length; if (Math.abs(auf) < sp * .28 || steigt < 2 || Math.max(t[0], t[3]) < sp * .45) return null;
  /* Die beiden Linien von der Mitte aus bis zu ihren Enden verfolgen, der Kasten des Modells ist oft zu kurz oder zu lang */
  const dunkel = (x, y) => { const p = (y * B + x) * 4; return data[p] + data[p + 1] + data[p + 2] < 420; }, folge = (x, y, s) => { let luecke = 0, letzt = x; for (let n = 0; n < sp * 90; n++) { x += s; if (x < 0 || x >= B) break; let da = null; for (const d of [0, -1, 1, -2, 2]) { const q = Math.round(y) + d; if (q >= 0 && q < H && dunkel(x, q)) { da = q; break; } } if (da === null) { if (++luecke > 3) break; continue; } luecke = 0; letzt = x; let o = da, u = da; while (o > 0 && da - o < sp && dunkel(x, o - 1)) o--; while (u < H - 1 && u - da < sp && dunkel(x, u + 1)) u++; if (u - o < sp * .4) y += ((o + u) / 2 - y) * .5; } return letzt; };
  const start = spalten.slice(N * .3, N * .8).filter(([, f]) => f.length === 2 && f[1][0] - f[0][0] > sp * .2), von = [], bis = []; for (const [x, f] of start) for (const l of f) { von.push(folge(x, l[0], -1)); bis.push(folge(x, l[0], 1)); } const m = mitte(von), n = mitte(bis), gut = start.length > 2 && n - m > sp * 2; return { w: auf > 0 ? '<' : '>', x0: gut ? m : x0, x1: gut ? n : x1 };
}
/* Wie viele f stehen da? Die Breite sagt es sicherer als das Modell. */
export const zaehleF = (w, breite, sp) => /^f+$/.test(w) ? 'f'.repeat(breite < sp * 2.6 ? 1 : breite < sp * 3.65 ? 2 : breite < sp * 4.75 ? 3 : 4) : w;
/* Wo in einer Zeile welcher Einsatz steht. l: Ticks seit Zeilenanfang */
function einsaetzeVon(hier) {
  const einsaetze = [], breiten = []; let l = 0; for (const t of hier) { const je = new Map(), klingt = new Set(); t.sys.forEach(y => y.st.forEach(v => { let z = 0; for (const e of v) { const b = e.b?.filter(Boolean); if (b?.length && !e.ganz) { const x = Math.min(...b.map(b => b[1])); je.set(z, Math.min(je.get(z) ?? 1e9, x)); if (e.n?.length) { breiten.push(b[0][3]); klingt.add(z); } } z += dauer(e); } })); if (!je.has(0)) je.set(0, t.feld.x0 + 14); [...je].sort((a, b) => a[0] - b[0]).filter((p, i, l) => !i || p[1] > l[i - 1][1]).forEach(([z, x]) => einsaetze.push({ t, z, x, l: l + z, pause: je.size > 1 && !klingt.has(z) })); l += laenge(t); }
  return { einsaetze, breite: (breiten.sort((a, b) => a - b)[breiten.length >> 1] || 11) / 2, ende: l };
}
/* Lautstärken und Gabeln in die Takte legen. Stehen sie an mehreren Systemen gleich, gelten sie für alle.
   Steht etwas nur an einem System und singt das andere dort nach eigenen Zeichen, gilt es nur für dieses. y: Nummern der Systeme, ohne y für alle. d: Länge in Ticks */
function legeLaut(s, laut, funde) {
  const gruppe = []; s.teile.forEach((p, i) => { for (let k = 0; k < p.sys; k++) gruppe.push(p.sys > 1 ? 'k' + i : 'chor'); }); const alle = gruppe.map((_, i) => i);
  for (const { seite, zeile, n, sp, l } of laut) {
    const hier = s.takte.filter(t => t.feld && t.feld.seite === seite && t.feld.zeile === zeile); if (!hier.length) continue; const { einsaetze: E, breite, ende } = einsaetzeVon(hier), sicher = n === alle.length;
    const rohe = l.filter(q => q.p > .6 || l.some(o => o !== q && o.k !== q.k && o.art === q.art && Math.abs(o.x0 - q.x0) < 24)).filter(q => q.art === 'dyn' ? /^(p{1,4}|m[pf]|f{1,4}|sfz?|fz|rfz?|sfp|fp|sp)$/.test(q.w) : q.x1 - q.x0 > sp * 2.4).map(q => ({ ...q, m: (q.x0 + q.x1) / 2 }));
    /* Was nur die Schrifterkennung gesehen hat, zählt auch, aber weniger */
    for (const f of funde.filter(f => f.seite === seite && f.zeile === zeile)) for (const q of f.teile) if (q.art === 'dyn') rohe.push({ art: 'dyn', w: q.w, p: q.w === 'sp' ? 2.1 : rohe.some(o => o.art === 'dyn' && Math.abs(o.m - q.m) < 22) ? .45 : .7, x0: q.m - 8, x1: q.m + 8, y0: q.o?.[1], y1: q.o?.[3], m: q.m, k: 0, wo: 1 });
    const kasten = q => [q.x0, q.y0, q.x1, q.y1].map(v => Math.round(v * 10) / 10), b = []; for (const q of rohe.sort((a, b) => b.p - a.p)) { const da = b.find(o => o.art === q.art && (q.art === 'dyn' ? Math.abs(o.m - q.m) < 22 : o.w === q.w && Math.abs(o.x0 - q.x0) < 32 && Math.abs(o.x1 - q.x1) < 42)); if (da) { da.je.set(q.w, (da.je.get(q.w) || 0) + q.p); da.K.add(q.k); if (q.wo && !da.an.some(a => a[0] === q.k)) { da.an.push([q.k, q.wo]); if (q.y0 !== undefined && !da.os.some(o => Math.abs(o[1] - q.y0) < sp * 2.5)) da.os.push(kasten(q)); } } else b.push({ ...q, je: new Map([[q.w, q.p]]), K: new Set([q.k]), an: q.wo ? [[q.k, q.wo]] : [], os: q.y0 !== undefined ? [kasten(q)] : [] }); }
    /* Ein F oder P in einem Akkord über den Noten ist keine Lautstärke */
    const ak = funde.filter(f => f.seite === seite && f.zeile === zeile).flatMap(f => f.teile.filter(q => q.art === 'akkord' && q.o)); for (let i = b.length - 1; i >= 0; i--) { const q = b[i]; if (q.art === 'dyn' && [...q.je.keys()].every(w => /^[pf]$/.test(w)) && q.os.length === 1 && ak.some(a => { const [x0, y0, x1, y1] = q.os[0]; return Math.min(a.o[2], x1) - Math.max(a.o[0], x0) > (x1 - x0) * .35 && Math.min(a.o[3], y1) - Math.max(a.o[1], y0) > (y1 - y0) * .4; })) b.splice(i, 1); }
    const feste = b.filter(q => q.art === 'dyn'), wo = (x, zu, laut) => { const fern = c => Math.abs(c.x - x) * (laut && c.pause ? 1.5 : 1), nah = E.reduce((a, c) => fern(c) < fern(a) ? c : a); if (Math.abs(nah.x - x) < zu) return nah.l; const j = E.findLastIndex(c => c.x <= x); if (j < 0) return 0; const a = E[j], c = E[j + 1] || { l: ende, x: hier.at(-1).feld.x1 }; return Math.round((a.l + (c.l - a.l) * Math.min(1, (x - a.x) / (c.x - a.x || 1))) / 240) * 240; };
    for (const q of feste) { q.w = [...q.je].sort((a, b) => b[1] - a[1])[0][0]; q.l = wo(q.m - breite, 24, true); }
    for (const q of b) {
      const G = alle.filter(i => gruppe[i] === gruppe[[...q.K][0]]), andere = G.filter(i => !q.K.has(i)), eigen = sicher && andere.length && b.some(o => o !== q && [...o.K].some(k => andere.includes(k)) && ![...q.K].some(k => o.K.has(k)) && o.x0 < q.x1 + 70 && o.x1 > q.x0 - 70), y = !sicher ? null : eigen ? [...q.K].sort((a, b) => a - b) : G.length < alle.length ? G : null;
      let von = q.l, d; if (q.art === 'gabel') { const v = feste.filter(o => q.x0 - o.x1 > -6 && q.x0 - o.x1 < 16).sort((a, b) => b.x1 - a.x1)[0], n = feste.filter(o => o.x0 - q.x1 > -6 && o.x0 - q.x1 < 26).sort((a, b) => a.x0 - b.x0)[0]; von = v ? v.l : wo(q.x0 - breite, 12); const bis = n ? n.l : wo(q.x1 - breite * .4, 10); d = bis - von; if (d < 240) d = Math.max(480, d); if (von + d > ende) d = ende - von; if (d < 240) continue; }
      let rest = von, t = hier[0]; for (const h of hier) { t = h; const L = laenge(h); if (rest < L - 2 || h === hier.at(-1)) break; rest -= L; } (t.ueber ||= []).push({ z: Math.max(0, Math.round(rest)), art: q.art, w: q.w, ...(d ? { d: Math.round(d) } : {}), ...(y ? { y } : {}), ...(sicher && q.an.length ? { an: q.an.sort((a, b) => a[0] - b[0]) } : {}), ...(q.os.length ? { os: q.os } : {}) });
    }
  }
}
/* Die gedeuteten Zeichen in die Takte legen. funde: [{ seite, zeile, teile }] */
export function legeAn(s, funde, laut = []) {
  const still = t => t.sys.every(y => y.st.every(v => v.every(e => !e.n?.length))); let marke = '', zweifach = false, offen = null;
  for (const { seite, zeile, teile } of funde) {
    const hier = s.takte.filter(t => t.feld && t.feld.seite === seite && t.feld.zeile === zeile); if (!hier.length) continue; const naechster = (l, f) => l.reduce((a, b) => f(b) < f(a) ? b : a);
    /* Wo in dieser Zeile welcher Einsatz steht */
    const { einsaetze, breite } = einsaetzeVon(hier);
    const anfang = t => { let l = 0; for (const h of hier) { if (h === t) return l; l += laenge(h); } return l; }, tickBei = x => { const p = einsaetze.filter(p => p.x <= x - 4).at(-1), n = einsaetze.find(p => p.x > x - 4), ende = hier.reduce((a, t) => a + laenge(t), 0); return !p ? 0 : Math.round(p.l + ((n?.l ?? ende) - p.l) * Math.min(1, (x - p.x) / ((n?.x ?? hier.at(-1).feld.x1) - p.x || 1))); };
    for (const q of teile) {
      if (q.art === 'weiter') { if (offen?.u.d) { let l = 0, an = false; for (const t of s.takte) { if (t === hier[0]) break; if (t === offen.von) an = true; if (an) l += laenge(t); } offen.u.d = l - offen.u.z + tickBei(q.bis); } continue; }
      if (q.art === 'dyn' && laut.length) continue; if (q.art === 'nr') { /* Steht darüber noch eine Seitenzahl, gilt die Zahl direkt über dem System */ if (teile.some(o => o.art === 'nr' && o.y > 1.3 && o.y < q.y)) continue; if (!q.n) continue; hier[0].nr = q.n; if (q.y > 1.3) hier[0].nrOrt = [q.w, ...q.o]; if (q.zwei) zweifach = true; continue; } if (q.art === 'pause') { const l = hier.filter(still); if (l.length) { const t = naechster(l, t => Math.abs((t.feld.x0 + t.feld.x1) / 2 - q.x)); if (q.x > t.feld.x0 - 30 && q.x < t.feld.x1 + 10) t.mehr = q.n; } continue; }
      /* Marken und Abschnitte stehen am Taktstrich, alles andere über seiner Zählzeit */
      if (q.art === 'marke' || q.art === 'abschnitt') { if (q.art === 'marke') { const w = q.w.charCodeAt(0) - (marke ? marke.charCodeAt(0) : 64); if (w < 1 || w > 4) continue; marke = q.w; } const m = q.art === 'abschnitt' && teile.find(o => o.art === 'marke' && o.x < q.x && q.x - o.x < 60 && Math.abs(o.y - q.y) < 1.5), t = naechster(hier, t => Math.abs(t.feld.x0 - (m || q).x)); (t.ueber ||= []).push({ z: 0, art: q.art, w: q.w, h: Math.round(q.y * 10) / 10, ...(q.o ? { o: q.o } : {}), ...(q.s !== undefined ? { s: q.s } : {}), ...(m ? { an: 1 } : {}), ...(q.kasten ? { kasten: 1 } : {}) }); continue; }
      /* Akkorde und Lautstärken stehen mittig über ihrer Note, Worte beginnen dort */
      const x = q.art === 'akkord' || q.art === 'dyn' ? q.m - breite : q.x, nah = einsaetze.length ? naechster(einsaetze, p => Math.abs(p.x - x) + (p.z % 960 && q.art === 'akkord' ? 4 : 0)) : null, vorn = q.art === 'tempo' && hier.find(t => Math.abs(t.feld.x0 - x) < 26); let t, z = 0;
      if (vorn) t = vorn; else if (nah && Math.abs(nah.x - x) < (q.art === 'dyn' ? 20 : 11)) ({ t, z } = nah); else { t = hier.find(t => x < t.feld.x1 - 2) || hier.at(-1); const L = laenge(t), sp = einsaetze.filter(p => p.t === t); if (sp.length && x > sp[0].x) { const j = sp.findLastIndex(p => p.x <= x), a = sp[j], b = sp[j + 1] || { z: L, x: t.feld.x1 }; z = Math.min(Math.max(0, L - 480), Math.round((a.z + (b.z - a.z) * (x - a.x) / (b.x - a.x || 1)) / 480) * 480); } }
      if (q.bpm && t === s.takte[0]) continue; const u = { z: Math.round(z), art: q.art, w: q.w, ...(q.o ? { o: q.o } : {}), ...(q.s !== undefined ? { s: q.s } : {}), ...(q.br ? { br: 1 } : {}), ...(q.zwei ? { zwei: 1 } : {}), ...(q.kasten ? { kasten: 1 } : {}), ...(q.bpm ? { bpm: q.bpm } : {}), ...(q.art === 'wort' || q.art === 'tempo' ? { h: Math.round(q.y * 10) / 10 } : {}) }; (t.ueber ||= []).push(u); if (q.bis) offen = { u, von: t };
      if (q.bis) u.d = tickBei(q.bis) - anfang(t) - u.z;
    }
  }
  /* Sind Akkorde mit Basston auf diesem Blatt zweistöckig gedruckt, dann alle */
  if (s.takte.some(t => t.ueber?.some(q => q.br))) for (const t of s.takte) for (const q of t.ueber || []) if (q.art === 'akkord' && /\/[A-H][b#]?$/.test(q.w)) q.br = 1;
  legeLaut(s, laut, funde);
  for (const t of s.takte) if (t.ueber) { const da = new Set(); t.ueber = t.ueber.filter(q => { const k = q.art + q.z + (q.art === 'abschnitt' || q.art === 'gabel' ? q.w : '') + (q.y || ''); return !da.has(k) && da.add(k); }).sort((a, b) => a.z - b.z); }
  /* Wortreste, die zu einem schon gedeuteten Zeichen gehören, sind kein Liedtext über den Noten */
  const orte = new Map(); for (const f of funde) for (const q of f.teile) if (q.o) { if (!orte.has(f.seite)) orte.set(f.seite, []); orte.get(f.seite).push(q.o); } for (const t of s.takte) if (t.feld && t.ueber) t.ueber = t.ueber.filter(q => !(q.silbe && q.o && (orte.get(t.feld.seite) || []).some(o => Math.min(o[2], q.o[2]) - Math.max(o[0], q.o[0]) > -3 && Math.min(o[3], q.o[3]) - Math.max(o[1], q.o[1]) > (q.o[3] - q.o[1]) * .3)));
  /* Ein einzelnes A im Liedtext der Zeile darüber ist kein Akkord */
  const silben = new Map(); for (const t of s.takte) for (const y of t.sys) for (const v of y.st) for (const e of v) if (t.feld) for (const o of e.to || []) if (o) { if (!silben.has(t.feld.seite)) silben.set(t.feld.seite, []); silben.get(t.feld.seite).push(o); }
  for (const t of s.takte) if (t.feld && t.ueber) t.ueber = t.ueber.filter(q => !(q.art === 'akkord' && q.o && (silben.get(t.feld.seite) || []).some(o => Math.min(o[1], q.o[2]) - Math.max(o[0], q.o[0]) > 1 && Math.min(o[3], q.o[3]) - Math.max(o[2], q.o[1]) > (q.o[3] - q.o[1]) * .5)));
  pausentakte(s, still, zweifach); return s;
}
/* Steht eine 3 über dem Balken, sind es drei Takte Pause. Danach wird mit den gedruckten Taktzahlen nachgezählt. */
function pausentakte(s, still, zweifach) {
  const rein = (i, n) => {
    const t = s.takte[i], zu = t.zu, neu = Array.from({ length: n }, () => { const c = structuredClone(t); for (const k of ['auf', 'zu', 'nr', 'mehr', 'mr', 'strich', 'ueber', 'gezaehlt']) delete c[k]; return c; }); if (zu) { delete t.zu; neu.at(-1).zu = zu; } if (t.strich) { neu.at(-1).strich = t.strich; delete t.strich; }
    if (t.feld) { const { x0, x1 } = t.feld, b = (x1 - x0) / (n + 1); t.feld = { ...t.feld, x1: x0 + b }; neu.forEach((c, k) => c.feld = { ...t.feld, x0: x0 + b * (k + 1), x1: x0 + b * (k + 2) }); } s.takte.splice(i + 1, 0, ...neu);
  };
  for (let i = s.takte.length - 1; i >= 0; i--) { const t = s.takte[i], n = t.mehr; if (!n) continue; delete t.mehr; if (still(t)) { rein(i, n - 1); t.gezaehlt = true; t.mr = n; } }
  /* Die längste Kette gedruckter Taktzahlen, die sich nicht widerspricht. Einzelne Lesefehler fallen so heraus. */
  const takte = [...s.takte], z = []; let k = 0; takte.forEach((t, i) => { z.push(k); if (!geteilt(s, i)) k++; }); const l = takte.map((t, i) => ({ t, i, n: t.nr })).filter(q => q.n), beste = l.map(() => ({ p: 1, von: -1 }));
  l.forEach((b, j) => { for (let i = 0; i < j; i++) { const mehr = b.n - l[i].n - (z[b.i] - z[l[i].i]); if (mehr < 0 || mehr > 64) continue; const p = beste[i].p + (mehr ? 1 : 1.5); if (p > beste[j].p) beste[j] = { p, von: i }; } });
  let e = beste.reduce((a, b, i) => b.p > (beste[a]?.p ?? 0) ? i : a, -1); const gut = []; while (e >= 0) { gut.unshift(l[e]); e = beste[e].von; } l.forEach(q => { if (gut.length < 2 || !gut.includes(q)) { delete q.t.nr; delete q.t.nrOrt; } });
  /* Fehlt zwischen zwei Zahlen noch etwas und schweigt dazwischen genau ein Takt, dann ist er mehrere Takte lang.
     Zählt das Blatt eine Wiederholung weiter, „30 (61)“, sagen die Zahlen darüber nichts. */
  if (gut.length > 1 && !zweifach) for (let j = gut.length - 1; j; j--) { const a = gut[j - 1], b = gut[j], mehr = b.n - a.n - (z[b.i] - z[a.i]); if (!mehr || mehr > 16) continue; const st = takte.slice(a.i, b.i).filter(t => still(t) && !t.gezaehlt && laenge(t) >= soll(t) - 3); if (st.length === 1) { rein(s.takte.indexOf(st[0]), mehr); st[0].mr = mehr + 1; } }
  s.takte.forEach(t => delete t.gezaehlt);
}
