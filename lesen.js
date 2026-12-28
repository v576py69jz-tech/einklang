/* Fotos und PDF, zwei Wege:
   1. copista, ein offenes Lesemodell, rechnet im Browser. Es kommt einmal von Hugging Face und bleibt dann auf dem Gerät.
   2. In Claude sind fremde Adressen gesperrt, dort liest Claude selbst. */
import { dokument, male, textzeilen } from './papier.js';
import { titelAus, textAn, silbenAus, stricheAn } from './titel.js';
import { deute, legeAn, akkord, gabelAmBild, zaehleF } from './ueber.js';
import { ausKurz, ausXML, anhaengen, gleicheSchluessel, teileDoppelte, teilbar, teileAuf, benenne } from './noten.js';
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
function ruf(aufgabe, daten, stand, signal) {
  arbeiter ||= new Worker(new URL('./lesemodell/worker.js', import.meta.url), { type: 'module' }); const w = arbeiter, id = ++nr;
  return new Promise((ok, nein) => { const weg = () => { w.removeEventListener('message', hoer); w.removeEventListener('error', aus); signal.removeEventListener('abort', stopp); }, tot = f => { weg(); w.terminate(); if (arbeiter === w) arbeiter = null; nein(f); }, stopp = () => tot(new Error('Abgebrochen.')), aus = v => { v.preventDefault?.(); tot(new Error('Das Lesen ist abgestürzt, wahrscheinlich reicht der Speicher nicht. Schließ andere Tabs und nimm die schnelle Fassung.')); }, hoer = ({ data: d }) => { if (d.id !== id) return; if (d.type === 'progress') stand?.(d.progress); else { weg(); d.type === 'result' ? ok(d.result) : nein(new Error(/fetch|load failed|network|metadata|download/i.test(d.message) ? 'Das Lesemodell ließ sich nicht laden. Prüf deine Verbindung und versuch es noch einmal.' : 'Diese Seite konnte nicht gelesen werden. Fotografiere sie gerade von oben, mit viel Licht.')); } };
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
async function liesCopista(seiten, { signal, stand, groesse }) {
  let xml = '', titel = '', von = '', tempo = 0; const felder = new Map(), takte = [], blatt = [], dateien = [], texte = [], funde = [], laut = [];
  for (let i = 0; i < seiten.length; i++) {
    const q = seiten[i]; stand(i, 0, 'Seite wird vorbereitet'); const bild = await pixel(q); let ecken = null;
    /* Nur Fotos haben einen Rand und liegen schräg. Zum Lesen wird eine gerade Kopie gerechnet, die Orte werden danach auf das Original zurückgerechnet. */
    if (q.art === 'bild') try { ecken = await ruf('detect', { image: bild }, p => stand(i, .03, /download/.test(p.stage) ? 'Lesemodell wird geladen' : 'Seite wird gesucht'), signal); } catch (e) { if (signal.aborted) throw e; }
    const seite = ecken ? await ruf('flatten', { image: bild, quad: ecken, strength: .6, lighting: 1 }, null, signal) : bild, f = 1000 / seite.width, hf = 1000 * seite.height / seite.width; let d = dateien.indexOf(q.datei); if (d < 0) d = dateien.push(q.datei) - 1; blatt.push({ h: q.h, hf, art: q.art, datei: d, nr: q.nr, ecken: ecken?.map(([x, y]) => [x * 1000 / bild.width, y * 1000 / bild.width]) || null });
    const r = await ruf('recognize', { size: groesse, image: seite, page: i, count: seiten.length }, p => stand(i, .05 + p.ratio * .8, /download/.test(p.stage) ? 'Lesemodell wird geladen' : /init/.test(p.stage) ? 'Lesemodell startet' : 'Noten werden gelesen'), signal); xml = r.musicXml;
    const sys = r.staves.map(s => ({ x0: s.x0 * f, x1: s.x1 * f, y0: s.y0 * f, y1: s.y1 * f, sp: s.sp * f })), je = new Map(); for (const s of r.symbols) if (s.family === 'note' || s.family === 'rest') { felder.set(s.id, [i, ...[s.box[0], s.box[1], s.box[2] - s.box[0], s.box[3] - s.box[1]].map(v => Math.round(v * f * 10) / 10), s.staff]); if (s.staff >= 0) sys[s.staff].system = s.system; }
    void je; for (const t of r.takte) takte.push({ seite: i, zeile: t.system, x0: t.x0 * f, x1: t.x1 * f, y0: Math.max(0, t.y0 * f), y1: Math.min(hf, t.y1 * f) });
    /* Lautstärken und Gabeln erkennt das Lesemodell als Zeichen, mit dem Notensystem, an dem sie stehen */
    for (const n of new Set(sys.map(s => s.system))) { const mein = sys.map((s, k) => ({ ...s, k })).filter(s => s.system === n).sort((a, b) => a.y0 - b.y0), l = r.symbols.filter(q => (q.family === 'dynamic' || q.family === 'hairpin') && mein.some(s => s.k === q.staff)).map(q => { const g = q.family === 'hairpin' && gabelAmBild(seite, q.box, mein[0].sp / f); return { art: g === false ? 'dyn' : 'gabel', w: g === false ? q.p < .92 ? zaehleF(q.value, (q.box[2] - q.box[0]) * f, mein[0].sp) : q.value : g?.w, p: q.p, x0: (g ? g.x0 : q.box[0]) * f, x1: (g ? g.x1 : q.box[2]) * f, k: mein.findIndex(s => s.k === q.staff) }; }).filter(q => q.w); laut.push({ seite: i, zeile: n, n: mein.length, sp: mein[0].sp, l }); }
    if (!sys.length) continue; stand(i, .88, 'Titel und Text werden gelesen');
    /* Schrift: zuerst der Text in der PDF, sonst wird er vom Bild gelesen */
    const oben = Math.min(...sys.map(s => s.y0)), baender = sys.map((s, k) => { const u = Math.min(hf, ...sys.filter(o => o.y0 > s.y1).map(o => o.y0)); return { k, y0: s.y1 + s.sp * .6, y1: Math.min(u - .2 * s.sp, s.y1 + s.sp * 15), sp: s.sp, naechste: u, system: s.system }; });
    try {
      let zeilen = q.art === 'pdf' ? await textzeilen(q.datei, q.nr) : [], kopf = !i ? titelAus(zeilen, oben, q.datei?.name) : null, silben = silbenAus(zeilen, baender); const wo = []; if (kopf && !kopf.titel) wo.push([0, 0, seite.width, Math.max(40, Math.round((oben - 4) / f))]); if (silben.length < 8) for (const b of baender) if (b.y1 - b.y0 > b.sp * 2) wo.push([0, Math.round(b.y0 / f), seite.width, Math.round(b.y1 / f)]);
      if (wo.length) { const gelesen = (await ruf('schrift', { image: seite, wo: { bereiche: wo } }, null, signal)).map(z => ({ ...z, x0: z.x0 * f, x1: z.x1 * f, y0: z.y0 * f, y1: z.y1 * f, zeichen: z.zeichen.map(c => ({ c: c.c, x: c.x * f })) })); if (kopf && !kopf.titel) { const vorher = kopf.tempo; kopf = titelAus(gelesen, oben, q.datei?.name); kopf.tempo ||= vorher; } if (silben.length < 8) silben = silbenAus(gelesen, baender); }
      if (silben.length > 7 && silben.filter(s => s.weiter).length < silben.length * .1) stricheAn(silben, seite, f);
      if (kopf) ({ titel, von, tempo } = kopf); texte.push(...silben.map(s => ({ ...s, seite: i, system: sys[s.staff].system, sysZahl: sys.filter(o => o.system === sys[s.staff].system).length })));
      /* Alles, was über den Systemen steht */
      stand(i, .94, 'Akkorde und Marken werden gelesen'); const nrs = [...new Set(sys.map(s => s.system))].sort((a, b) => a - b), bandVon = nrs.map((n, j) => { const o = sys.filter(s => s.system === n).reduce((a, b) => a.y0 < b.y0 ? a : b), v = j ? Math.max(...sys.filter(s => s.system === nrs[j - 1]).map(s => s.y1)) + o.sp * 2 : Math.max(0, o.y0 - o.sp * 17); return { ...o, n, v }; });
      const px = b => [Math.max(0, Math.round(b[0] / f)), Math.max(0, Math.round(b[1] / f)), Math.min(seite.width, Math.round(b[2] / f)), Math.min(seite.height, Math.round(b[3] / f))], lies1 = async (b, direkt) => (await ruf('schrift', { image: seite, wo: { bereiche: b.map(px), direkt, genau: !direkt } }, null, signal)).map(z => ({ ...z, x0: z.x0 * f, x1: z.x1 * f, y0: z.y0 * f, y1: z.y1 * f, zeichen: z.zeichen.map(c => ({ c: c.c, x: c.x * f })) }));
      for (const b of bandVon) { if (b.y0 - b.v < b.sp * 2) continue; let l = await lies1([[0, b.v, 1000, b.y0 + b.sp * .5]]); l = await feiner(l, b, lies1); funde.push({ seite: i, zeile: b.n, teile: deute(l, b) }); }
    } catch (e) { if (signal.aborted) throw e; console.warn('Schrift', e); }
  }
  let r; try { r = ausXML(xml, '', felder); } catch { throw new Error('Hier habe ich keine Noten gefunden. Fotografiere gerade von oben, mit viel Licht.'); }
  const s = r.stueck; if (!s.takte.some(t => t.sys.some(y => y.st.some(v => v.some(e => e.n?.length))))) throw new Error('Hier habe ich keine Noten gefunden. Fotografiere gerade von oben, mit viel Licht.');
  const datei = (seiten[0].name || '').replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim(); s.titel = titel || (datei && !/^(img|image|foto|photo|scan|dsc|bild)?[\s\d._-]*$/i.test(datei) ? datei : 'Blatt vom ' + new Date().toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })); s.von = von; if (tempo) { const [z, w] = s.takte[0].zeit; s.bpm = Math.min(330, Math.round(tempo * (w === 8 && z % 3 === 0 ? 1.5 : 1))); } s.takte.forEach((t, i) => { if (takte[i]) t.feld = takte[i]; }); s.blatt = blatt; s.dateien = dateien; const text = textAn(s, texte); s.gerichtet = 0; gleicheSchluessel(s); teileDoppelte(s); legeAn(s, funde, laut); const zwei = teilbar(s).map((x, i) => x && s.teile[i].sys === 1); if (zwei.some(Boolean)) teileAuf(s, zwei); else benenne(s); return { stueck: s, fehler: 0, passt: true, ohneText: !text, text, titel: !!titel };
}
export async function lies(seiten, { signal, stand, groesse = '2m' }) {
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
