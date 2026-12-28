/* Das Blatt: weiße A4-Seiten mit der gesetzten Partitur. Darüber liegt nur die Markierung.
   Jede Seite ist 1000 Einheiten breit, alle Orte zählen in diesen Einheiten. */
import { setze, UMRISSE } from './satz.js';
const marke = h => `<svg class="marke" viewBox="0 0 1000 ${h}" preserveAspectRatio="none" aria-hidden="true"><g class="schleife"></g><polygon class="lauf"/><g class="klang"></g><polygon class="zeiger"/></svg>`;
const gleich = (x, y) => [x, y];
export const viereck = (a, x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => a.hin(x, y).map(v => Math.round(v * 10) / 10).join()).join(' ');
export function gesetzt(st, o = {}) {
  const H = 1414, { seiten, orte, eng } = setze(st, { H, ...o });
  return { art: 'satz', eng, orte, kaesten: null, abb: seiten.map(() => ({ hin: gleich, her: gleich })), hoehen: seiten.map(() => H), html: seiten.map((b, i) => `<div class="bogen" data-s="${i}" style="aspect-ratio:1000/${H}"><svg class="satz" viewBox="0 0 1000 ${H}" role="img" aria-label="Partitur Seite ${i + 1}">${i ? '' : `<defs>${UMRISSE}</defs>`}${b}</svg>${marke(H)}</div>`).join('') };
}
export const trefferTakt = (b, s, x, y) => { [x, y] = b.abb[s].her(x, y); let nah = -1, d = 60; b.orte.forEach((o, i) => { if (!o || o.seite !== s) return; const w = Math.max(o.x - x, 0, x - o.r) + Math.max(o.y0 - y, 0, y - o.y1); if (w < d) { d = w; nah = i; } }); return nah; };
