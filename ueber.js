/* Was über den Systemen steht: Taktzahlen, Marken, Abschnitte, Tempoworte, Lautstärken und Akkorde.
   Gelesen wird es als Schrift, hier bekommt jedes Stück seine Bedeutung und seinen Platz im Takt. */
import { dauer, laenge, soll, geteilt } from './noten.js';
const DYN = /^(p{1,3}|m[pf]|f{1,3}|sfz?|fp)$/, ABSCHNITT = /(vers\b|strophe|refrain|chorus|bridge|zwischenspiel|vorspiel|nachspiel|intro|interlude|coda|schluss|ending|outro|\bteil\b)/i;
const TEMPO = /^((poco|molto|un poco|meno|più|piu|sempre|subito)\s*)*(rit|ritard|ritardando|rall|rallentando|accel|accelerando|a tempo|tempo|mosso|andante|andantino|allegro|allegretto|adagio|moderato|largo|lento|vivace|presto|maestoso|cantabile|langsam|schnell|lebhaft|ruhig|bewegt|frei|breit|feierlich|majestätisch)\b/i;
const WORT = /\b(solo|soli|tutti|unis|unisono|chor|frauen|männer|a cappella|cresc|decresc|dim|diminuendo|fine|d\.? ?[cs]\.?|da capo|dal segno|coda|segno|dolce|legato|staccato|marcato|espr|espressivo|sostenuto|tenuto|gesummt|summen|gesprochen|instrumental|klavier|orgel|wdh|wiederholung|möglich|freiwillig)\b/i;
const AKKORD = /^([A-H])([b#]?)(maj|min|dim|aug|m|\+|°)?([245679]|1[13])?((?:sus|add)\d)?(\((?:sus|add|no|b|#)?\d{0,2}\))?(?:\/([A-H])([b#]?))?$/;
/* Aus dem Gelesenen einen Akkord machen: „F(SuS4)“ wird „F(sus4)“ */
export function akkord(w) { let t = w.replace(/♭/g, 'b').replace(/♯/g, '#').replace(/s+us+/gi, 'sus').replace(/add/gi, 'add').replace(/susA\b/, 'sus4').replace(/\s+/g, '').replace(/^([A-H][b#]?)[0o](?=7)/, '$1°'); return AKKORD.test(t) ? t : null; }
/* Wörter einer Zeile mit ihrem Ort */
const woerter = z => { const aus = []; let w = null; for (const c of z.zeichen) { if (/\s/.test(c.c)) { w = null; continue; } if (!w) aus.push(w = { t: '', x: c.x }); w.t += c.c; w.x1 = c.x; } return aus; };
/* zeilen: gelesene Schrift über einem System. band: { x0, y1, sp } der obersten Linie. */
export function deute(zeilen, band) {
  const aus = [], sp = band.sp, d = z => (band.y0 - (z.y0 + z.y1) / 2) / sp;
  for (const z of zeilen.filter(z => z.sicher > .55 && d(z) > 0 && d(z) < 19).sort((a, b) => a.x0 - b.x0)) {
    let t = z.text.trim(), x = z.x0; const h = (z.y1 - z.y0) / sp, ab = d(z), rein = (art, w) => aus.push({ art, w, x, m: (x + z.x1) / 2, y: ab });
    const vorn = z.x0 < band.x0 + sp * 3 && ab < 7 && t.match(/^(\d{1,3})(\s*\(\d+\))?(?=\s|$)/); if (vorn) { aus.push({ art: 'nr', n: +vorn[1], zwei: !!vorn[2], x }); t = t.slice(vorn[0].length).trim(); if (!t) continue; }
    const q = t.match(/^(\d{1,3})\s*[-–—]\s*(\d{1,3})$/); if (q) { if (+q[2] > +q[1]) aus.push({ art: 'pause', n: +q[2] - +q[1] + 1, x: (z.x0 + z.x1) / 2 }); continue; } if (/^\d+$/.test(t)) { if (ab < 2.6 && h > 2.4 && +t > 1 && +t < 65) aus.push({ art: 'pause', n: +t, x: (z.x0 + z.x1) / 2 }); continue; }
    if (/^[A-Z]$/.test(t) && h > 3 && ab > 7.2) { rein('marke', t); continue; } const mark = ab > 7.2 && z.sicher > .85 && t.match(/^([A-Z])\s+(?=\S)(.*)$/); if (mark && ABSCHNITT.test(mark[2])) { rein('marke', mark[1]); t = mark[2]; }
    if (z.sicher > .8 && ABSCHNITT.test(t) && t.length < 34) { rein('abschnitt', t.replace(/\.{2,}$/, '.')); continue; }
    if (z.sicher > .8 && TEMPO.test(t) && t.length < 34) { rein('tempo', t.replace(/\s*[(=♩].*$/, '').replace(/[.\s_-]{2,}$/, '.').trim()); continue; }
    if (DYN.test(t) && z.sicher > .7 && ab < 5) { rein('dyn', t); continue; }
    const ws = woerter(z).slice(vorn ? vorn[0].trim().split(/\s+/).length : 0), ak = ws.map(w => akkord(w.t)); if (ak.length && ak.every(Boolean) && ab < 11) { if (z.sicher > .7) ws.forEach((w, i) => aus.push({ art: 'akkord', w: ak[i], x: ws.length > 1 ? w.x - sp * .5 : x, m: ws.length > 1 ? (w.x + w.x1) / 2 : (x + z.x1) / 2, y: ab })); continue; }
    if (z.sicher > .9 && t.length < 30 && ab < 9 && (WORT.test(t) || /^alle:?$/i.test(t))) rein('wort', t);
  }
  /* Akkord über Basston: zwei Zeichen genau übereinander */
  const a = aus.filter(q => q.art === 'akkord'); for (const o of a) for (const u of a) if (o !== u && !u.weg && !o.weg && !o.w.includes('/') && Math.abs(o.x - u.x) < sp * 2 && o.y - u.y > 1.2 && o.y - u.y < 4 && /^[A-H][b#]?$/.test(u.w)) { o.w += '/' + u.w; o.y = u.y; u.weg = true; }
  return aus.filter(q => !q.weg);
}
/* Die gedeuteten Zeichen in die Takte legen. funde: [{ seite, zeile, teile }] */
export function legeAn(s, funde) {
  const still = t => t.sys.every(y => y.st.every(v => v.every(e => !e.n?.length))); let marke = '', zweifach = false;
  for (const { seite, zeile, teile } of funde) {
    const hier = s.takte.filter(t => t.feld && t.feld.seite === seite && t.feld.zeile === zeile); if (!hier.length) continue; const naechster = (l, f) => l.reduce((a, b) => f(b) < f(a) ? b : a);
    /* Wo in dieser Zeile welcher Einsatz steht */
    const einsaetze = [], breiten = []; for (const t of hier) { const je = new Map(); t.sys.forEach(y => y.st.forEach(v => { let z = 0; for (const e of v) { const b = e.b?.filter(Boolean); if (b?.length && !e.ganz) { const x = Math.min(...b.map(b => b[1])); je.set(z, Math.min(je.get(z) ?? 1e9, x)); if (e.n?.length) breiten.push(b[0][3]); } z += dauer(e); } })); if (!je.has(0)) je.set(0, t.feld.x0 + 14); [...je].sort((a, b) => a[0] - b[0]).filter((p, i, l) => !i || p[1] > l[i - 1][1]).forEach(([z, x]) => einsaetze.push({ t, z, x })); }
    const breite = (breiten.sort((a, b) => a - b)[breiten.length >> 1] || 11) / 2;
    for (const q of teile) {
      if (q.art === 'nr') { hier[0].nr = q.n; if (q.zwei) zweifach = true; continue; } if (q.art === 'pause') { const l = hier.filter(still); if (l.length) { const t = naechster(l, t => Math.abs((t.feld.x0 + t.feld.x1) / 2 - q.x)); if (q.x > t.feld.x0 - 30 && q.x < t.feld.x1 + 10) t.mehr = q.n; } continue; }
      /* Marken und Abschnitte stehen am Taktstrich, alles andere über seiner Zählzeit */
      if (q.art === 'marke' || q.art === 'abschnitt') { if (q.art === 'marke') { const w = q.w.charCodeAt(0) - (marke ? marke.charCodeAt(0) : 64); if (w < 1 || w > 4) continue; marke = q.w; } const m = q.art === 'abschnitt' && teile.find(o => o.art === 'marke' && o.x < q.x && q.x - o.x < 60 && Math.abs(o.y - q.y) < 1.5), t = naechster(hier, t => Math.abs(t.feld.x0 - (m || q).x)); (t.ueber ||= []).push({ z: 0, art: q.art, w: q.w, ...(m ? { an: 1 } : {}) }); continue; }
      /* Akkorde und Lautstärken stehen mittig über ihrer Note, Worte beginnen dort */
      const x = q.art === 'akkord' || q.art === 'dyn' ? q.m - breite : q.x, nah = einsaetze.length ? naechster(einsaetze, p => Math.abs(p.x - x) + (p.z % 960 && q.art === 'akkord' ? 4 : 0)) : null, vorn = q.art === 'tempo' && hier.find(t => Math.abs(t.feld.x0 - x) < 26); let t, z = 0;
      if (vorn) t = vorn; else if (nah && Math.abs(nah.x - x) < (q.art === 'dyn' ? 20 : 11)) ({ t, z } = nah); else { t = hier.find(t => x < t.feld.x1 - 2) || hier.at(-1); const L = laenge(t), sp = einsaetze.filter(p => p.t === t); if (sp.length && x > sp[0].x) { const j = sp.findLastIndex(p => p.x <= x), a = sp[j], b = sp[j + 1] || { z: L, x: t.feld.x1 }; z = Math.min(Math.max(0, L - 480), Math.round((a.z + (b.z - a.z) * (x - a.x) / (b.x - a.x || 1)) / 480) * 480); } }
      (t.ueber ||= []).push({ z: Math.round(z), art: q.art, w: q.w });
    }
  }
  for (const t of s.takte) if (t.ueber) { const da = new Set(); t.ueber = t.ueber.filter(q => { const k = q.art + q.z + (q.art === 'abschnitt' ? q.w : ''); return !da.has(k) && da.add(k); }).sort((a, b) => a.z - b.z); }
  pausentakte(s, still, zweifach); return s;
}
/* Steht eine 3 über dem Balken, sind es drei Takte Pause. Danach wird mit den gedruckten Taktzahlen nachgezählt. */
function pausentakte(s, still, zweifach) {
  const rein = (i, n) => {
    const t = s.takte[i], zu = t.zu, neu = Array.from({ length: n }, () => { const c = structuredClone(t); for (const k of ['auf', 'zu', 'nr', 'mehr', 'ueber', 'gezaehlt']) delete c[k]; return c; }); if (zu) { delete t.zu; neu.at(-1).zu = zu; }
    if (t.feld) { const { x0, x1 } = t.feld, b = (x1 - x0) / (n + 1); t.feld = { ...t.feld, x1: x0 + b }; neu.forEach((c, k) => c.feld = { ...t.feld, x0: x0 + b * (k + 1), x1: x0 + b * (k + 2) }); } s.takte.splice(i + 1, 0, ...neu);
  };
  for (let i = s.takte.length - 1; i >= 0; i--) { const t = s.takte[i], n = t.mehr; if (!n) continue; delete t.mehr; if (still(t)) { rein(i, n - 1); t.gezaehlt = true; } }
  /* Die längste Kette gedruckter Taktzahlen, die sich nicht widerspricht. Einzelne Lesefehler fallen so heraus. */
  const takte = [...s.takte], z = []; let k = 0; takte.forEach((t, i) => { z.push(k); if (!geteilt(s, i)) k++; }); const l = takte.map((t, i) => ({ t, i, n: t.nr })).filter(q => q.n), beste = l.map(() => ({ p: 1, von: -1 }));
  l.forEach((b, j) => { for (let i = 0; i < j; i++) { const mehr = b.n - l[i].n - (z[b.i] - z[l[i].i]); if (mehr < 0 || mehr > 64) continue; const p = beste[i].p + (mehr ? 1 : 1.5); if (p > beste[j].p) beste[j] = { p, von: i }; } });
  let e = beste.reduce((a, b, i) => b.p > (beste[a]?.p ?? 0) ? i : a, -1); const gut = []; while (e >= 0) { gut.unshift(l[e]); e = beste[e].von; } l.forEach(q => { if (gut.length < 2 || !gut.includes(q)) delete q.t.nr; });
  /* Fehlt zwischen zwei Zahlen noch etwas und schweigt dazwischen genau ein Takt, dann ist er mehrere Takte lang.
     Zählt das Blatt eine Wiederholung weiter, „30 (61)“, sagen die Zahlen darüber nichts. */
  if (gut.length > 1 && !zweifach) for (let j = gut.length - 1; j; j--) { const a = gut[j - 1], b = gut[j], mehr = b.n - a.n - (z[b.i] - z[a.i]); if (!mehr || mehr > 16) continue; const st = takte.slice(a.i, b.i).filter(t => still(t) && !t.gezaehlt && laenge(t) >= soll(t) - 3); if (st.length === 1) rein(s.takte.indexOf(st[0]), mehr); }
  s.takte.forEach(t => delete t.gezaehlt);
}
