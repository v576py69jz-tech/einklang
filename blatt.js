/* Das Blatt: weiße A4-Seiten, entweder das Original oder neu gesetzt. Darüber liegt nur die Markierung.
   Jede Seite ist 1000 Einheiten breit, alle Orte zählen in diesen Einheiten. */
import { setze, UMRISSE } from './satz.js';
import { dauer, laenge } from './noten.js';
import { male } from './papier.js';
const RAND = 60, esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); let adressen = [];
const marke = h => `<svg class="marke" viewBox="0 0 1000 ${h}" preserveAspectRatio="none" aria-hidden="true"><g class="schleife"></g><polygon class="lauf"/><g class="klang"></g><polygon class="zeiger"/></svg>`;
/* Gelesen wird auf einer geraden Kopie, gezeigt wird das Original. Diese Abbildung rechnet Orte hin und zurück. */
function loese(A, b) { const n = b.length; for (let i = 0; i < n; i++) { let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j; [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]]; for (let j = i + 1; j < n; j++) { const f = A[j][i] / A[i][i]; for (let k = i; k < n; k++) A[j][k] -= f * A[i][k]; b[j] -= f * b[i]; } } const x = Array(n); for (let i = n; i--;) { let s = b[i]; for (let k = i + 1; k < n; k++) s -= A[i][k] * x[k]; x[i] = s / A[i][i]; } return x; }
function strecke(von, nach) { const A = [], b = []; von.forEach(([x, y], i) => { const [u, v] = nach[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v); }); const h = loese(A, b); return (x, y) => { const w = h[6] * x + h[7] * y + 1; return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]; }; }
const gleich = (x, y) => [x, y];
export function abbildung(b) { if (!b.ecken) return { hin: gleich, her: gleich }; const e = [[0, 0], [1000, 0], [1000, b.hf], [0, b.hf]]; return { hin: strecke(e, b.ecken), her: strecke(b.ecken, e) }; }
export const viereck = (a, x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => a.hin(x, y).map(v => Math.round(v * 10) / 10).join()).join(' ');
export function original(st) {
  adressen.forEach(URL.revokeObjectURL); const url = new Map(), adr = d => { if (!url.has(d)) url.set(d, URL.createObjectURL(d)); return url.get(d); }, bilder = st.blatt.map(b => b.blob || (b.art === 'bild' ? st.dateien[b.datei] : null)), quellen = bilder.map(b => b && adr(b)); adressen = [...url.values()]; const kaesten = new Map();
  const orte = st.takte.map((t, mi) => {
    const f = t.feld; if (!f) return null; const nach = new Map(); t.sys.forEach((y, si) => y.st.forEach((v, vi) => { let z = 0; v.forEach((e, ei) => { const da = e.b?.filter(Boolean) || []; if (da.length) { kaesten.set([mi, si, vi, ei].join('.'), da); const x = Math.min(...da.map(b => b[1] + b[3] / 2)); nach.set(z, Math.min(nach.get(z) ?? Infinity, x)); } z += dauer(e); }); }));
    const L = laenge(t), sp = []; for (const p of [...nach].sort((a, b) => a[0] - b[0])) if (!sp.length || p[1] > sp.at(-1)[1] + 1) sp.push(p); if (!sp.length || sp[0][0] > 2) sp.unshift([0, Math.min(f.x0 + 14, (sp[0]?.[1] ?? f.x1) - 2)]); sp.push([L, Math.max(f.x1, sp.at(-1)[1] + 2)]); return { seite: f.seite, zeile: f.seite * 100 + f.zeile, x: f.x0, r: f.x1, y0: f.y0, y1: f.y1, L, sp };
  });
  return { art: 'original', orte, kaesten, abb: st.blatt.map(abbildung), hoehen: st.blatt.map(b => b.h), html: st.blatt.map((b, i) => `<div class="bogen" data-s="${i}" style="aspect-ratio:1000/${b.h}">${quellen[i] ? `<img src="${quellen[i]}" alt="Notenblatt Seite ${i + 1}" loading="lazy" decoding="async" draggable="false">` : `<canvas data-pdf="${i}" role="img" aria-label="Notenblatt Seite ${i + 1}"></canvas>`}${marke(b.h)}</div>`).join('') };
}
/* PDF-Seiten in der Schärfe des Bildschirms zeichnen, immer nur die, die man gerade sieht, und ihre Nachbarn */
export async function maleSeiten(st, bild, feld) {
  const r = feld.getBoundingClientRect(), fern = r.width * 1.2, d = Math.min(3, devicePixelRatio || 1); for (const c of feld.querySelectorAll('canvas[data-pdf]')) {
    const q = c.parentNode.getBoundingClientRect(); if (q.right < r.left - fern * 2.5 || q.left > r.right + fern * 2.5) { if (c.width > 1 && c.dataset.b) { c.width = c.height = 1; delete c.dataset.b; } continue; } if (q.right < r.left - fern || q.left > r.right + fern) continue;
    const b = Math.round(q.width * d); if (!b || Math.abs((+c.dataset.b || 0) - b) < 3) continue; c.dataset.b = b; const s = st.blatt[+c.dataset.pdf]; try { const n = await male(st.dateien[s.datei], s.nr, b); if (+c.dataset.b !== b || !c.isConnected) continue; c.width = n.width; c.height = n.height; c.getContext('2d').drawImage(n, 0, 0); n.width = 0; } catch (e) { delete c.dataset.b; console.warn(e); }
  }
}
export function gesetzt(st, zoom) {
  const H = 1414, innen = 1000 - RAND * 2, kopf = 92, { bogen, orte } = setze(st, { breite: innen, zoom, hoch: (H - RAND * 2) / zoom, kopf: kopf / zoom });
  orte.forEach(o => { o.x = RAND + o.x * zoom; o.r = RAND + o.r * zoom; o.sp = o.sp.map(([t, x]) => [t, RAND + x * zoom]); o.y0 = RAND + o.y0 * zoom; o.y1 = RAND + o.y1 * zoom; });
  return { art: 'satz', orte, kaesten: null, abb: bogen.map(() => ({ hin: gleich, her: gleich })), hoehen: bogen.map(() => H), html: bogen.map((b, i) => `<div class="bogen" data-s="${i}" style="aspect-ratio:1000/${H}"><svg class="satz" viewBox="0 0 1000 ${H}" role="img" aria-label="Noten Seite ${i + 1}">${i ? '' : `<defs>${UMRISSE}</defs><text class="bt" x="500" y="${RAND + 34}">${esc(st.titel)}</text><text class="bv" x="${1000 - RAND}" y="${RAND + 66}">${esc(st.von)}</text>`}<g transform="translate(${RAND},${RAND}) scale(${zoom})">${b}</g>${bogen.length > 1 ? `<text class="bn" x="500" y="${H - 26}">${i + 1}</text>` : ''}</svg>${marke(H)}</div>`).join('') };
}
export const trefferTakt = (b, s, x, y) => { [x, y] = b.abb[s].her(x, y); let nah = -1, d = 60; b.orte.forEach((o, i) => { if (!o || o.seite !== s) return; const w = Math.max(o.x - x, 0, x - o.r) + Math.max(o.y0 - y, 0, y - o.y1); if (w < d) { d = w; nah = i; } }); return nah; };
