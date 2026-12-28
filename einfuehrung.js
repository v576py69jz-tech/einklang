/* Kurze Einführung beim ersten Start: vier Schritte, jederzeit zu schließen, in den Einstellungen wieder zu öffnen. */
import { setze, UMRISSE } from './satz.js';
import { BEISPIELE } from './stuecke.js';
const ruhig = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

/* Die ersten Takte des Beispiels, wie die App sie selbst setzt. Ein Ton nach dem anderen färbt sich. */
function partitur() {
  const s = BEISPIELE()[0], { seiten, orte } = setze(s, { zoom: .82 }), [a, b] = [orte[0], orte[1]], x = 118, y = a.y0 - 44, w = b.r - x - 11, h = a.y1 - a.y0 + 74;
  return `<div class="iblatt"><svg viewBox="${x} ${y} ${w} ${h}" role="img" aria-label="Die ersten Takte eines Chorsatzes"><defs>${UMRISSE}</defs>${seiten[0]}</svg></div>`;
}
const BILDER = {
  klingt: partitur,
  laden: () => `<div class="iseite" role="img" aria-label="Ein Notenblatt im Kamerabild"><svg viewBox="0 0 74 100" aria-hidden="true"><path stroke="#111" stroke-width=".45" d="${[0, 1, 2, 3].map(k => [0, 1, 2, 3, 4].map(j => `M13 ${(24 + k * 17 + j * 1.9).toFixed(1)}h48`).join('')).join('')}"/><path fill="#111" d="M25 13h24v2.6h-24z"/><path class="ecken" fill="none" stroke-width="1.8" d="M5 13V5h8M61 5h8v8M69 87v8h-8M13 95H5v-8"/></svg><span></span></div>`,
  ueben: () => `<div class="ibaender" role="img" aria-label="Sopran laut, Alt, Tenor und Bass leise">${[['Sopran', 1], ['Alt', .34], ['Tenor', .34], ['Bass', .34]].map(([n, w]) => `<div><i style="--w:${w}"></i><b>${n}</b></div>`).join('')}</div>`,
  genau: () => `<div class="itreffer" role="img" aria-label="95 von 100 Noten"><i></i><p><b>95</b> von 100</p></div>`,
};
const SCHRITTE = [
  ['klingt', 'Noten, die klingen', 'Einklang liest dein Notenblatt und spielt es dir vor, alle Stimmen zusammen oder jede für sich.'],
  ['laden', 'Blatt fotografieren', 'Gerade von oben, mit viel Licht und der ganzen Seite im Bild. PDF und MusicXML gehen auch. Gelesen wird auf deinem Gerät, nichts wird hochgeladen.'],
  ['ueben', 'Deine Stimme üben', 'Unter Stimmen stellst du ein, wen du wie laut hörst. Tippe auf einen Takt, dann geht es dort los. Zum Mitnehmen gibt es jede Stimme als MP3.'],
  ['genau', 'Kurz vergleichen', 'So viele Noten waren im Test mit 42 gedruckten Stücken sofort richtig. Handschrift und unscharfe Fotos liest Einklang schlecht. Falsches änderst du unter den drei Punkten.'],
];
export function einfuehrung({ laden, zu }) {
  document.querySelector('#intro')?.remove(); const d = document.createElement('dialog'); d.id = 'intro'; d.setAttribute('aria-labelledby', 'introtitel'); let i = 0, uhr = 0;
  d.innerHTML = `<div class="ioben"><div class="ischritte" aria-hidden="true">${SCHRITTE.map(() => '<i></i>').join('')}</div><button id="introzu" class="kreuz" aria-label="Einführung schließen"></button></div><div class="ibild"></div><div class="itext" aria-live="polite"><h1 id="introtitel" tabindex="-1"></h1><p></p></div><div class="itasten"><button class="wichtig" id="iweiter"></button><button class="neben" id="izurueck"></button></div>`;
  const $ = s => d.querySelector(s), letzter = () => i === SCHRITTE.length - 1, schliesse = () => { clearInterval(uhr); if (d.open) d.close(); d.remove(); zu(); };
  const zeig = (n, rolle) => {
    i = Math.max(0, Math.min(SCHRITTE.length - 1, n)); const [bild, titel, text] = SCHRITTE[i]; clearInterval(uhr); d.querySelectorAll('.ischritte i').forEach((q, k) => q.toggleAttribute('data-da', k <= i)); $('.ibild').innerHTML = BILDER[bild](); $('.ibild').dataset.bild = bild; $('h1').textContent = titel; $('.itext p').textContent = text;
    $('#iweiter').textContent = letzter() ? 'Noten laden' : 'Weiter'; $('#izurueck').textContent = letzter() ? 'Erst umsehen' : 'Zurück'; $('#izurueck').style.visibility = i ? '' : 'hidden'; if (rolle) $('h1').focus({ preventScroll: true });
    if (bild === 'klingt') { const je = new Map(); d.querySelectorAll('.n').forEach(q => { const [t, , , e] = q.dataset.e.split('.'); if (+t > 1) return; const k = t + '.' + e; if (!je.has(k)) je.set(k, []); je.get(k).push(q); }); const l = [...je.values()]; let k = 0; const an = () => { l.forEach((q, j) => q.forEach(x => x.classList.toggle('an', j === k))); k = (k + 1) % l.length; }; an(); if (!ruhig()) uhr = setInterval(an, 540); }
  };
  $('#iweiter').onclick = () => { if (!letzter()) return zeig(i + 1, true); schliesse(); laden(); }; $('#izurueck').onclick = () => letzter() ? schliesse() : zeig(i - 1, true); $('#introzu').onclick = schliesse; d.addEventListener('cancel', v => { v.preventDefault(); schliesse(); });
  d.addEventListener('keydown', v => { if (v.key === 'ArrowRight' && !letzter()) zeig(i + 1); if (v.key === 'ArrowLeft') zeig(i - 1); });
  let x0 = null; d.addEventListener('pointerdown', v => { x0 = v.target.closest('button') ? null : v.clientX; }); d.addEventListener('pointerup', v => { if (x0 === null) return; const w = v.clientX - x0; x0 = null; if (Math.abs(w) > 46) zeig(i + (w < 0 ? 1 : -1)); });
  document.body.append(d); zeig(0); d.showModal(); $('#iweiter').focus({ preventScroll: true });
}
