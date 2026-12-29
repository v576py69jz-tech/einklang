/* Fotos und PDF, zwei Wege:
   1. copista, ein offenes Lesemodell, rechnet im Browser. Es kommt einmal von Hugging Face und bleibt dann auf dem Gerät.
   2. In Claude sind fremde Adressen gesperrt, dort liest Claude selbst. */
import { dokument, male, textzeilen } from './papier.js';
import { fussAus, titelAus, textAn, silbenAus, stricheAn } from './titel.js';
import { tinte } from './tinte.js';
import { zeichenAn, stricheAnTakte } from './anbringen.js';
import { deute, legeAn, akkord, gabelAmBild, zaehleF } from './ueber.js';
import { ausKurz, ausXML, anhaengen, gleicheSchluessel, teileDoppelte, teilbar, teileAuf, benenne, taktwechsel } from './noten.js';
const AUFTRAG = `Du liest eine gedruckte Notenseite und schreibst sie exakt ab. Schreibe nur, was gedruckt ist. Verlass dich nicht auf dein Gedächtnis, auch wenn du das Stück kennst, denn Tonart und Satz können abweichen.

Geh so vor: Zähle zuerst die Notensysteme je Akkolade und die Takte je Zeile. Bestimme Schlüssel, Vorzeichen und Taktart. Lies dann System für System, Takt für Takt. Bestimme jede Tonhöhe über Linie und Zwischenraum. Prüfe, dass die Notenwerte jedes Taktes die Taktart füllen.

Antworte nur mit JSON:
{"titel":"","von":"","bpm":96,"zeit":"4/4","tonart":0,"systeme":[{"teil":"Sopran","schluessel":"G","takte":["F#4:q=Freu- G4:q=de A4:h","..."]}]}

- tonart: Zahl der Kreuze, Be als negative Zahl.
- systeme: ein Eintrag je Notensystem der Akkolade, über alle Zeilen der Seite hinweg fortlaufend. Jedes System hat gleich viele Takte. Klavier hat zwei Einträge mit demselben Namen in "teil".
- schluessel: G, F, C3 (Alt), C4 (Tenor) oder G8 (Violinschlüssel mit 8 darunter, Tonhöhen klingend also eine Oktave tiefer schreiben).
- Ein Takt ist eine Zeichenkette mit Noten, getrennt durch Leerzeichen: Tonhöhe:Wert.
- Tonhöhe: C4 ist das eingestrichene c. Schreibe den klingenden Ton mit # oder b, also Vorzeichen der Tonart und des Taktes schon eingerechnet: in D-Dur F#4, nicht F4. Das deutsche H ist B4, das deutsche B ist Bb4. Akkord: C4+E4+G4. Pause: r.
- Wert: w Ganze, h Halbe, q Viertel, e Achtel, s Sechzehntel, t Zweiunddreißigstel. Punkt dahinter für punktiert: q. Triole: 3 dahinter: e3. Fermate: * dahinter. Haltebogen zur nächsten gleichen Note: ~ dahinter. Reihenfolge: q.3*~
- Liedtext der ersten Strophe: =Silbe ohne Leerzeichen, mit - am Ende, wenn das Wort weitergeht.
- Zwei Stimmen in einem System: mit " // " trennen, Oberstimme zuerst, jede füllt den Takt.
- Am Taktanfang falls nötig: T3/4 neue Taktart, K-2 neue Tonart, |: Wiederholung beginnt, V1 oder V2 Klammer. Am Taktende :| Wiederholung endet.
- bpm: Viertel pro Minute, aus der Tempoangabe, sonst passend geschätzt.
- Kannst du etwas nicht lesen, setze eine Pause in passender Länge. Steht auf dem Bild keine Notenschrift, antworte {"systeme":[]}.`;
let sample; export const inClaude = () => !!window.claude;
export const kannLesen = async () => { if (!inClaude()) return typeof Worker === 'function' && typeof WebAssembly === 'object'; try { sample ??= await window.claude?.use?.('sample') ?? null; return !!sample && !!(await sample.limits()).images; } catch { return false; } };
async function alsBild(quelle, b, h, max = 2400) { const f = Math.min(1, max / Math.max(b, h)), c = document.createElement('canvas'); c.width = Math.round(b * f); c.height = Math.round(h * f); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(quelle, 0, 0, c.width, c.height); return new Promise((ok, nein) => c.toBlob(x => x ? ok(x) : nein(new Error('Das Bild ist zu groß.')), 'image/jpeg', .9)); }
/* Datei → Liste von Seiten. Jede Seite ist eine Vorschau, die auf ihre unveränderte Datei zeigt. */
export async function seitenAus(roh) {
  /* Eigene Kopie, denn auf dem iPhone verschwindet die ausgewählte Datei sonst irgendwann */
  const datei = new Blob([await roh.arrayBuffer()], { type: roh.type || (/\.pdf$/i.test(roh.name) ? 'application/pdf' : '') }), name = roh.name || '', breit = inClaude() ? 2400 : 900;
  if (/pdf$/i.test(datei.type)) {
    let d; try { d = await dokument(datei); } catch { throw new Error('Diese PDF lässt sich nicht öffnen.'); }
    const aus = []; for (let i = 1; i <= Math.min(d.numPages, 40); i++) { const c = await male(datei, i, inClaude() ? 1700 : 640); aus.push(Object.assign(await alsBild(c, c.width, c.height), { datei, name, art: 'pdf', nr: i, h: 1000 * c.height / c.width })); c.width = 0; } return aus;
  }
  const u = URL.createObjectURL(datei); try { const b = new Image(); b.src = u; await b.decode(); return [Object.assign(await alsBild(b, b.naturalWidth, b.naturalHeight, breit), { datei, name, art: 'bild', nr: 1, h: 1000 * b.naturalHeight / b.naturalWidth })]; } catch { throw new Error('Dieses Bild lässt sich nicht öffnen. JPG, PNG und PDF gehen immer.'); } finally { URL.revokeObjectURL(u); }
}
/* ---------- copista ---------- */
let arbeiter = null, nr = 0;
/* Auf mehreren Kernen geht das Lesen viel schneller, wenn der Browser es freigibt (siehe sw.js). Ist es dabei zweimal abgebrochen, bleibt es bei einem Kern. */
const KERNE = 'einklang-kerne', merkKerne = w => { try { w ? localStorage.setItem(KERNE, w) : localStorage.removeItem(KERNE); } catch { } }, standKerne = () => { try { return localStorage.getItem(KERNE); } catch { return null; } };
const kerne = () => self.crossOriginIsolated && standKerne() !== 'aus' ? Math.min(4, Math.max(2, Math.ceil((navigator.hardwareConcurrency || 2) / 2))) : 1;
function ruf(aufgabe, daten, stand, signal) {
  arbeiter ||= new Worker(new URL('./lesemodell/worker.js?kerne=' + kerne(), import.meta.url), { type: 'module' }); const w = arbeiter, id = ++nr;
  return new Promise((ok, nein) => { const weg = () => { w.removeEventListener('message', hoer); w.removeEventListener('error', aus); signal.removeEventListener('abort', stopp); }, tot = f => { weg(); w.terminate(); if (arbeiter === w) arbeiter = null; nein(f); }, stopp = () => tot(new Error('Abgebrochen.')), aus = v => { v.preventDefault?.(); tot(technisch('Das Lesen ist abgestürzt, wahrscheinlich reicht der Speicher nicht. Schließ andere Tabs und nimm die schnelle Fassung.')); }, hoer = ({ data: d }) => { if (d.id !== id) return; if (d.type === 'progress') stand?.(d.progress); else { weg(); d.type === 'result' ? ok(d.result) : nein((/fetch|load failed|network|metadata|download/i.test(d.message) ? Error : technisch)(/fetch|load failed|network|metadata|download/i.test(d.message) ? 'Das Lesemodell ließ sich nicht laden. Prüf deine Verbindung und versuch es noch einmal.' : 'Diese Seite konnte nicht gelesen werden. Fotografiere sie gerade von oben, mit viel Licht.')); } };
    w.addEventListener('message', hoer); w.addEventListener('error', aus); signal.addEventListener('abort', stopp); w.postMessage({ id, task: aufgabe, ...daten }); });
}
/* Die Seite als Bildpunkte, nur zum Lesen. Angezeigt wird immer die Datei selbst. */
async function pixel(s) {
  let c; if (s.art === 'pdf') { c = await male(s.datei, s.nr, s.h > 1000 ? 3300000 / s.h : 3300); } else { const u = URL.createObjectURL(s.datei); try { const b = new Image(); b.src = u; await b.decode(); const f = Math.min(1, 3500 / Math.max(b.naturalWidth, b.naturalHeight)); c = document.createElement('canvas'); c.width = Math.round(b.naturalWidth * f); c.height = Math.round(b.naturalHeight * f); const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, c.width, c.height); } finally { URL.revokeObjectURL(u); } }
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height); c.width = 0; return { data: d.data, width: d.width, height: d.height };
}
/* Akkorde mit Basston stehen zweizeilig, Zusätze wie 7 und 9 sind klein hochgestellt. Beides wird noch einmal größer gelesen. */
async function feiner(l, band, lies1) {
  const hoch = l.filter(z => akkord(z.text.trim())).map(z => z.y1 - z.y0).sort((a, b) => a - b), hm = hoch[hoch.length >> 1] || band.sp * 2.6, aus = []; for (const z of l) {
    const h = z.y1 - z.y0, t = z.text.trim(); if (/^[A-H]/.test(t) && t.length < 8 && h > hm * 1.45 && z.y0 < band.y0 - band.sp * 3 && !/^[A-Z]$/.test(t)) { const m = (z.y0 + z.y1) / 2, q = await lies1([[z.x0, z.y0, z.x1, m + .5], [z.x0, m - .5, z.x1, z.y1]], true); if (q.every(k => akkord(k.text.trim()))) { aus.push(...q); continue; } }
    if (/^[A-H][b#]?m?[^\s\w()+/#]$/.test(t)) { const c = z.zeichen.at(-1), v = z.zeichen.at(-2), [q] = await lies1([[(c.x + v.x) / 2 + band.sp * .12, z.y0, z.x1, z.y0 + h * .68]], true), n = q.text.trim().match(/^(\d{1,2})$/)?.[1]; z.text = t.slice(0, -1) + (n || ''); z.zeichen = z.zeichen.slice(0, -1).concat(n ? [{ c: n, x: c.x }] : []); z.roh = q.text; } aus.push(z);
  } return aus;
}
/* Das Schriftmodell liest manchmal Wörter, wo nur Trennstriche oder nichts steht. Ein Buchstabe zählt nur, wenn an seiner Stelle auch etwas Hohes gedruckt ist. */
function nurMitTinte(l, bild, f) {
  /* Fehlt zwischen zwei Buchstaben das Leerzeichen, obwohl dort eine Lücke gedruckt ist, wird es ergänzt */
  const luecke = z => { const h = z.y1 - z.y0, aus = []; z.zeichen.forEach((c, i) => { const v = z.zeichen[i - 1]; if (v && /\S/.test(c.c) && /\S/.test(v.c) && c.x - v.x > h * .42) { let leer = 0, max = 0, wo = 0; for (let x = Math.round(v.x / f); x <= c.x / f; x++) { let n = 0, g = 0; for (let y = Math.round((z.y0 + h * .12) / f); y < (z.y1 - h * .1) / f; y++) { g++; if (bild.dunkel(x, y)) n++; } if (n && n < g * .97) leer = 0; else if (++leer > max) { max = leer; wo = x - leer / 2; } } if (max * f > h * .27) aus.push({ c: ' ', x: wo * f }); } aus.push(c); }); return aus.length === z.zeichen.length ? z : { ...z, zeichen: aus, text: aus.map(c => c.c).join('') }; };
  l = l.map(luecke);
  return l.flatMap(z => { const h = z.y1 - z.y0, da = z.zeichen.map(c => { if (!/[\p{L}\p{N}]/u.test(c.c)) return true; const k = bild.eng((c.x - h * .3) / f, z.y0 / f, (c.x + h * .3) / f, z.y1 / f); return !!k && (k[3] - k[1]) * f > h * .28; }), b = z.zeichen.filter(c => /[\p{L}\p{N}]/u.test(c.c)).length, fehlt = da.filter(v => !v).length; if (!fehlt) return [z]; if (fehlt > b * .3) return []; const zeichen = z.zeichen.filter((_, i) => da[i]); return [{ ...z, zeichen, text: zeichen.map(c => c.c).join('') }]; });
}
/* Wörter in einer Textzeile, die beim Suchen durchgefallen sind, stehen als Tinte zwischen den gelesenen. Sie werden einzeln nachgelesen. */
async function textReste(l, baender, lies1, bild, f) {
  for (const b of baender) { const hier = l.filter(z => (z.y0 + z.y1) / 2 > b.y0 && (z.y0 + z.y1) / 2 < b.y1 && z.sicher > .8 && /\p{L}{2}/u.test(z.text)), reihen = []; for (const z of hier) { const m = (z.y0 + z.y1) / 2, r = reihen.find(r => Math.abs(r.m - m) < b.sp * .8); if (r) r.z.push(z); else reihen.push({ m, z: [z] }); }
    for (const r of reihen) { if (r.z.reduce((a, z) => a + z.x1 - z.x0, 0) < 90) continue; const mitte = g => { const q = r.z.map(g).sort((a, b) => a - b); return q[q.length >> 1]; }, y0 = mitte(z => z.y0), y1 = mitte(z => z.y1), h = y1 - y0, belegt = l.filter(z => z.y1 > y0 + h * .3 && z.y0 < y1 - h * .3).flatMap(z => z.zeichen.filter(c => /\S/.test(c.c)).map(c => [(c.x - h * .42) / f, 0, (c.x + h * .42) / f, 0])), k = bild.reste(b.x0 / f, (y0 + h * .12) / f, 1000 / f, (y1 - h * .08) / f, b.sp / f, belegt).filter(k => (k[3] - k[1]) * f > h * .36); if (!k.length || k.length > 14) continue;
      const g = h * .16, q = await lies1(k.map(k => [k[0] * f - g, y0, k[2] * f + g, y1]), true); for (const z of q) if (z.sicher > .82 && /\p{L}|^\d+\.$/u.test(z.text)) l.push({ ...z, rest: true }); } } return l;
}
/* Ein durchgestrichener Kreis (halbvermindert) sieht für das Schriftmodell aus wie eine Null */
function ringe(l, bild, f) {
  const p = v => v / f;
  for (const z of l) { const m = z.text.trim().match(/^([A-H][b#]?)[0oOØø°](?=7)/), c = m && z.zeichen.filter(c => /\S/.test(c.c))[m[1].length]; if (!c) continue; const h = z.y1 - z.y0, x = p(c.x), y0 = p(z.y0), r = p(h) * .09; let best = 1; for (let y = y0 + p(h) * .24; y < y0 + p(h) * .5; y += 1) for (let q = x - p(h) * .1; q <= x + p(h) * .1; q += 1) best = Math.min(best, bild.anteil(q - r, y - r, q + r, y + r)); z.text = z.text.trim().replace(/^([A-H][b#]?)[0oOØø°]/, `$1${(bild.loecher(x - p(h) * .3, y0, x + p(h) * .3, y0 + p(h) * .75) || (best > .12 ? 2 : 1)) > 1 ? 'ø' : '°'}`); }
  return l;
}
/* Marken stehen im Kasten. Der Kasten ist leichter zu finden als ein einzelner Buchstabe wie I, sein Inhalt wird für sich gelesen. */
async function marken(l, band, lies1, bild, f) {
  const p = v => v / f, sp = p(band.sp), k = bild.kaesten(p(band.x0) - 2 * sp, p(Math.max(band.v, band.y0 - band.sp * 16)), 1000 / f, p(band.y0 - band.sp * 3), sp); if (!k.length) return l; const g = sp * .3, q = await lies1(k.map(k => [k[0] + g, k[1] + g, k[2] - g, k[3] - g].map(v => v * f)), true);
  for (const [i, z] of q.entries()) { const [x0, y0, x1, y1] = k[i].map(v => v * f), t = z.text.trim().toUpperCase(), eng = bild.eng(k[i][0] + g, k[i][1] + g, k[i][2] - g, k[i][3] - g), schmal = eng && eng[2] - eng[0] < (eng[3] - eng[1]) * .62, w = /^[1L|!\[\]]$/.test(t) && schmal || !t && schmal ? 'I' : /^[A-Z]\d?$|^\d{1,3}$/.test(t) && z.sicher > .5 ? t : ''; if (!w) continue; const alt = l.find(o => o.text.trim().startsWith(w) && (o.x0 + o.x1) / 2 > x0 - band.sp && o.x0 < x1 && (o.y0 + o.y1) / 2 > y0 - band.sp && (o.y0 + o.y1) / 2 < y1 + band.sp && o.x1 - o.x0 > (x1 - x0) * 1.9); if (alt) continue; l = l.filter(o => !(o.x0 > x0 - band.sp && o.x1 < x1 + band.sp && (o.y0 + o.y1) / 2 > y0 && (o.y0 + o.y1) / 2 < y1)); l.push({ text: w, sicher: .97, marke: true, x0, y0, x1, y1, zeichen: [] }); } return l;
}
/* Akkorde, die zweistöckig mit Bruchstrich gedruckt sind, und einzelne Zeichen in der Akkordzeile, die beim ersten Lesen durchgefallen sind */
async function ergaenze(l, band, lies1, bild, f) {
  const p = v => v / f, sp = p(band.sp), oben = p(Math.max(band.v, band.y0 - band.sp * 9.5)), unten = p(band.y0 - band.sp * 1.2), B = 1000 / f, um = k => k.map(v => v * f);
  /* Fehlt einem Akkord seine kleine hochgestellte Zahl, wird sie einzeln gelesen */
  const hoch = async (t, k) => { if (!/^[A-H][b#]?m?$/.test(t)) return t; const q = bild.hochgestellt(k); if (!q || q.k[2] - q.k[0] > q.h * 2.6 || q.k[2] - q.k[0] < q.h * .16 || q.k[3] - q.k[1] < q.h * .35) return t; if (/[b#]$/.test(t) && q.k[2] - q.k[0] < q.h * .5 && q.n <= 2) return t; const g = q.h * .14, [z] = await lies1([um([q.k[0] - g, q.k[1] - g, q.k[2] + g, q.k[3] + g])], true), n = z.text.replace(/\s/g, ''), v = t + (/^\d/.test(n) || n[0] === '+' || n[0] === '(' ? n : ''); return z.sicher > .6 && v !== t && akkord(v) || t; };
  l = l.flatMap(z => { const w = z.text.trim().split(/\s+/); if (w.length < 2 || !w.every(t => akkord(t))) return [z]; const h = z.y1 - z.y0, aus = []; let i = 0; for (const t of w) { while (i < z.zeichen.length && /\s/.test(z.zeichen[i].c)) i++; const c = z.zeichen.slice(i, i + t.length); i += t.length; if (c.length) aus.push({ ...z, text: t, zeichen: c, x0: c[0].x - h * .32, x1: c.at(-1).x + h * .36 }); } return aus; });
  for (const z of l) { const t = akkord(z.text.trim()); if (t && !t.includes('/') && band.y0 - (z.y0 + z.y1) / 2 < band.sp * 9) { const v = await hoch(t, [p(z.x0), p(z.y0), p(z.x1), p(z.y1)]); if (v !== t) { z.text = v; z.sicher = Math.max(z.sicher, .85); } } }
  const br = bild.brueche(p(band.x0) - sp, oben, B, unten, sp); if (br.length) { const g = .22 * sp, kasten = br.flatMap(b => [[b.o[0] - g, b.o[1] - g, b.o[2] + g, b.o[3] + g * .3], [b.u[0] - g, b.u[1] - g * .3, b.u[2] + g, b.u[3] + g]]), q = await lies1(kasten.map(um), true); for (const [i, b] of br.entries()) { const sauber = t => { t = t.trim().replace(/^[()\s]+/, ''); return akkord(t) || akkord(t.replace(/[^\w)+°#]$/, '')); }; let o = sauber(q[2 * i].text); const u = sauber(q[2 * i + 1].text.trim().replace(/^[a-h]/, c => c.toUpperCase())); if (!o || !u || o.includes('/') || !/^[A-H][b#]?$/.test(u) || q[2 * i].sicher < .6 || q[2 * i + 1].sicher < .33) continue; o = await hoch(o, [b.o[0], b.o[1], b.o[2], b.y - 1]); /* Eine breite hochgestellte 6 ist ein 6/9 */ if (/^[A-H][b#]?6$/.test(o) && b.o[2] - b.o[0] > (b.o[3] - b.o[1]) * (o.length > 2 ? 1.95 : 1.5)) o = o.slice(0, -1) + '%'; const [x0, y0, x1, y1] = um([Math.min(b.o[0], b.u[0]), b.o[1], Math.max(b.o[2], b.u[2]), b.u[3]]), drin = z => (z.x0 + z.x1) / 2 > x0 - band.sp * .5 && (z.x0 + z.x1) / 2 < x1 + band.sp * .5 && (z.y0 + z.y1) / 2 > y0 - band.sp * .3 && (z.y0 + z.y1) / 2 < y1 + band.sp * .3 && z.x1 - z.x0 < (x1 - x0) * 1.8; l = l.filter(z => !drin(z)); l.push({ text: o + '/' + u, sicher: .99, bruch: true, x0, x1, y0: um([b.u[1]])[0], y1, oben: y0, zeichen: [] }); } }
  /* Akkorde stehen in einer oder zwei Höhen. In jeder dieser Höhen wird nachgesehen, ob noch ungelesene Zeichen stehen. */
  const fraglich = z => !z.bruch && !z.rest && z.text.trim().length < 6 && (!akkord(z.text.trim()) || z.sicher < .72) && !/^(p+|f+|m[pf]|s?fz?|\d+)$/.test(z.text.trim()), da = l.filter(z => !z.bruch && akkord(z.text.trim()) && z.sicher > .8 && band.y0 - (z.y0 + z.y1) / 2 < band.sp * 7.5).concat(l.filter(z => z.bruch)); if (!da.length) return l;
  const mitte = (l, g) => { const q = l.map(g).sort((a, b) => a - b); return q[q.length >> 1]; }, h = mitte(da, z => z.y1 - z.y0), reihen = []; for (const z of da) { const m = (z.y0 + z.y1) / 2, r = reihen.find(r => Math.abs(r.m - m) < band.sp * .8); if (r) r.z.push(z); else reihen.push({ m, z: [z] }); } if (!reihen.some(r => band.y0 - r.m < band.sp * 4.4)) reihen.push({ m: band.y0 - band.sp * 3.6, z: [] });
  for (const r of reihen) { const m = r.z.length ? mitte(r.z, z => (z.y0 + z.y1) / 2) : r.m, y0 = m - h / 2, y1 = m + h / 2, belegt = l.filter(z => !fraglich(z) && z.y1 > y0 + h * .25 && (z.oben ?? z.y0) < y1 - h * .25).map(z => [p(z.x0) - sp * .3, 0, p(z.x1) + sp * .3, 0]), k = bild.reste(p(band.x0) + sp * 3, p(y0 - h * .1), B, p(y1 + h * .1), sp, belegt).filter(k => k[3] - k[1] > p(h) * .4); if (!k.length || k.length > 40) continue;
    const g = .22 * sp, q = await lies1(k.map(k => um([k[0] - g, k[1] - g, k[2] + g, k[3] + g])), true); for (const [i, z] of q.entries()) { const t = akkord(z.text.trim()); if (z.sicher > (t?.length > 1 ? .62 : .8) && t) { l = l.filter(o => !(fraglich(o) && Math.min(o.x1, z.x1) > Math.max(o.x0, z.x0) && Math.abs(o.y0 + o.y1 - z.y0 - z.y1) < h * 2)); l.push({ ...z, text: await hoch(t, k[i]), sicher: Math.max(.86, z.sicher), rest: true }); } } } return l;
}
/* Hat die PDF echten Text, gilt seine Schreibweise. Was das Schriftmodell übersehen hat, kommt dazu. */
function ausPDF(l, zeilen, b) {
  const drin = zeilen.filter(p => { const m = (p.y0 + p.y1) / 2; return m > b.v && m < b.y0 && /[\p{L}\d]/u.test(p.text); }), belegt = new Set();
  for (const p of drin) { const t = p.text.trim().replace(/♯/g, '#').replace(/♭/g, 'b'), h = p.y1 - p.y0; for (const z of l) { if (Math.min(z.y1, p.y1) - Math.max(z.y0, p.y0) < h * .4) continue; const u = Math.min(z.x1, p.x1) - Math.max(z.x0, p.x0); if (u < h * .2) continue; belegt.add(p); if (u < (z.x1 - z.x0) * .55 || u < (p.x1 - p.x0) * .55) continue; if (akkord(t) || /\p{L}{3}/u.test(t)) { z.text = t; z.sicher = Math.max(z.sicher, .97); z.zeichen = p.zeichen; } } }
  for (const p of drin) if (!belegt.has(p) && (akkord(p.text.trim().replace(/♯/g, '#').replace(/♭/g, 'b')) || /\p{L}{3}/u.test(p.text))) l.push({ ...p, text: p.text.trim().replace(/♯/g, '#').replace(/♭/g, 'b'), sicher: .96 }); return l;
}
async function liesCopista(seiten, { signal, stand, groesse }) {
  let xml = '', titel = '', von = '', tempo = 0, kopfteil = null, fuss = []; const felder = new Map(), takte = [], blatt = [], dateien = [], texte = [], funde = [], laut = [], blaetter = []; let strichelt = false;
  for (let i = 0; i < seiten.length; i++) {
    const q = seiten[i]; stand(i, 0, 'Seite wird vorbereitet'); const bild = await pixel(q); let ecken = null;
    /* Nur Fotos haben einen Rand und liegen schräg. Zum Lesen wird eine gerade Kopie gerechnet, die Orte werden danach auf das Original zurückgerechnet. */
    if (q.art === 'bild') try { ecken = await ruf('detect', { image: bild }, p => stand(i, .03, /download/.test(p.stage) ? 'Lesemodell wird geladen' : 'Seite wird gesucht'), signal); } catch (e) { if (signal.aborted) throw e; }
    let seite = ecken ? await ruf('flatten', { image: bild, quad: ecken, strength: .6, lighting: 1 }, null, signal) : bild; try { seite = await ruf('lage', { image: seite, mitSchrift: q.art === 'bild' }, null, signal) || seite; } catch (e) { if (signal.aborted) throw e; } const f = 1000 / seite.width, hf = 1000 * seite.height / seite.width; let d = dateien.indexOf(q.datei); if (d < 0) d = dateien.push(q.datei) - 1; blatt.push({ h: q.h, hf, art: q.art, datei: d, nr: q.nr, ecken: ecken?.map(([x, y]) => [x * 1000 / bild.width, y * 1000 / bild.width]) || null });
    const r = await ruf('recognize', { size: groesse, image: seite, page: i, count: seiten.length }, p => stand(i, .05 + p.ratio * .8, /download/.test(p.stage) ? 'Lesemodell wird geladen' : /init/.test(p.stage) ? 'Lesemodell startet' : 'Noten werden gelesen'), signal); xml = r.musicXml;
    blaetter.push({ f, staves: r.staves, zeichen: r.zeichen }); const sys = r.staves.map(s => ({ x0: s.x0 * f, x1: s.x1 * f, y0: s.y0 * f, y1: s.y1 * f, sp: s.sp * f, system: s.system })), je = new Map(); for (const s of r.symbols) if (s.family === 'note' || s.family === 'rest') { felder.set(s.id, [i, ...[s.box[0], s.box[1], s.box[2] - s.box[0], s.box[3] - s.box[1]].map(v => Math.round(v * f * 10) / 10), s.staff, ...(s.bk ? [s.bk] : [])]); if (s.staff >= 0) sys[s.staff].system = s.system; }
    void je; for (const t of r.takte) takte.push({ seite: i, zeile: t.system, n: r.staves.filter(q => q.system === t.system).length, x0: t.x0 * f, x1: t.x1 * f, y0: Math.max(0, t.y0 * f), y1: Math.min(hf, t.y1 * f) });
    /* Lautstärken und Gabeln erkennt das Lesemodell als Zeichen, mit dem Notensystem, an dem sie stehen */
    for (const n of new Set(sys.map(s => s.system))) { const mein = sys.map((s, k) => ({ ...s, k })).filter(s => s.system === n).sort((a, b) => a.y0 - b.y0), l = r.symbols.filter(q => (q.family === 'dynamic' || q.family === 'hairpin') && mein.some(s => s.k === q.staff)).map(q => { const g = q.family === 'hairpin' && gabelAmBild(seite, q.box, mein[0].sp / f); return { art: g === false ? 'dyn' : 'gabel', w: g === false ? q.p < .92 ? zaehleF(q.value, (q.box[2] - q.box[0]) * f, mein[0].sp) : q.value : g?.w, p: q.p, x0: (g ? g.x0 : q.box[0]) * f, x1: (g ? g.x1 : q.box[2]) * f, k: mein.findIndex(s => s.k === q.staff), wo: (q.box[1] + q.box[3]) / 2 * f > (sys[q.staff].y0 + sys[q.staff].y1) / 2 ? 2 : 1 }; }).filter(q => q.w); laut.push({ seite: i, zeile: n, n: mein.length, sp: mein[0].sp, l }); }
    if (!sys.length) continue; stand(i, .88, 'Titel und Text werden gelesen');
    /* Schrift: zuerst der Text in der PDF, sonst wird er vom Bild gelesen */
    const oben = Math.min(...sys.map(s => s.y0)), baender = sys.map((s, k) => { const u = Math.min(hf, ...sys.filter(o => o.y0 > s.y1).map(o => o.y0)); return { k, x0: s.x0, y0: s.y1 + s.sp * .6, y1: Math.min(u - .2 * s.sp, s.y1 + s.sp * 15), yOben: s.y0, sp: s.sp, naechste: u, system: s.system }; });
    /* Auf Fotos ist die Schrift weicher, dort sucht das Schriftmodell feiner */
    const bildTinte = tinte(seite), lang = ecken ? 2240 : 1600;
    const px = b => [Math.max(0, Math.round(b[0] / f)), Math.max(0, Math.round(b[1] / f)), Math.min(seite.width, Math.round(b[2] / f)), Math.min(seite.height, Math.round(b[3] / f))], lies1 = async (b, direkt) => (await ruf('schrift', { image: seite, wo: { bereiche: b.map(px), direkt, genau: !direkt, lang } }, null, signal)).map(z => ({ ...z, x0: z.x0 * f, x1: z.x1 * f, y0: z.y0 * f, y1: z.y1 * f, zeichen: z.zeichen.map(c => ({ c: c.c, x: c.x * f })) }));
    try {
      let zeilen = q.art === 'pdf' ? await textzeilen(q.datei, q.nr) : [], kopf = !i ? titelAus(zeilen, oben, q.name) : null, silben = silbenAus(zeilen, baender); const wo = []; if (kopf && !kopf.titel) wo.push([0, 0, seite.width, Math.max(40, Math.round((oben - 4) / f))]); if (silben.length < 8) for (const b of baender) if (b.y1 - b.y0 > b.sp * 2) wo.push([0, Math.round(b.y0 / f), seite.width, Math.round(b.y1 / f)]);
      const fussAb = Math.max(...sys.map(s => s.y1 + s.sp * 9)); if (!i && wo.length && hf - fussAb > 30) wo.push([0, Math.round(fussAb / f), seite.width, seite.height - 4]); if (!i) fuss = fussAus(zeilen, fussAb, fussAb - sys.at(-1).sp * 7.5); if (wo.length) { let gelesen = (await ruf('schrift', { image: seite, wo: { bereiche: wo, lang } }, null, signal)).map(z => ({ ...z, x0: z.x0 * f, x1: z.x1 * f, y0: z.y0 * f, y1: z.y1 * f, zeichen: z.zeichen.map(c => ({ c: c.c, x: c.x * f })) })); if (!i && !fuss.length) fuss = fussAus(gelesen, fussAb, fussAb - sys.at(-1).sp * 7.5); gelesen = await textReste(nurMitTinte(gelesen, bildTinte, f), baender, lies1, bildTinte, f); if (kopf && !kopf.titel) { const vorher = kopf.tempo; kopf = titelAus(gelesen, oben, q.name); kopf.tempo ||= vorher; } if (silben.length < 8) silben = silbenAus(gelesen, baender); }
      if (silben.length) stricheAn(silben, seite, f);
      if (kopf) { ({ titel, von, tempo } = kopf); kopfteil = kopf.kopf || null; } texte.push(...silben.map(s => ({ ...s, seite: i, system: sys[s.staff].system, sysZahl: sys.filter(o => o.system === sys[s.staff].system).length })));
      /* Alles, was über den Systemen steht */
      stand(i, .94, 'Akkorde und Marken werden gelesen'); const nrs = [...new Set(sys.map(s => s.system))].sort((a, b) => a - b), bandVon = nrs.map((n, j) => { const o = sys.filter(s => s.system === n).reduce((a, b) => a.y0 < b.y0 ? a : b), v = j ? Math.max(...sys.filter(s => s.system === nrs[j - 1]).map(s => s.y1)) + o.sp * 2 : Math.max(0, o.y0 - o.sp * 17); return { ...o, n, v }; });
      for (const b of bandVon) { if (b.y0 - b.v < b.sp * 2) continue; let l = await lies1([[0, b.v, 1000, b.y0 + b.sp * .5]]); if (zeilen.length) l = ausPDF(l, zeilen, b); l = await feiner(l, b, lies1); l = await ergaenze(l, b, lies1, bildTinte, f); l = await marken(ringe(l, bildTinte, f), b, lies1, bildTinte, f); for (const z of l) { const t = z.text.trim(); if (z.marke || z.bruch || t.length < 4) continue; const k = [z.x0, z.y0, z.x1, z.y1].map(v => v / f), sp = b.sp / f; if (bildTinte.rahmen(k, sp)) z.kasten = true; if (/^(poco|molto|rit|rall|accel|cresc|dim|string|allarg|calando|morendo)/i.test(t)) { const h = k[3] - k[1], e = bildTinte.gestrichelt(k[2] - h * (/[.\-_]{2}\s*$/.test(t) ? .75 : .1), k[1] + h * .25, k[3], Math.min(seite.width, (b.x1 + b.sp * 3) / f), sp); if (e) z.bis = e * f; } }
        const teile = deute(l, b); if (strichelt) { const sp = b.sp / f, e = bildTinte.gestrichelt(b.x0 / f, (b.y0 - b.sp * 11) / f, (b.y0 - b.sp * 5) / f, seite.width, sp, 15); if (e && !teile.some(q => q.art === 'tempo' && q.x < e * f)) teile.push({ art: 'weiter', bis: e * f, x: b.x0, m: b.x0, y: 8 }); } strichelt = teile.some(q => q.bis > b.x1 - b.sp * 4); funde.push({ seite: i, zeile: b.n, teile }); }
    } catch (e) { if (signal.aborted) throw e; console.warn('Schrift', e); }
  }
  let r; try { r = ausXML(xml, '', felder); } catch { throw new Error('Hier habe ich keine Noten gefunden. Fotografiere gerade von oben, mit viel Licht.'); }
  const s = r.stueck; if (!s.takte.some(t => t.sys.some(y => y.st.some(v => v.some(e => e.n?.length))))) throw new Error('Hier habe ich keine Noten gefunden. Fotografiere gerade von oben, mit viel Licht.');
  const datei = (seiten[0].name || '').replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim(); s.titel = titel || (datei && !/^(img|image|foto|photo|scan|dsc|bild)?[\s\d._-]*$/i.test(datei) ? datei : 'Blatt vom ' + new Date().toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })); s.von = von; if (kopfteil) s.kopf = kopfteil; if (fuss.length) s.fuss = fuss; if (tempo) { const [z, w] = s.takte[0].zeit; s.bpm = Math.min(330, Math.round(tempo * (w === 8 && z % 3 === 0 ? 1.5 : 1))); } s.takte.forEach((t, i) => { if (takte[i]) t.feld = takte[i]; }); taktwechsel(s); stricheAnTakte(s, blaetter); s.gerichtet = 0; gleicheSchluessel(s); zeichenAn(s, blaetter); s.blatt = blatt; s.dateien = dateien; const text = textAn(s, texte); teileDoppelte(s); legeAn(s, funde, laut); const zwei = teilbar(s).map((x, i) => x && s.teile[i].sys === 1); if (zwei.some(Boolean)) teileAuf(s, zwei); else benenne(s); return { stueck: s, fehler: 0, passt: true, ohneText: !text, text, titel: !!titel };
}
const technisch = t => Object.assign(new Error(t), { technisch: true });
export async function lies(seiten, wie) {
  const viele = kerne() > 1; if (viele) merkKerne(standKerne() === '1' ? 'aus' : standKerne() ? '1' : '0');
  try { return await liesAlle(seiten, wie); } catch (e) {
    if (!viele || !e.technisch || wie.signal.aborted) throw e;
    merkKerne('aus'); arbeiter?.terminate(); arbeiter = null; try { return await liesAlle(seiten, wie); } catch (f) { merkKerne(null); throw f; }
  } finally { if (viele && standKerne() !== 'aus') merkKerne(null); }
}
async function liesAlle(seiten, { signal, stand, groesse = '2m' }) {
  if (!inClaude()) return liesCopista(seiten, { signal, stand, groesse });
  if (!await kannLesen()) throw new Error('Claude kann hier gerade keine Bilder lesen.'); let ganz = null, fehler = 0, passt = true;
  for (let i = 0; i < seiten.length; i++) {
    stand(i, 0); let a; try { a = await sample([{ role: 'user', content: AUFTRAG }], { images: [seiten[i]], modelTier: 'complex', signal, cache: false, onText: ({ text }) => { const letzter = text.split('"takte"').pop(); const t = (text.match(/"takte"/g) || []).length ? (letzter.match(/",/g) || []).length + 1 : 0; stand(i, Math.min(.92, t / 26), t ? `Takt ${t}` : ''); } }); }
    catch (e) { if (signal.aborted) throw new Error('Abgebrochen.'); throw new Error({ not_granted: 'Du hast das Lesen durch Claude nicht erlaubt. Ohne das geht es hier nicht.', rate_limited: 'Dein Claude-Limit ist gerade erreicht. Versuch es später noch einmal.' }[e?.code] || 'Das Lesen hat nicht geklappt. Versuch es noch einmal.'); }
    if (a.truncated) throw new Error(`Seite ${i + 1} ist zu voll für einen Durchgang. Fotografiere sie in zwei Hälften.`);
    let r; try { const t = a.text; r = ausKurz(JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1))); } catch { throw new Error(`Auf Seite ${i + 1} habe ich keine Noten gefunden. Fotografiere gerade von oben, mit viel Licht.`); }
    fehler += r.fehler.length; if (!ganz) ganz = r.stueck; else passt = anhaengen(ganz, r.stueck) && passt;
  } return { stueck: ganz, fehler, passt };
}
