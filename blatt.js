/* Das Blatt: weiße A4-Seiten, entweder das Original oder neu gesetzt. Darüber liegt nur die Markierung.
   Jede Seite ist 1000 Einheiten breit, alle Orte zählen in diesen Einheiten. */
import { setze, UMRISSE } from './satz.js';
import { dauer, laenge } from './noten.js';
const RAND = 60, esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); let adressen = [];
const marke = h => `<svg class="marke" viewBox="0 0 1000 ${h}" preserveAspectRatio="none" aria-hidden="true"><g class="schleife"></g><rect class="lauf"/><g class="klang"></g><rect class="zeiger" width="3.2" rx="1.6"/></svg>`;
export function original(st) {
  adressen.forEach(URL.revokeObjectURL); adressen = st.blatt.map(b => URL.createObjectURL(b.blob)); const kaesten = new Map();
  const orte = st.takte.map((t, mi) => {
    const f = t.feld; if (!f) return null; const nach = new Map(); t.sys.forEach((y, si) => y.st.forEach((v, vi) => { let z = 0; v.forEach((e, ei) => { const da = e.b?.filter(Boolean) || []; if (da.length) { kaesten.set([mi, si, vi, ei].join('.'), da); const x = Math.min(...da.map(b => b[1] + b[3] / 2)); nach.set(z, Math.min(nach.get(z) ?? Infinity, x)); } z += dauer(e); }); }));
    const L = laenge(t), sp = []; for (const p of [...nach].sort((a, b) => a[0] - b[0])) if (!sp.length || p[1] > sp.at(-1)[1] + 1) sp.push(p); if (!sp.length || sp[0][0] > 2) sp.unshift([0, Math.min(f.x0 + 14, (sp[0]?.[1] ?? f.x1) - 2)]); sp.push([L, Math.max(f.x1, sp.at(-1)[1] + 2)]); return { seite: f.seite, zeile: f.seite * 100 + f.zeile, x: f.x0, r: f.x1, y0: f.y0, y1: f.y1, L, sp };
  });
  return { art: 'original', orte, kaesten, hoehen: st.blatt.map(b => b.h), html: st.blatt.map((b, i) => `<div class="bogen" data-s="${i}" style="aspect-ratio:1000/${b.h}"><img src="${adressen[i]}" alt="Notenblatt Seite ${i + 1}" loading="lazy" decoding="async" draggable="false">${marke(b.h)}</div>`).join('') };
}
export function gesetzt(st, zoom) {
  const H = 1414, innen = 1000 - RAND * 2, kopf = 92, { bogen, orte } = setze(st, { breite: innen, zoom, hoch: (H - RAND * 2) / zoom, kopf: kopf / zoom });
  orte.forEach(o => { o.x = RAND + o.x * zoom; o.r = RAND + o.r * zoom; o.sp = o.sp.map(([t, x]) => [t, RAND + x * zoom]); o.y0 = RAND + o.y0 * zoom; o.y1 = RAND + o.y1 * zoom; });
  return { art: 'satz', orte, kaesten: null, hoehen: bogen.map(() => H), html: bogen.map((b, i) => `<div class="bogen" data-s="${i}" style="aspect-ratio:1000/${H}"><svg class="satz" viewBox="0 0 1000 ${H}" role="img" aria-label="Noten Seite ${i + 1}">${i ? '' : `<defs>${UMRISSE}</defs><text class="bt" x="500" y="${RAND + 34}">${esc(st.titel)}</text><text class="bv" x="${1000 - RAND}" y="${RAND + 66}">${esc(st.von)}</text>`}<g transform="translate(${RAND},${RAND}) scale(${zoom})">${b}</g>${bogen.length > 1 ? `<text class="bn" x="500" y="${H - 26}">${i + 1}</text>` : ''}</svg>${marke(H)}</div>`).join('') };
}
export const trefferTakt = (b, s, x, y) => { let nah = -1, d = 60; b.orte.forEach((o, i) => { if (!o || o.seite !== s) return; const w = Math.max(o.x - x, 0, x - o.r) + Math.max(o.y0 - y, 0, y - o.y1); if (w < d) { d = w; nah = i; } }); return nah; };
