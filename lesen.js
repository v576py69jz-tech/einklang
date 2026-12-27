/* Fotos und PDF, zwei Wege:
   1. copista, ein offenes Lesemodell, rechnet im Browser. Es kommt einmal von Hugging Face und bleibt dann auf dem Gerät.
   2. In Claude sind fremde Adressen gesperrt, dort liest Claude selbst. */
import { ausKurz, ausXML, anhaengen, richte, teilbar, teileAuf, benenne } from './noten.js';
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
async function alsBild(quelle, b, h) { const f = Math.min(1, (inClaude() ? 2400 : 3500) / Math.max(b, h)), c = document.createElement('canvas'); c.width = Math.round(b * f); c.height = Math.round(h * f); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(quelle, 0, 0, c.width, c.height); return new Promise((ok, nein) => c.toBlob(x => x ? ok(x) : nein(new Error('Das Bild ist zu groß.')), 'image/jpeg', .9)); }
/* Datei → Liste von Seitenbildern */
export async function seitenAus(datei) {
  if (/pdf$/i.test(datei.type) || /\.pdf$/i.test(datei.name)) {
    const pdf = await import('./fremd/pdf/pdf.min.mjs'); pdf.GlobalWorkerOptions.workerSrc = new URL('fremd/pdf/pdf.worker.min.mjs', document.baseURI).href; let d; try { d = await pdf.getDocument({ data: await datei.arrayBuffer() }).promise; } catch { throw new Error('Diese PDF lässt sich nicht öffnen.'); }
    const aus = []; for (let i = 1; i <= Math.min(d.numPages, 20); i++) { const s = await d.getPage(i), v0 = s.getViewport({ scale: 1 }), v = s.getViewport({ scale: (inClaude() ? 2400 : 3300) / Math.max(v0.width, v0.height) }), c = document.createElement('canvas'); c.width = v.width; c.height = v.height; await s.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; aus.push(await alsBild(c, c.width, c.height)); c.width = 0; } return aus;
  }
  const u = URL.createObjectURL(datei); try { const b = new Image(); b.src = u; await b.decode(); return [Object.assign(await alsBild(b, b.naturalWidth, b.naturalHeight), { foto: true })]; } catch { throw new Error('Dieses Bild lässt sich nicht öffnen. JPG, PNG und PDF gehen immer.'); } finally { URL.revokeObjectURL(u); }
}
/* ---------- copista ---------- */
let arbeiter = null, nr = 0;
function ruf(aufgabe, daten, stand, signal) {
  arbeiter ||= new Worker(new URL('./lesemodell/worker.js', import.meta.url), { type: 'module' }); const w = arbeiter, id = ++nr;
  return new Promise((ok, nein) => { const weg = () => { w.removeEventListener('message', hoer); w.removeEventListener('error', aus); signal.removeEventListener('abort', stopp); }, tot = f => { weg(); w.terminate(); if (arbeiter === w) arbeiter = null; nein(f); }, stopp = () => tot(new Error('Abgebrochen.')), aus = v => { v.preventDefault?.(); tot(new Error('Das Lesen ist abgestürzt, wahrscheinlich reicht der Speicher nicht. Schließ andere Tabs und nimm die schnelle Fassung.')); }, hoer = ({ data: d }) => { if (d.id !== id) return; if (d.type === 'progress') stand?.(d.progress); else { weg(); d.type === 'result' ? ok(d.result) : nein(new Error(/fetch|load failed|network|metadata|download/i.test(d.message) ? 'Das Lesemodell ließ sich nicht laden. Prüf deine Verbindung und versuch es noch einmal.' : 'Diese Seite konnte nicht gelesen werden. Fotografiere sie gerade von oben, mit viel Licht.')); } };
    w.addEventListener('message', hoer); w.addEventListener('error', aus); signal.addEventListener('abort', stopp); w.postMessage({ id, task: aufgabe, ...daten }); });
}
async function pixel(blob) { const u = URL.createObjectURL(blob); try { const b = new Image(); b.src = u; await b.decode(); const c = document.createElement('canvas'); c.width = b.naturalWidth; c.height = b.naturalHeight; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); const d = g.getImageData(0, 0, c.width, c.height); c.width = 0; return { data: d.data, width: d.width, height: d.height }; } finally { URL.revokeObjectURL(u); } }
async function alsBlatt(s) { const c = document.createElement('canvas'); c.width = s.width; c.height = s.height; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(s.data), s.width, s.height), 0, 0); const f = Math.min(1, 2000 / s.width), k = document.createElement('canvas'); k.width = Math.round(s.width * f); k.height = Math.round(s.height * f); const g = k.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, k.width, k.height); c.width = 0; const blob = await new Promise(ok => k.toBlob(ok, 'image/jpeg', .88)); return { h: 1000 * s.height / s.width, blob }; }
async function liesCopista(seiten, { signal, stand, groesse }) {
  let xml = ''; const felder = new Map(), takte = [], blatt = [];
  for (let i = 0; i < seiten.length; i++) {
    stand(i, 0, 'Seite wird vorbereitet'); const bild = await pixel(seiten[i]); let ecken = null;
    /* Nur Fotos haben einen Rand, der weg muss. Findet sich keine Seite, gilt das ganze Bild. */
    if (seiten[i].foto) try { ecken = await ruf('detect', { image: bild }, p => stand(i, .03, /download/.test(p.stage) ? 'Lesemodell wird geladen' : 'Seite wird gesucht'), signal); } catch (e) { if (signal.aborted) throw e; }
    const seite = ecken ? await ruf('flatten', { image: bild, quad: ecken, strength: .6, lighting: 1 }, null, signal) : bild, f = 1000 / seite.width; blatt.push(await alsBlatt(seite));
    const r = await ruf('recognize', { size: groesse, image: seite, page: i, count: seiten.length }, p => stand(i, .05 + p.ratio * .95, /download/.test(p.stage) ? 'Lesemodell wird geladen' : /init/.test(p.stage) ? 'Lesemodell startet' : 'Noten werden gelesen'), signal); xml = r.musicXml;
    for (const s of r.symbols) if (s.family === 'note' || s.family === 'rest') felder.set(s.id, [i, ...[s.box[0], s.box[1], s.box[2] - s.box[0], s.box[3] - s.box[1]].map(v => Math.round(v * f * 10) / 10)]);
    for (const t of r.takte) takte.push({ seite: i, zeile: t.system, x0: t.x0 * f, x1: t.x1 * f, y0: Math.max(0, t.y0 * f), y1: Math.min(blatt[i].h, t.y1 * f) });
  }
  let r; try { r = ausXML(xml, '', felder); } catch { throw new Error('Hier habe ich keine Noten gefunden. Fotografiere gerade von oben, mit viel Licht.'); }
  const s = r.stueck; if (!s.takte.some(t => t.sys.some(y => y.st.some(v => v.some(e => e.n?.length))))) throw new Error('Hier habe ich keine Noten gefunden. Fotografiere gerade von oben, mit viel Licht.');
  s.titel = 'Blatt vom ' + new Date().toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }); s.von = ''; s.takte.forEach((t, i) => { if (takte[i]) t.feld = takte[i]; }); s.blatt = blatt; s.gerichtet = richte(s); const zwei = teilbar(s).map((x, i) => x && s.teile[i].sys === 1); if (zwei.some(Boolean)) teileAuf(s, zwei); else benenne(s); return { stueck: s, fehler: 0, passt: true, ohneText: true };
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
