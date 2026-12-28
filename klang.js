/* Klang: spielt echte Instrumentaufnahmen in der richtigen Tonhöhe, live oder als fertige Datei. */
import { PPQ } from './noten.js';
export const KLAENGE = [['Stimmen', { chora: ['Chor auf Ah', 52], choru: ['Chor auf Uh', 53] }], ['Tasten', { klavier: ['Klavier', 0], epiano: ['E-Piano', 4], cembalo: ['Cembalo', 6], orgel: ['Orgel', 19], celesta: ['Celesta', 8] }], ['Streicher', { streicher: ['Streicher', 48], geige: ['Geige', 40], bratsche: ['Bratsche', 41], cello: ['Cello', 42], kontrabass: ['Kontrabass', 43] }], ['Zupfen', { gitarre: ['Gitarre', 24], egitarre: ['E-Gitarre', 27], banjo: ['Banjo', 105], harfe: ['Harfe', 46], bass: ['Akustikbass', 32] }], ['Holz', { querfloete: ['Querflöte', 73], blockfloete: ['Blockflöte', 74], oboe: ['Oboe', 68], klarinette: ['Klarinette', 71], fagott: ['Fagott', 70], altsax: ['Altsaxofon', 65], tenorsax: ['Tenorsaxofon', 66], mundharmonika: ['Mundharmonika', 22], dudelsack: ['Dudelsack', 109] }], ['Blech', { trompete: ['Trompete', 56], posaune: ['Posaune', 57], horn: ['Horn', 60], tuba: ['Tuba', 58] }], ['Schlagen', { glockenspiel: ['Glockenspiel', 9], vibraphon: ['Vibrafon', 11], marimba: ['Marimba', 12], xylophon: ['Xylofon', 13] }]];
const ALLE = Object.assign({}, ...KLAENGE.map(g => g[1]));
export const klangName = k => ALLE[k]?.[0] || 'Klavier', gm = k => ALLE[k]?.[1] ?? 0;
let ctx, plan, alt = false; const lager = {}, GLEICH = { klavier: 1.35, chora: 1.7, choru: 1.3, epiano: .55, cembalo: .85, orgel: 3.6, celesta: .8, streicher: 2.1, geige: .6, bratsche: .55, cello: .5, kontrabass: .6, gitarre: .85, egitarre: 2.4, banjo: 1.2, harfe: .6, querfloete: .65, blockfloete: .45, oboe: .8, klarinette: .65, fagott: .65, altsax: .6, tenorsax: .85, mundharmonika: .7, trompete: .9, horn: 1.4, tuba: .7, glockenspiel: 2, vibraphon: .55, marimba: 1.3, xylophon: 2 };
/* Auf dem iPhone friert der Ton ein, sobald die App in den Hintergrund geht. Danach meldet er sich oft als laufend, seine Uhr steht aber still.
   Wer nach einer Pause im Hintergrund wieder auf Abspielen tippt, bekommt deshalb immer eine frische Tonausgabe. */
const frisch = () => { const c = ctx; ctx = null; alt = false; try { c?.close()?.catch?.(() => { }); } catch { } }, warte = ms => new Promise(r => setTimeout(r, ms));
if (typeof document !== 'undefined') { document.addEventListener('visibilitychange', () => { if (document.hidden) alt = true; }); addEventListener('pagehide', () => alt = true); }
/* Bewegt sich die Uhr der Tonausgabe wirklich? */
async function laeuftUhr(ms) { const t = ctx.currentTime; for (let i = 0; i < ms; i += 20) { await warte(20); if (ctx.currentTime !== t) return true; } return false; }
export function wecken(getippt) { if (getippt && ctx && (alt || ctx.state !== 'running')) frisch(); if (!ctx) { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { } ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' }); } if (ctx.state !== 'running') ctx.resume()?.catch?.(() => { }); return ctx; }
async function hole(name) {
  return lager[name] ||= (async () => {
    plan ||= fetch('klang/klaenge.json').then(r => { if (!r.ok) throw 0; return r.json(); }); const zonen = (await plan)[name], r = await fetch(`klang/${name}.wav`); if (!r.ok) throw 0; const pcm = new Int16Array((await r.arrayBuffer()).slice(44));
    return zonen.map(z => { const b = new AudioBuffer({ length: z.n, sampleRate: z.r, numberOfChannels: 1 }), x = b.getChannelData(0); for (let i = 0; i < z.n; i++) x[i] = pcm[z.a + i] / 32768; return { ...z, b }; });
  })().catch(e => { delete lager[name]; plan = null; throw e; });
}
export const lade = namen => Promise.all([...new Set(namen)].map(async n => [n, await hole(n)])).then(Object.fromEntries);
/* Ein Ton mit Anschlag, Halten und Ausklang aus den Angaben des Instruments */
const db = v => 10 ** (v / 20), hell = v => v < -3 ? 6500 * 2 ** ((v + 3) / 6) : 14000;
/* v: Lautstärke der Note in Dezibel, aus p, f und den Gabeln. kurve: wie sie sich während der Note ändert, [Sekunden, Dezibel]. Leises klingt auch weicher. */
function ton(c, ziel, zonen, m, t, d, laut, kammer, v0 = 0, kurve = null) {
  const z = zonen.find(z => m >= z.lo && m <= z.hi) || zonen.at(-1), q = c.createBufferSource(), g = c.createGain(), v = z.g * laut * .3 * db(v0); q.buffer = z.b; q.playbackRate.value = 2 ** ((m - z.w) * z.skala / 1200) * kammer / 440;
  if (z.l) { q.loop = true; q.loopStart = z.l[0] / z.r; q.loopEnd = z.l[1] / z.r; }
  const an = Math.min(z.an, d * .5), p = g.gain, ende = t + d, aus = Math.min(Math.max(z.aus, .06), 1.2); p.setValueAtTime(0, t); p.linearRampToValueAtTime(v, t + Math.max(.004, an)); const ab = t + an + z.h; if (z.s < .99 && ab < ende) p.setTargetAtTime(v * z.s, ab, Math.max(.02, z.ab / 5)); p.setTargetAtTime(0, ende, aus / 4.5);
  let k = q; const eigen = z.f < 12500 ? 8.176 * 2 ** (z.f / 1200) : 14000, grenze = v => Math.min(c.sampleRate / 2.1, eigen, hell(v)); if (eigen < 14000 || v0 < -3 || kurve?.some(p => p[1] < -3)) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = grenze(v0); f.Q.value = .3; if (kurve) { f.frequency.setValueAtTime(grenze(v0), t); for (const [s, v] of kurve) f.frequency.linearRampToValueAtTime(grenze(v), t + s); } q.connect(f); k = f; }
  if (kurve) { const h = c.createGain(); h.gain.setValueAtTime(1, t); for (const [s, v] of kurve) h.gain.linearRampToValueAtTime(db(v - v0), t + s); k.connect(h); k = h; } k.connect(g).connect(ziel); q.start(t); q.stop(ende + aus * 1.4); return { q, g };
}
function klick(c, ziel, t, eins) { const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = eins ? 1568 : 1047; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(eins ? .42 : .24, t + .002); g.gain.exponentialRampToValueAtTime(.0008, t + .06); o.connect(g).connect(ziel); o.start(t); o.stop(t + .07); return { q: o, g }; }
const hallbild = new Map(); function saal(c) { const f = c.createConvolver(); if (!hallbild.has(c.sampleRate)) hallbild.set(c.sampleRate, saalbild(c)); f.buffer = hallbild.get(c.sampleRate); return f; }
function saalbild(c) { const n = Math.floor(c.sampleRate * 1.7), b = c.createBuffer(2, n, c.sampleRate); let s = 7; for (let k = 0; k < 2; k++) { const x = b.getChannelData(k); let tief = 0; for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; const u = i / n; tief += ((s / 1073741823 - 1) - tief) * (.75 - .55 * u); x[i] = tief * (1 - u) ** 3.2; } } return b; }
function begrenzer(c) { const d = c.createDynamicsCompressor(); d.threshold.value = -10; d.ratio.value = 5; d.attack.value = .004; d.release.value = .18; return d; }
function pult(c, teile, o, roh) {
  const summe = c.createGain(), druck = roh ? c.createGain() : begrenzer(c), hall = saal(c), nass = c.createGain(); nass.gain.value = o.raum * .9; summe.connect(druck).connect(c.destination); summe.connect(hall).connect(nass).connect(druck);
  const wege = teile.map((t, i) => { const g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : null; g.gain.value = o.laut(i); if (p) { p.pan.value = teile.length > 1 ? (i / (teile.length - 1) - .5) * .7 : 0; g.connect(p).connect(summe); } else g.connect(summe); return g; }), takt = c.createGain(); takt.connect(druck);
  return { summe, wege, nass, takt };
}
const swingen = (t, an) => { if (!an) return t; const v = Math.floor(t / PPQ) * PPQ, x = (t - v) / PPQ; return v + PPQ * (x <= .5 ? x * 4 / 3 : 2 / 3 + (x - .5) * 2 / 3); };
const kurve = (n, rate) => n.vv ? n.vv.map(([t, v]) => [t / rate, v]) : null;
const kurz = (n, o) => { const a = swingen(n.t, o.swing), b = swingen(n.t + n.d, o.swing); return [a, (b - a) * (n.st ? n.te ? .75 : .5 : n.te ? 1 : .97)]; };

/* Der Spieler rechnet in Ticks. Tempo, Schleife und Lautstärken lassen sich im Lauf ändern. */
export class Spieler extends EventTarget {
  an = false; wartet = false; ort = 0; o = { bpm: 96, kammer: 440, swing: false, metro: false, vor: false, raum: .15, laut: () => 1 }; schleife = null;
  setze(m, teile, schlaege) { this.m = m; this.teile = teile; this.schlaege = schlaege; this.ort = Math.min(this.ort, m.ende); }
  get rate() { return this.o.bpm / 60 * PPQ; }
  get jetzt() { if (!this.an || this.wartet) return this.ort; let t = this.anker + (ctx.currentTime - (ctx.outputLatency || 0) - this.seit) * this.rate; const s = this.schleife; if (s && t >= s[1] && this.anker < s[1]) t = s[0] + (t - s[0]) % (s[1] - s[0]); return Math.max(this.anfang ?? 0, Math.min(t, this.m.ende)); }
  sag() { this.dispatchEvent(new Event('stand')); }
  /* von selbst: beim nächsten Lied einer Sammlung tippt niemand, dann bleibt die Tonausgabe, wie sie ist */
  async spiel(vonSelbst = false) {
    if (this.an) return; wecken(!vonSelbst); this.an = this.wartet = true; const lauf = this.lauf = {}; this.sag(); let k; try { k = await lade(this.teile.map(t => t.klang)); } catch { if (this.lauf === lauf) { this.an = this.wartet = false; this.sag(); } throw new Error('Die Instrumente konnten nicht geladen werden. Prüf deine Verbindung und drück noch einmal auf Abspielen.'); }
    if (this.lauf !== lauf) return; this.k = k; if (ctx.state !== 'running') await Promise.race([ctx.resume().catch(() => { }), warte(800)]); if (this.lauf !== lauf) return;
    if (!await laeuftUhr(500)) { if (this.lauf !== lauf) return; frisch(); wecken(); await Promise.race([ctx.resume().catch(() => { }), warte(600)]); const geht = await laeuftUhr(500); if (this.lauf !== lauf) return; if (!geht) { alt = true; this.lauf = null; this.an = this.wartet = false; this.sag(); throw new Error('Der Ton ist noch nicht bereit. Tippe noch einmal auf Abspielen.'); } } if (this.lauf !== lauf) return; this.wartet = false; if (this.ort >= this.m.ende - 5) this.ort = 0; const s = this.schleife; if (s && (this.ort < s[0] || this.ort >= s[1])) this.ort = s[0];
    this.pult = pult(ctx, this.teile, this.o); this.toene = new Set(); let start = ctx.currentTime + .12;
    if (this.o.vor) { const f = this.m.folge.findLast(f => f.t <= this.ort + 1) || this.m.folge[0], [z, w] = f.zeit, n = z, d = 4 / w * 60 / this.o.bpm; for (let i = 0; i < n; i++) this.merk(klick(ctx, this.pult.takt, start + i * d, !i)); start += n * d; }
    this.anfang = this.ort; this.leg(this.ort, start); this.ct = ctx.currentTime; this.puls = this.zuletzt = performance.now(); this.da = this.ort; this.uhr = setInterval(() => this.plane(), 40); this.plane(); this.sag();
  }
  merk(t) { const s = this.toene; s.add(t); t.q.onended = () => s.delete(t); }
  leg(tick, zeit) { this.anker = tick; this.seit = zeit; this.i = this.m.noten.findIndex(n => n.t >= tick - 1); if (this.i < 0) this.i = this.m.noten.length; this.j = this.schlaege.findIndex(s => s.t >= tick - 1); if (this.j < 0) this.j = this.schlaege.length; }
  /* Steht die Uhr der Tonausgabe, oder hat das Gerät die App schlafen gelegt? */
  wache() {
    if (this.wartet) return true;
    const p = performance.now(), geschlafen = p - this.zuletzt > 2500, ct = ctx.currentTime; this.zuletzt = p; if (geschlafen) { this.puls = p; if (ct - this.ct > 2.5) { this.ct = ct; this.geh(this.da); return false; } wecken(); }
    if (ct !== this.ct) { this.ct = ct; this.puls = p; this.da = this.jetzt; return true; } if (p - this.puls < 1200) return true; alt = true; this.halt(); return false;
  }
  plane() {
    if (!this.wache()) return;
    const bis = ctx.currentTime + (document.hidden ? 1.6 : .22), zeit = t => this.seit + (t - this.anker) / this.rate, s = this.schleife, ende = s ? s[1] : this.m.ende, N = this.m.noten;
    for (; this.i < N.length; this.i++) { const n = N[this.i]; if (n.t >= ende - 1) break; const [a, d] = kurz(n, this.o), t = zeit(a); if (t > bis) break; if (this.o.laut(n.teil) > 0) this.merk(ton(ctx, this.pult.wege[n.teil], this.k[this.teile[n.teil].klang], n.m + (this.o.um || 0), Math.max(t, ctx.currentTime), d / this.rate, GLEICH[this.teile[n.teil].klang] || .8, this.o.kammer, n.v, kurve(n, this.rate))); }
    for (; this.j < this.schlaege.length; this.j++) { const n = this.schlaege[this.j]; if (n.t >= ende - 1) break; const t = zeit(n.t); if (t > bis) break; if (this.o.metro) this.merk(klick(ctx, this.pult.takt, Math.max(t, ctx.currentTime), n.eins)); }
    if (s && zeit(ende) <= bis) { this.anfang = s[0]; const z = zeit(ende); this.leg(s[0], z); } else if (!s && ctx.currentTime > zeit(ende) + .5) { this.halt(); this.ort = 0; this.sag(); this.dispatchEvent(new Event('ende')); }
  }
  halt() { if (!this.an) return; const o = this.wartet ? this.ort : this.jetzt; this.lauf = null; this.an = this.wartet = false; clearInterval(this.uhr); this.ort = o; this.stille(); this.sag(); }
  stille() { if (!ctx || !this.toene) return; const t = ctx.currentTime; for (const x of this.toene) try { x.g.gain.cancelScheduledValues(t); x.g.gain.setTargetAtTime(0, t, .015); x.q.stop(t + .1); } catch { } this.toene.clear(); }
  geh(tick) { tick = Math.max(0, Math.min(tick, this.m.ende)); if (this.an && !this.wartet) { this.stille(); this.anfang = tick; this.leg(tick, ctx.currentTime + .05); this.plane(); } this.ort = tick; this.sag(); }
  /* Änderungen im Lauf: Schon geplante Töne klingen aus, danach gilt das Neue */
  neu(a) { const j = this.jetzt, bpm = this.o.bpm; Object.assign(this.o, a); if (this.an && !this.wartet && this.pult) { if (a.bpm && a.bpm !== bpm) { this.seit = ctx.currentTime; this.anker = j; } this.pult.nass.gain.value = this.o.raum * .9; this.teile.forEach((_, i) => this.pult.wege[i].gain.setTargetAtTime(this.o.laut(i), ctx.currentTime, .03)); } }
}
/* Das ganze Stück ausrechnen, so wie es eingestellt ist. In Abschnitten, mehrere gleichzeitig, das geht viel schneller als am Stück. */
export async function rechne(m, teile, o, stand) {
  const k = await lade(teile.map(t => t.klang)), rate = o.bpm / 60 * PPQ, R = 44100, n = Math.ceil((m.ende / rate + 2) * R), S = 8, summe = [new Float32Array(n), new Float32Array(n)], stuecke = []; for (const q of m.noten) if (o.laut(q.teil) > 0) { const [a, d] = kurz(q, o), t = .1 + a / rate; (stuecke[Math.floor(t / S)] ||= []).push([q, t, d / rate]); }
  const l = stuecke.map((q, i) => q && [i, q]).filter(Boolean), ganz = l.length; let fertig = 0; const einer = async () => { for (let x; (x = l.shift());) {
    const [i, noten] = x, von = i * S, bis = Math.max(...noten.map(([, t, d]) => t + d)) + 3.6, c = new OfflineAudioContext(2, Math.ceil((bis - von) * R), R), p = pult(c, teile, o, true); for (const [q, t, d] of noten) ton(c, p.wege[q.teil], k[teile[q.teil].klang], q.m + (o.um || 0), t - von, d, GLEICH[teile[q.teil].klang] || .8, o.kammer, q.v, kurve(q, rate));
    const b = await c.startRendering(), ab = von * R; for (let h = 0; h < 2; h++) { const y = b.getChannelData(h), z = summe[h], e = Math.min(y.length, n - ab); for (let j = 0; j < e; j++) z[ab + j] += y[j]; } stand?.(++fertig / ganz);
  } }; await Promise.all([einer(), einer(), einer()]);
  /* Am Ende einmal gemeinsam durch den Begrenzer */
  const c = new OfflineAudioContext(2, n, R), b = c.createBuffer(2, n, R), q = c.createBufferSource(); summe.forEach((x, h) => b.copyToChannel(x, h)); summe.length = 0; q.buffer = b; q.connect(begrenzer(c)).connect(c.destination); q.start(); const f = await c.startRendering(); let spitze = .01; for (let h = 0; h < 2; h++) { const x = f.getChannelData(h); for (let j = 0; j < x.length; j++) { const v = Math.abs(x[j]); if (v > spitze) spitze = v; } }
  return [0, 1].map(h => { const x = f.getChannelData(h), y = new Int16Array(x.length), g = Math.min(6, .89 / spitze) * 32767; for (let j = 0; j < x.length; j++) y[j] = Math.max(-32768, Math.min(32767, Math.round(x[j] * g))); return y; });
}
export function alsWAV([l, r]) { const n = l.length, b = new ArrayBuffer(44 + n * 4), v = new DataView(b), t = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0))); t(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); t(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, 44100, true); v.setUint32(28, 176400, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); t(36, 'data'); v.setUint32(40, n * 4, true); const x = new Int16Array(b, 44); for (let i = 0; i < n; i++) { x[i * 2] = l[i]; x[i * 2 + 1] = r[i]; } return new Blob([b], { type: 'audio/wav' }); }
export async function alsMP3([l, r], stand, mono) {
  /* Eine einzelne Stimme kommt aus der Mitte, dafür reicht ein Kanal */
  if (mono) { const m = new Int16Array(l.length); for (let i = 0; i < m.length; i++) m[i] = (l[i] + r[i]) >> 1; l = m; r = null; }
  try { return await new Promise((ok, nein) => { const w = new Worker(new URL('mp3.js', import.meta.url)); w.onmessage = ({ data }) => { if (data.fertig) { w.terminate(); ok(data.fertig); } else stand?.(data.stand); }; w.onerror = x => { w.terminate(); nein(x); }; w.postMessage({ l, r, kbit: r ? 192 : 112 }); }); } catch { r ||= l; }
  if (!window.lamejs) await new Promise((ok, nein) => { const s = document.createElement('script'); s.src = 'fremd/lame.min.js'; s.onload = ok; s.onerror = () => nein(new Error('Der MP3-Schreiber ließ sich nicht laden.')); document.head.append(s); });
  const e = new window.lamejs.Mp3Encoder(2, 44100, 192), aus = []; for (let i = 0; i < l.length; i += 1152) { const b = e.encodeBuffer(l.subarray(i, i + 1152), r.subarray(i, i + 1152)); if (b.length) aus.push(new Uint8Array(b)); if (i % (1152 * 150) === 0) { stand?.(i / l.length); await new Promise(r => setTimeout(r)); } } const s = e.flush(); if (s.length) aus.push(new Uint8Array(s)); return new Blob(aus, { type: 'audio/mpeg' });
}
