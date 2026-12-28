/* Einen Chorsatz für einen anderen Chor umschreiben. Harmonie, Rhythmus und Text bleiben, jede Stimme bekommt eine Lage, die sie singen kann. */
import { midi, dauer, laenge, transponiert, teilbar, teileAuf, neueTonart } from './noten.js';
/* Umfang je Stimme als MIDI-Nummern: [äußerst tief, bequem ab, bequem bis, äußerst hoch] */
const S = [59, 62, 77, 81], A = [54, 57, 71, 74], T = [48, 51, 66, 69], B = [39, 42, 59, 63];
const LAGEN = {
  gemischt: { 4: [['Sopran', 'G', S], ['Alt', 'G', A], ['Tenor', 'G8', T], ['Bass', 'F', B]], 3: [['Sopran', 'G', S], ['Alt', 'G', A], ['Männer', 'F', [43, 46, 61, 65]]], 2: [['Frauen', 'G', [57, 60, 74, 77]], ['Männer', 'F', [43, 46, 61, 65]]] },
  maenner: { 4: [['Tenor 1', 'G8', [50, 53, 68, 71]], ['Tenor 2', 'G8', [47, 50, 65, 68]], ['Bass 1', 'F', [42, 45, 61, 65]], ['Bass 2', 'F', [38, 41, 57, 61]]], 3: [['Tenor 1', 'G8', [50, 53, 68, 71]], ['Tenor 2', 'G8', [47, 50, 65, 68]], ['Bass', 'F', [39, 42, 59, 63]]], 2: [['Tenor', 'G8', [48, 51, 67, 70]], ['Bass', 'F', [39, 42, 59, 63]]] },
  frauen: { 4: [['Sopran 1', 'G', [60, 63, 78, 82]], ['Sopran 2', 'G', [57, 60, 75, 79]], ['Alt 1', 'G', [54, 57, 71, 75]], ['Alt 2', 'G', [51, 53, 67, 71]]], 3: [['Sopran 1', 'G', [60, 63, 78, 82]], ['Sopran 2', 'G', [57, 60, 75, 79]], ['Alt', 'G', [52, 55, 69, 73]]], 2: [['Sopran', 'G', [60, 62, 77, 81]], ['Alt', 'G', [53, 56, 70, 74]]] },
};
export const CHOERE = { gemischt: 'Gemischter Chor', maenner: 'Männerchor', frauen: 'Frauenchor' };
const SINGT = /sopran|alt\b|alt \d|tenor|bass\b|bass \d|bariton|mezzo|stimme|chor|männer|frauen|gesang|melodie/i, KEIN = /sax|kontrabass|flöte|klavier|orgel|posaune/i;

/* Die Singstimmen heraussuchen. Alles andere, etwa ein Klavier, läuft nur in der Tonart mit. */
function singstimmen(s) { const je = []; let a = 0; s.teile.forEach((p, i) => { if (p.sys === 1 && (SINGT.test(p.name) && !KEIN.test(p.name))) je.push({ teil: i, sys: a }); a += p.sys; }); if (je.length < 2) { je.length = 0; a = 0; s.teile.forEach((p, i) => { if (p.sys === 1) je.push({ teil: i, sys: a }); a += p.sys; }); } return je; }
function vorbereitet(s) { const c = structuredClone({ ...s, dateien: undefined, blatt: undefined }), z = teilbar(c).map((x, i) => x && c.teile[i].sys === 1); if (z.some(Boolean)) teileAuf(c, z); return c; }
export function chorArt(s) {
  const c = vorbereitet(s), v = singstimmen(c); if (v.length < 2 || v.length > 4) return { zahl: v.length, art: null };
  const mitte = v.map(x => { const m = c.takte.flatMap(t => t.sys[x.sys].st[0] || []).filter(e => e.n?.length).map(e => midi(e.n[0])).sort((a, b) => a - b); return m[m.length >> 1] ?? 60; }), oben = mitte[0], unten = mitte.at(-1);
  return { zahl: v.length, art: oben < 63.5 ? 'maenner' : unten < 57.5 ? 'gemischt' : 'frauen' };
}

function rechne(noten, scheiben, lagen, melodie, inhalt) {
  /* noten[v] = [{t, d, p, tief, ein, aus}], p und tief sind schon in der neuen Tonart */
  const V = noten.length, weite = (p, L) => { const [lo, a, b, hi] = L; return (p < a ? a - p : p > b ? p - b : 0) + (p < lo ? (lo - p) * 6 : p > hi ? (p - hi) * 6 : 0); };
  let strahl = [{ k: 0, p: Array(V).fill(null), sh: Array(V).fill(0), vor: null, w: null }], summe = 0;
  for (const sc of scheiben) {
    const g = Math.min(2, Math.max(.3, sc.d / PPQ_)); summe += g; const neu = new Map();
    const tausch = V === 4 && sc.neu[1] && sc.neu[2] && sc.i[1] !== null && sc.i[2] !== null && (() => { const a = noten[1][sc.i[1]], b = noten[2][sc.i[2]]; return Math.abs(a.d - b.d) < 3 && !a.ein && !a.aus && !b.ein && !b.aus && (a.p - b.p) % 12 !== 0; })() ? [0, 1] : [0];
    for (const x of strahl) for (const tu of tausch) {
      const qu = v => tu && (v === 1 || v === 2) ? 3 - v : v; let teil = [{ p: [], sh: [], k: x.k + tu * .5 }];
      for (let v = 0; v < V; v++) {
        const naechste = [];
        for (const y of teil) {
          if (sc.i[v] === null) { naechste.push({ p: [...y.p, null], sh: [...y.sh, x.sh[v]], k: y.k }); continue; }
          if (!sc.neu[v]) { naechste.push({ p: [...y.p, x.p[v]], sh: [...y.sh, x.sh[v]], k: y.k }); continue; }
          const n = noten[qu(v)][sc.i[qu(v)]], L = lagen[v]; let O = v === 0 ? [melodie] : n.ein ? [x.sh[v]] : [-24, -12, 0, 12, 24].filter(o => n.p + o >= L[0] - 3 && n.p + o <= L[3] + 3); if (!O.length) O = [[-24, -12, 0, 12, 24].reduce((a, b) => weite(n.p + b, L) < weite(n.p + a, L) ? b : a)];
          for (const o of O) {
            const p = n.p + o; let k = weite(p, L) * g * .5 + (n.tief !== n.p ? weite(n.tief + o, L) * g * .2 : 0); const vorher = sc.i[v] > 0 ? x.letzte?.[v] ?? null : null, alt = sc.i[v] > 0 ? Math.abs(noten[v][sc.i[v]].p - noten[v][sc.i[v] - 1].p) : 0;
            if (vorher !== null) { const sprung = Math.abs(p - vorher), pause = noten[v][sc.i[v]].t - noten[v][sc.i[v] - 1].t - noten[v][sc.i[v] - 1].d > PPQ_ * .9 ? .4 : 1; k += (Math.max(0, sprung - Math.max(alt, 2)) * .32 + (sprung > 12 && sprung > alt ? 3 : 0) + (!tu && !x.w?.tu && o !== x.sh[v] ? n.alle ? 4 : 1.4 : 0)) * pause; }
            const u = v ? y.p[v - 1] : null;
            if (u !== null) { const ab = u - p; if (ab < 0) k += (4 + .7 * -ab) * g; else if (!ab && !n.gleich) k += .35 * g; const w = v === V - 1 && V > 2 ? 19 : 12; if (ab > w) k += .45 * (ab - w) * g; if (p < 45 && ab > 0 && ab < 5) k += .3 * (5 - ab) * g; }
            if (v > 1 && y.p[0] !== null && p > y.p[0]) k += 2.5 * g; if (v === 3 && y.p[1] !== null && p > y.p[1]) k += 3 * g;
            naechste.push({ p: [...y.p, p], sh: [...y.sh, o], k: y.k + k });
          }
        } teil = naechste;
      }
      for (const y of teil) { const key = y.p.join() + '|' + y.sh.join() + '|' + tu, da = neu.get(key); if (!da || da.k > y.k) neu.set(key, { k: y.k, p: y.p, sh: y.sh, vor: x, w: { sc, tu, sh: y.sh }, letzte: y.p.map((p, v) => p ?? x.letzte?.[v] ?? null) }); }
    }
    strahl = [...neu.values()].sort((a, b) => a.k - b.k).slice(0, inhalt ? 60 : 24);
  }
  return { kosten: strahl[0].k / Math.max(1, summe), ende: strahl[0] };
}
const PPQ_ = 960;

/* ziel: gemischt, maenner oder frauen. tonart: 'passend' sucht die beste, eine Zahl gibt Halbtöne vor. */
export function wandle(s, ziel, tonart = 'passend') {
  let c = vorbereitet(s); if (s.um) c = transponiert(c, s.um); const st = singstimmen(c), V = st.length, L = LAGEN[ziel]?.[V]; if (!L) throw new Error(V < 2 ? 'Dafür braucht das Stück mindestens zwei Singstimmen.' : 'Das geht mit zwei, drei oder vier Singstimmen.');
  const noten = st.map(() => []); let t0 = 0; const lauf = st.map(() => null);
  for (const t of c.takte) { st.forEach((x, v) => { let z = 0; for (const e of t.sys[x.sys].st[0] || []) { const d = dauer(e); if (e.n?.length) { const m = e.n.map(midi).sort((a, b) => a - b), p = v === V - 1 ? m[0] : m.at(-1), okt = 12 * (c.teile[x.teil].okt || 0); noten[v].push({ t: t0 + z, d, p0: p + okt, tief0: (v === V - 1 ? m.at(-1) : m[0]) + okt, okt: okt / 12, e, ein: !!lauf[v], aus: e.n.some(n => n[3]) }); lauf[v] = e.n.some(n => n[3]); } else if (!e.leer) lauf[v] = null; z += d; } }); t0 += laenge(t); }
  if (noten.some(n => !n.length)) throw new Error('Eine der Stimmen hat keine Noten.');
  const zeiten = [...new Set(noten.flatMap(n => n.map(x => Math.round(x.t))))].sort((a, b) => a - b), ix = noten.map(() => 0);
  const scheiben = zeiten.map((t, k) => { const i = [], neu = []; noten.forEach((n, v) => { while (ix[v] + 1 < n.length && Math.round(n[ix[v] + 1].t) <= t) ix[v]++; const x = n[ix[v]]; if (Math.round(x.t) <= t && x.t + x.d > t + 2) { i.push(ix[v]); neu.push(Math.round(x.t) === t); } else { i.push(null); neu.push(false); } }); return { t, d: (zeiten[k + 1] ?? t + 960) - t, i, neu }; });
  for (const sc of scheiben) for (let v = 1; v < V; v++) if (sc.neu[v] && sc.i[v - 1] !== null) noten[v][sc.i[v]].gleich = noten[v][sc.i[v]].p0 === noten[v - 1][sc.i[v - 1]].p0;
  /* Singen alle dieselbe Melodie, darf keine Stimme mitten in der Zeile die Oktave wechseln */
  for (const sc of scheiben) { const da = noten.map((n, v) => sc.i[v] === null ? null : n[sc.i[v]]).filter(Boolean); if (da.length === V && new Set(da.map(n => ((n.p0 % 12) + 12) % 12)).size === 1) noten.forEach((n, v) => { if (sc.neu[v]) n[sc.i[v]].alle = 1; }); }
  const f0 = c.takte[0].tonart, wert = []; const ks = tonart === 'passend' ? [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6] : [+tonart || 0], lagen = L.map(l => l[2]);
  const setz = k => { for (const n of noten) for (const x of n) { x.p = x.p0 + k; x.tief = x.tief0 + k; } }, med = [...noten[0]].map(x => x.p0).sort((a, b) => a - b), mitte = med[med.length >> 1];
  for (const k of ks) { setz(k); const zielM = (lagen[0][1] + lagen[0][2]) / 2; for (const o of [-24, -12, 0, 12, 24]) { if (Math.abs(mitte + k + o - zielM) > 10) continue; const r = rechne(noten, scheiben, lagen, o, false), f = neueTonart(f0, k); wert.push({ k, o, w: r.kosten + Math.abs(k) * .012 + Math.max(0, Math.abs(f) - 4) * .05 }); } }
  if (!wert.length) wert.push({ k: ks[0], o: [-24, -12, 0, 12, 24].reduce((a, b) => Math.abs(mitte + b - 66) < Math.abs(mitte + a - 66) ? b : a) });
  const best = wert.sort((a, b) => a.w - b.w)[0]; setz(best.k); let x = rechne(noten, scheiben, lagen, best.o, true).ende; const weg = noten.map(n => Array(n.length)); for (; x.w; x = x.vor) { const { sc, tu, sh } = x.w; for (let v = 0; v < V; v++) if (sc.i[v] !== null && sc.neu[v]) weg[v][sc.i[v]] = { o: sh[v] / 12, aus: tu && (v === 1 || v === 2) ? noten[3 - v][sc.i[3 - v]] : noten[v][sc.i[v]] }; }
  /* Neues Stück bauen */
  const um = transponiert(c, best.k), neuN = new Map(); c.takte.forEach((t, i) => t.sys.forEach((y, j) => y.st.forEach((q, a) => q.forEach((e, b) => { if (e.n?.length) neuN.set(e, um.takte[i].sys[j].st[a][b].n); })))); const bericht = L.map(l => ({ name: l[0], hoch: 0, tief: 0, von: 199, bis: 0 })); let kreuz = 0;
  const jetzt = new Map(); noten.forEach((n, v) => n.forEach((q, i) => { const w = weg[v][i] || { o: 0, aus: q }; let m = neuN.get(w.aus.e).map(z => [z[0], z[1], z[2] + w.o + w.aus.okt, ...z.slice(3)]); if (m.length > 1 && ziel === 'frauen') { const da = new Set(); m = [...m].sort((a, b) => midi(b) - midi(a)).filter(z => { const k = midi(z) % 12; return !da.has(k) && da.add(k); }); } const g = m.map(midi), b = bericht[v]; b.von = Math.min(b.von, ...g); b.bis = Math.max(b.bis, ...g); if (Math.max(...g) > L[v][2][3]) b.hoch++; if (Math.min(...g) < L[v][2][0]) b.tief++; jetzt.set(q.e, m); }));
  for (const sc of scheiben) for (let v = 1; v < V; v++) if (sc.i[v] !== null && sc.i[v - 1] !== null && (sc.neu[v] || sc.neu[v - 1]) && Math.max(...jetzt.get(noten[v][sc.i[v]].e).map(midi)) > Math.max(...jetzt.get(noten[v - 1][sc.i[v - 1]].e).map(midi))) kreuz++;
  const wo = new Map(st.map((q, v) => [q.sys, v])), ohne = e => { const { b, zs, ...r } = e; return r; }, takte = c.takte.map((t, i) => { const { feld, ...r } = t; return { ...r, ...(r.ueber ? { ueber: um.takte[i].ueber } : {}), tonart: um.takte[i].tonart, sys: t.sys.map((y, j) => { const v = wo.get(j); if (v === undefined) return { schl: y.schl, st: um.takte[i].sys[j].st.map(q => q.map(ohne)) }; return { schl: L[v][1], st: [(y.st[0] || []).map(e => { const z = ohne(e); if (e.n?.length) z.n = jetzt.get(e); return z; })] }; }) }; });
  const teile = c.teile.map((p, i) => { const v = st.findIndex(q => q.teil === i); return v < 0 ? { name: p.name, sys: p.sys, klang: p.klang, laut: p.laut ?? 1, trans: p.trans } : { name: L[v][0], sys: 1, klang: /^chor/.test(p.klang) ? p.klang : 'chora', laut: 1 }; });
  return { stueck: { titel: `${s.titel} (${CHOERE[ziel]})`.slice(0, 120), von: s.von || '', bpm: s.bpm, jetzt: s.jetzt, um: 0, teile, takte }, halb: best.k, tonart: um.takte[0].tonart, bericht, kreuz };
}
