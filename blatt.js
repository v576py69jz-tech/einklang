/* Das Blatt: weiße A4-Seiten mit der gesetzten Partitur. Darüber liegt nur die Markierung.
   Jede Seite ist 1000 Einheiten breit, alle Orte zählen in diesen Einheiten. */
import { setze, UMRISSE } from './satz.js';
import { male } from './papier.js';
import { dauer, laenge } from './noten.js';
const marke = h => `<svg class="marke" viewBox="0 0 1000 ${h}" preserveAspectRatio="none" aria-hidden="true"><g class="schleife"></g><polygon class="lauf"/><g class="klang"></g><polygon class="zeiger"/></svg>`;
const gleich = (x, y) => [x, y];
export const viereck = (a, x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => a.hin(x, y).map(v => Math.round(v * 10) / 10).join()).join(' ');
export function gesetzt(st, o = {}) {
  const { seiten, orte, eng, hoehen } = setze(st, { H: 1414, ...o });
  return { art: 'satz', eng, orte, kaesten: null, abb: seiten.map(() => ({ hin: gleich, her: gleich })), hoehen, html: seiten.map((b, i) => { const H = hoehen[i]; return `<div class="bogen" data-s="${i}" style="aspect-ratio:1000/${H}"><svg class="satz" viewBox="0 0 1000 ${H}" role="img" aria-label="Partitur Seite ${i + 1}">${i ? '' : `<defs>${UMRISSE}</defs>`}${b}</svg>${marke(H)}</div>`; }).join('') };
}
/* Bei Fotos geht dasselbe mit dem begradigten Bild, dort aber nur auf Wunsch. Eine PDF ist schon eine fertige Partitur. Solange nichts daran geändert ist, wird genau sie gezeigt, jede Seite, wie sie in der Datei steht.
   Dafür muss jeder Takt und jede Note wissen, wo sie gedruckt ist. */
export const blattGeht = s => !!(s && !s.eigen && s.dateien?.length && s.blatt?.length && s.blatt.every(b => b.bild instanceof Blob || b.art === 'pdf' && !b.dreh && s.dateien[b.datei] instanceof Blob && (!b.hf || Math.abs(b.hf - b.h) < 12)) && s.takte.every(t => t.feld && s.blatt[t.feld.seite]));
export const istPDF = s => s.blatt.every(b => b.art === 'pdf');
export function vomBlatt(s) {
  const orte = [], kaesten = new Map(), T = s.takte; let zeile = -1, war = '';
  for (let i = 0; i < T.length;) {
    /* Mehrere Takte Pause teilen sich einen gedruckten Takt */
    const f = T[i].feld, gleich = q => q && q.seite === f.seite && q.zeile === f.zeile && q.x0 === f.x0 && q.x1 === f.x1; let n = 1; while (gleich(T[i + n]?.feld)) n++; const w = f.seite + ':' + f.zeile; if (w !== war) { war = w; zeile++; }
    for (let k = 0; k < n; k++) {
      const t = T[i + k], L = laenge(t), x0 = f.x0 + (f.x1 - f.x0) * k / n, x1 = f.x0 + (f.x1 - f.x0) * (k + 1) / n, je = new Map(); t.sys.forEach((y, si) => y.st.forEach((v, vi) => { let z = 0; v.forEach((e, ei) => { const b = (e.b || []).filter(b => b && b[0] === f.seite); if (b.length) { if (e.n?.length) kaesten.set([i + k, si, vi, ei].join('.'), b); const m = Math.min(...b.map(b => b[1] + b[3] / 2)), r = Math.round(z); if (m > x0 - 4 && m < x1 + 4) je.set(r, Math.min(je.get(r) ?? 1e9, m)); } z += dauer(e); }); }));
      /* Die Zeit läuft immer nach rechts */
      const sp = []; for (const [z, x] of [...je].sort((a, b) => a[0] - b[0])) if (!sp.length || x > sp.at(-1)[1]) sp.push([z, x]); if (!sp.length || sp[0][0] > 0) sp.unshift([0, sp.length ? Math.max(x0 + 4, sp[0][1] - 24) : x0 + 6]); sp.push([L, x1]); orte[i + k] = { seite: f.seite, zeile, y0: f.y0, y1: f.y1, x: x0, r: x1, L, sp };
    }
    i += n;
  }
  const h = s.blatt.map(b => b.bild ? b.hf : b.h);
  return { art: 'blatt', eng: true, orte, kaesten, abb: h.map(() => ({ hin: gleich, her: gleich })), hoehen: h, html: h.map((H, i) => `<div class="bogen" data-s="${i}" style="aspect-ratio:1000/${H}"><img alt="Seite ${i + 1} deines Blatts" draggable="false">${marke(H)}</div>`).join('') };
}
/* Die Bilder der Seiten entstehen erst, wenn man in ihre Nähe kommt, und bleiben für das nächste Mal da */
const bilder = new WeakMap(); let schlange = Promise.resolve(), waechter = null;
const seitenbild = b => { if (b.bild) { if (!bilder.has(b.bild)) bilder.set(b.bild, URL.createObjectURL(b.bild)); return Promise.resolve(bilder.get(b.bild)); } let je = bilder.get(b.datei); if (!je) bilder.set(b.datei, je = new Map()); if (!je.has(b.nr)) je.set(b.nr, schlange = schlange.catch(() => {}).then(async () => { const c = await male(b.datei, b.nr, 2200), q = await new Promise(r => c.toBlob(r, 'image/png')); c.width = c.height = 0; return URL.createObjectURL(q); }).catch(e => { je.delete(b.nr); throw e; })); return je.get(b.nr); };
export function fuelle(s, boegen, wurzel, fehlt) {
  waechter?.disconnect(); const w = waechter = new IntersectionObserver(l => { for (const q of l) { const i = q.target.querySelector('img'), b = s.blatt[+q.target.dataset.s]; if (!q.isIntersecting) { i.removeAttribute('src'); continue; } seitenbild(b.bild ? b : { datei: s.dateien[b.datei], nr: b.nr }).then(u => { if (w === waechter) i.src = u; }, fehlt); } }, { root: wurzel, rootMargin: '0px 160% 0px 160%' }); boegen.forEach(b => w.observe(b));
}
export const trefferTakt = (b, s, x, y) => { [x, y] = b.abb[s].her(x, y); let nah = -1, d = 60; b.orte.forEach((o, i) => { if (!o || o.seite !== s) return; const w = Math.max(o.x - x, 0, x - o.r) + Math.max(o.y0 - y, 0, y - o.y1); if (w < d) { d = w; nah = i; } }); return nah; };
