/* Notensatz nach dem Vorbild gedruckter Chorpartituren.
   Zwei Stimmen teilen sich ein System, der Text steht einmal dazwischen, volle Namen gibt es nur am Anfang.
   Einheit im Satz: ein Linienabstand = 10. Fertige Seiten sind 1000 Einheiten breit. */
import { ZEICHEN as Z } from './zeichen.js';
import { MASS } from './schriftmass.js';
import { dauer, laenge, schief, geteilt, nummern, weiter } from './noten.js';

export const UMRISSE = Object.entries(Z).map(([k, z]) => `<path id="z-${k}" d="${z.d}"/>`).join('');
const UNTEN = { G: 30, F: 18, C3: 24, C4: 22, G8: 23 }, KREUZ = [8, 5, 9, 6, 3, 7, 4], BE = [4, 7, 3, 6, 2, 5, 1], SCHUB = { G: 0, G8: 0, F: -2, C3: -1, C4: 1 };
const KOPF = 11.8, GANZ = 16.9, VZ = { 1: 'x', '-1': 'b', 0: 'n', 2: 'xx', '-2': 'bb' }, TEXT = 22.5, ZEILE = 25;
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), r = v => Math.round(v * 100) / 100, klemm = (x, a, b) => Math.min(b, Math.max(a, x));
const WEITE = {}; for (const [k, m] of Object.entries(MASS)) { const l = WEITE[k] = new Map(); [...m.z].forEach((c, i) => l.set(c, m.b[i])); }
export const breit = (t, g, s = 'r') => { let b = 0; for (const c of String(t)) b += WEITE[s].get(c) ?? 500; return b * g / 1000; };
const ideal = d => 38 * 1.46 ** Math.log2(Math.max(60, d) / 960);
const zeig = (k, x, y, sx = 1, sy = sx) => sx === 1 && sy === 1 ? `<use href="#z-${k}" x="${r(x)}" y="${r(y)}"/>` : `<use href="#z-${k}" transform="translate(${r(x)},${r(y)}) scale(${r(sx)},${r(sy)})"/>`;
const wort = (t, x, y, g, s = 'r', wo = 'start') => t === '' ? '' : `<text class="nt ${s}" x="${r(x)}" y="${r(y)}" font-size="${g}"${wo === 'start' ? '' : ` text-anchor="${wo}"`}>${esc(t)}</text>`;
const strich = (d, w) => d ? `<path class="li" stroke-width="${w}" d="${d}"/>` : '';

/* ---------- Akkorde, Lautstärken, Marken ---------- */
const AG = 18, KLEIN = 12.5, DYNW = (w, i) => (Z['d' + w[i]]?.w || 0) * .92 - (w[i] === 'f' && w[i + 1] === 'f' ? 4.2 : 0), DYNB = w => [...w].reduce((a, _, i) => a + DYNW(w, i), 0);
/* Ein Akkord als Reihe von Stücken: Buchstabe, Vorzeichen, Rest. Alles nach dem Moll-m steht klein und hoch. */
function akkordTeile(w) {
  const m = w.match(/^([A-H])([b#]?)(maj|min|dim|aug|m)?(.*?)(?:\/([A-H])([b#]?))?$/); if (!m) return { b: breit(w, AG), l: [[w, 0, AG, 0]] }; const l = []; let x = 0; const t = (s, g, y) => { if (!s) return; l.push([s, x, g, y]); x += breit(s, g) + .4; }, vz = v => { if (!v) return; const g = v === 'b' ? .6 : .5; l.push([null, x + .6, g, v === 'b' ? -4 : -6.4, v === 'b' ? 'b' : 'x']); x += Z[v === 'b' ? 'b' : 'x'].w * g + 1.4; };
  t(m[1], AG, 0); vz(m[2]); t(m[3] || '', AG, 0); t(m[4], KLEIN, -6); if (m[5]) { t('/', AG, 0); t(m[5], AG, 0); vz(m[6]); } return { b: x, l };
}
const maleAkkord = (q, x, y) => q.l.map(([s, dx, g, dy, k]) => k ? zeig(k, x + dx, y + dy, g) : wort(s, x + dx, y + dy, g)).join('');

/* ---------- Wer singt, wer steht mit wem in einem System ---------- */
const SINGT = /sopran|alt\b|alt \d|tenor|bass\b|bass \d|bariton|mezzo|stimme|chor|männer|frauen|gesang|melodie/i, KEIN = /sax|kontrabass|flöte|klavier|orgel|posaune/i;
const singt = p => p.sys === 1 && SINGT.test(p.name) && !KEIN.test(p.name);
const KURZ = [[/^mezzo/i, 'Mz.'], [/^sopran/i, 'S.'], [/^alt\b/i, 'A.'], [/^tenor/i, 'T.'], [/^bass\b/i, 'B.'], [/^bariton/i, 'Bar.'], [/^männer/i, 'M.'], [/^frauen/i, 'F.'], [/^klavier/i, 'Klav.'], [/^orgel/i, 'Org.'], [/^gitarre/i, 'Git.'], [/^violine/i, 'Vl.'], [/^viola/i, 'Vla.'], [/^cello/i, 'Vc.'], [/^flöte/i, 'Fl.']];
const kurz = n => { const z = n.match(/\s(\d+)$/)?.[1], k = KURZ.find(([x]) => x.test(n))?.[1]; return k ? [k, z || ''] : [n.replace(/\s*\d+$/, '').slice(0, 4).replace(/\s+$/, '') + (n.length > 5 ? '.' : ''), z || '']; };
const meistSchl = (s, i) => { const z = {}; for (const t of s.takte) { const y = t.sys[i]; if (y?.st.some(v => v.some(e => e.n?.length))) z[y.schl] = (z[y.schl] || 0) + 1; } return Object.entries(z).sort((a, b) => b[1] - a[1])[0]?.[0] || s.takte[0].sys[i].schl; };
/* Kann dieses Stück mit zwei Stimmen je System gesetzt werden? */
export const engGeht = s => paare(s).some(p => p.length > 1);
function paare(s) {
  const aus = []; let a = 0; const v = s.teile.map((p, i) => { const q = { p, i, si: a, singt: singt(p), schl: p.sys === 1 ? meistSchl(s, a) : '' }; a += p.sys; return q; });
  for (let i = 0; i < v.length; i++) { const q = v[i], n = v[i + 1]; let anfang = i; while (anfang && v[anfang - 1].singt) anfang--; let ende = i; while (v[ende + 1]?.singt) ende++;
    const allein = s.takte.every(t => (t.sys[q.si]?.st.length || 0) < 2) && (!n || s.takte.every(t => (t.sys[n.si]?.st.length || 0) < 2));
    if (q.singt && n?.singt && allein && (q.schl === n.schl || (q.schl === 'G8' && n.schl === 'F' && i > anfang && i + 1 === ende))) { aus.push([q, n]); i++; } else aus.push([q]); } return aus;
}
function systemplan(s, eng) {
  const D = []; for (const p of eng ? paare(s) : paare(s).flatMap(p => p.map(q => [q]))) {
    const namen = p.map(q => q.singt ? q.p.name.toUpperCase() : q.p.name), k = p.map(q => kurz(q.p.name)); let ku = k.map(([a, z]) => a + (z ? ' ' + z : '')); if (p.length > 1) ku = k[0][0] === k[1][0] ? [k[0][0]] : k.map(q => q[0]);
    const F = p.length > 1 && p.some(q => q.schl === 'F'); for (let j = 0; j < p[0].p.sys; j++) D.push({ quellen: p.map(q => q.si + j), fest: F ? 'F' : p.length > 1 ? p[0].schl : null, meist: meistSchl(s, p[0].si + j), namen: j ? [] : namen, kurz: j ? [] : ku, singt: p[0].singt, teil: p[0].i, k: j, sys: p[0].p.sys, paar: p.length > 1 });
  } return D;
}

/* ---------- Einen Takt aufbereiten ---------- */
function bereite(s, D, mi, zwei, offen, nr) {
  const t = s.takte[mi], t2 = zwei ? s.takte[mi + 1] : null, L1 = laenge(t), L = L1 + (t2 ? laenge(t2) : 0), sp = new Map(), stelle = k => { if (!sp.has(k)) sp.set(k, { t: k, li: 0, re: KOPF, w: [] }); return sp.get(k); };
  const [bz, bw] = t.zeit, y = D.map((d, di) => {
    const ruht = d.quellen.every(si => [t, t2].every(q => !q || q.sys[si].st.every(v => v.every(e => !e.n?.length)))), schl = d.fest || (ruht ? d.meist : t.sys[d.quellen[0]].schl), ref = UNTEN[schl], ton = {}; for (let i = 0; i < Math.abs(t.tonart); i++) ton[t.tonart > 0 ? [3, 0, 4, 1, 5, 2, 6][i] : [6, 2, 5, 1, 4, 0, 3][i]] = Math.sign(t.tonart);
    let sti = 0; const stimmen = []; for (const si of d.quellen) for (let vi = 0; vi < Math.max(t.sys[si].st.length, t2?.sys[si].st.length || 0); vi++) { const l = []; [t, t2].forEach((q, h) => { let zeit = h * L1; (q?.sys[si].st[vi] || []).forEach((e, ei) => { if (t2 && e.leer && e.ganz) e = { ...e, typ: klemm(Math.round(Math.log2(3840 / dauer(e))), 0, 6), leer: 0, n: [] }; const o = { e, id: [mi + h, si, vi, ei].join('.'), si, vi, sti, zeit, d: dauer(e), noten: [], leer: !!e.leer }; zeit += o.d; l.push(o); }); }); stimmen.push(l); sti++; }
    const spielt = stimmen.map(v => v.some(o => o.e.n?.length)), viele = spielt.filter(Boolean).length, mehr = stimmen.length > 1 && viele > 0 && (d.paar || viele > 1), evs = [];
    if (!viele) { const o = stimmen[0].find(o => !o.leer || o.e.ganz) || stimmen[0][0]; if (o) evs.push({ ...o, ganzpause: true, zeit: 0, d: L }); stelle(0); }
    else stimmen.forEach((v, k) => { if (!spielt[k]) { if (v.length && d.paar) evs.push({ ...v[0], ganzpause: true, zeit: 0, d: L }); return; } v.forEach(o => { if (!o.leer) { evs.push(o); return; } if (o.e.ganz && o.d >= L - 3) return;
      /* Lücken, in denen sonst niemand im System singt, bekommen ihre Pausen */
      if (stimmen.some((w, j) => j !== k && w.some(q => !q.leer && q.zeit < o.zeit + o.d - 2 && q.zeit + q.d > o.zeit + 2))) return; let z = o.zeit, rest = o.d; for (const [ty, w] of [[1, 1920], [2, 960], [3, 480], [4, 240]]) while (rest >= w - 3) { evs.push({ ...o, e: { typ: ty, n: [] }, leer: false, zeit: z, d: w }); z += w; rest -= w; } }); });
    evs.sort((a, b) => a.zeit - b.zeit || a.sti - b.sti); const gemerkt = {};
    for (const o of evs) { if (o.ganzpause || !o.e.n?.length) continue;
      o.noten = o.e.n.map((n, k) => { const key = n[2] + ':' + n[0], bk = o.si + ':' + o.vi + ':' + key, war = offen.has(bk); offen.delete(bk); if (n[3]) offen.set(bk, 1); const gilt = gemerkt[key] ?? ton[n[0]] ?? 0; let vz = null; if (gilt !== n[1] && !war) { vz = VZ[n[1]]; gemerkt[key] = n[1]; } return { p: n[2] * 7 + n[0] - ref, vz, k, geb: n[3] }; }).sort((a, b) => a.p - b.p);
    }
    /* Halsrichtung und Gruppen unter einem Balken. Beim Singen hat jede Silbe ihr eigenes Fähnchen. */
    const balken = [], mitText = d.singt && s.hatText, silben = new Set(); if (mitText) [t, t2].forEach((q, h) => q?.sys.forEach(y => y.st.forEach(v => { let zeit = h * L1; for (const e of v) { if (e.n?.length && e.t?.some(Boolean)) silben.add(Math.round(zeit)); zeit += dauer(e); } })));
    stimmen.forEach((v, k) => { if (!spielt[k]) return; const schlag = bw === 8 && bz % 3 === 0 ? 1440 : bw === 2 ? 1920 : 960, eigen = v.some(z => (z.e.t || []).some(Boolean)), silbe = o => eigen ? (o.e.t || []).some(Boolean) : silben.has(Math.round(o.zeit));
      let g = []; const zu = () => { if (g.length > 1) balken.push(g); g = []; }, halb = bw === 4 && bz % 2 === 0 ? 1920 : schlag; for (const o of v) { if (o.leer || !o.noten.length || o.e.typ < 3) { zu(); continue; } if (g.length) { const a = g[0], gleich = Math.floor(a.zeit / schlag) === Math.floor(o.zeit / schlag), weit = !mitText && Math.floor(a.zeit / halb) === Math.floor(o.zeit / halb) && [...g, o].every(q => q.e.typ === 3 && !q.e.p && !q.e.tu) && v.filter(q => Math.floor(q.zeit / halb) === Math.floor(o.zeit / halb)).every(q => q.e.typ === 3 && !q.e.p && q.noten.length); if (mitText ? silbe(o) || !gleich : !gleich && !weit) zu(); } g.push(o); } zu(); });
    const richtung = es => { if (mehr) return es[0].sti === 0; const p = es.flatMap(e => e.noten.map(n => n.p)), h = Math.max(...p) - 4, u = 4 - Math.min(...p); return h < u || (h === u && p.reduce((a, b) => a + b, 0) / p.length < 4); };
    for (const o of evs) if (o.noten.length) o.auf = richtung([o]); for (const g of balken) { const a = richtung(g); g.forEach(o => { o.auf = a; o.balken = g; }); }
    /* Köpfe, Punkte und Vorzeichen je Zeitpunkt */
    const je = new Map(); for (const o of evs) { if (o.ganzpause) { stelle(o.zeit); continue; } if (!je.has(o.zeit)) je.set(o.zeit, []); je.get(o.zeit).push(o); }
    for (const [zeit, l] of je) {
      const c = stelle(zeit), mit = l.filter(o => o.noten.length); for (const o of mit) { o.rueck = 0; const kb = o.e.typ ? KOPF : GANZ; o.kb = kb; const w = o.auf || !o.e.typ ? o.noten : [...o.noten].reverse(); w.forEach((n, i) => { n.quer = i > 0 && Math.abs(n.p - w[i - 1].p) === 1 && !w[i - 1].quer; n.dx = n.quer ? (o.auf || !o.e.typ ? kb - 1 : 1 - kb) : 0; }); }
      const ob = mit.find(o => o.sti === 0), un = mit.find(o => o.sti > 0); if (mehr && ob && un) { const h = ob.noten[0].p, t = un.noten.at(-1).p, gleich = h === t && ob.noten.length === 1 && un.noten.length === 1 && (ob.e.typ > 1) === (un.e.typ > 1) && (ob.e.typ > 1 || ob.e.typ === un.e.typ) && !ob.e.p === !un.e.p; un.geteilt = gleich; if (h - t < 2 && !gleich) { un.rueck = h - t === 1 ? ob.kb - 1.2 : ob.kb + (ob.e.typ > 2 && !ob.balken ? 6 : 1.2); un.kreuz = ob.kreuz = h - t < 1; } }
      const alle = mit.flatMap(o => o.noten.map(n => ({ n, o, x: o.rueck + n.dx }))), links = Math.min(0, ...alle.map(q => q.x)); let rechts = Math.max(KOPF, ...alle.map(q => q.x + q.o.kb));
      const vz = []; for (const q of [...alle].sort((a, b) => b.n.p - a.n.p)) if (q.n.vz) { if (vz.some(v => v.n.p === q.n.p)) { q.n.vz = null; continue; } vz.push(q); }
      const spalte = []; let ab = links - 2.4; const wahl = []; vz.forEach(q => { let k = 0; while (spalte[k] !== undefined && spalte[k] - q.n.p < 6) k++; spalte[k] = q.n.p; wahl[k] = Math.max(wahl[k] || 0, Z[q.n.vz].w); q.k = k; }); vz.forEach(q => { let x = ab; for (let k = 0; k <= q.k; k++) x -= wahl[k] + (k ? 1.2 : 0); q.n.vx = x + (wahl[q.k] - Z[q.n.vz].w) - q.o.rueck; c.li = Math.max(c.li, -x); });
      if (links < 0) c.li = Math.max(c.li, -links);
      for (const o of mit) if (o.e.p) { const nah = alle.filter(q => o.kreuz || o.noten.some(n => Math.abs(n.p - q.n.p) < 3)); o.px = Math.max(...nah.map(q => q.x + q.o.kb)) + 4.2 - o.rueck; rechts = Math.max(rechts, o.rueck + o.px + 4 + 5.4 * (o.e.p - 1)); }
      for (const o of mit) if (o.e.typ > 2 && o.auf && !o.balken) rechts = Math.max(rechts, o.rueck + KOPF + 7);
      for (const o of l) if (!o.noten.length) rechts = Math.max(rechts, 12 + (o.e.p ? 8 : 0)); c.re = Math.max(c.re, rechts);
      /* Dieselbe Pause in beiden Stimmen steht nur einmal da */
      const pa = l.filter(o => !o.noten.length); if (mehr && pa.length > 1 && pa.every(o => o.e.typ === pa[0].e.typ && o.e.p === pa[0].e.p)) { pa[0].mitte = true; pa.slice(1).forEach(o => o.weg = true); } else if (mehr && pa.length === 1 && !evs.some(o => o !== pa[0] && o.sti !== pa[0].sti && o.zeit < zeit + pa[0].d && o.zeit + o.d > zeit)) pa[0].mitte = true;
    }
    return { evs: evs.filter(o => !o.weg), balken, mehr, ref, schl, stimmen, stumm: !viele, di };
  });
  /* Liedtext: je System die Silben der Oberstimme, ergänzt um die der Unterstimme. Unter dem nächsten System nur, was dort anders ist. */
  let ueber = null; y.forEach((q, di) => { const d = D[di]; q.silben = []; if (!d.singt) { ueber = null; return; } const je = new Map(); q.stimmen.forEach((v, k) => v.forEach(o => { if (o.noten.length) (o.e.t || []).forEach((w, z) => { if (!w) return; const key = o.zeit + ':' + z, da = je.get(key); if (!da) { if (k && [...je.values()].some(q => q.k < k && q.z === z && q.w === w && Math.abs(q.o.zeit - o.zeit) <= 960)) return; je.set(key, { o, w, z, tr: weiter(o.e, z), k }); } else if (da.w !== w && d.paar) je.set(o.zeit + ':u' + z, { o, w, z: z + 5, tr: weiter(o.e, z), k }); }); }));
    q.silben = [...je.values()].sort((a, b) => a.o.zeit - b.o.zeit); const schl = l => l.map(x => x.o.zeit + ':' + x.z + ':' + x.w); q.anders = !D.some(x => x.paar) || !ueber || schl(q.silben).some(x => !ueber.has(x)); const alt = ueber; ueber = new Set(schl(q.silben)); if (alt && !q.anders) alt.forEach(x => ueber.add(x)); if (!q.anders) q.silben = []; });
  /* Was über dem System steht, bekommt seinen Platz im Takt. Akkorde brauchen auch Breite. */
  const drueber = [t, t2].flatMap((q, h) => (q?.ueber || []).filter(u => u.art !== 'akkord' || s.akkorde !== false).map(u => ({ ...u, z: u.z + h * L1 }))), schweigt = y.every(q => q.stumm);
  for (const u of drueber) if (u.art === 'akkord') { u.bild = akkordTeile(u.w); if (schweigt) continue; let c = [...sp.values()].find(c => Math.abs(c.t - u.z) < 4); if (!c) sp.set(u.z, c = { t: u.z, li: 0, re: 0, w: [] }); u.c = c; c.w.push({ z: 'akkord', l: -1, r: u.bild.b }); }
  const cs = [...sp.values()].sort((a, b) => a.t - b.t); if (!cs.length) cs.push(stelle(0)); for (const u of drueber) u.c ||= cs.findLast(c => c.t <= u.z + 3) || cs[0];
  y.forEach((q, di) => { for (const x of q.silben) { const c = sp.get(x.o.zeit), m = x.w.match(/^(\d+\.)\s+(.*)$/s); x.nr = m ? m[1] : ''; x.wort = m ? m[2] : x.w; x.b = breit(x.wort, TEXT); x.nb = m ? breit(m[1] + ' ', TEXT) + 8 : 0;
    const v = q.stimmen[x.k], i = v.indexOf(x.o); let j = i + 1; while (j < v.length && (v[j].noten.length || !v[j].d) && !(v[j].e.t || [])[x.z]) j++; x.mel = j > i + 1 && v.slice(i + 1, j).some(o => o.noten.length); const kb = x.o.kb || KOPF; x.dx = x.mel ? -1 : kb / 2 - x.b / 2; if (q.anders) c.w.push({ z: di + ':' + x.z, l: x.dx - x.nb, r: x.dx + x.b, tr: x.tr }); } });
  const v = s.takte[mi - 1]; return { t: t2 ? { ...t, zu: t2.zu } : t, mi, n: 1, zwei: !!t2, L1, nr, L, y, cs, drueber, still: schweigt, zeitNeu: !v || String(v.zeit) !== String(t.zeit), tonNeu: !!v && v.tonart !== t.tonart };
}

/* Dieselbe Triole in beiden Stimmen bekommt nur oben eine Zahl */
const zweimal = (q, o) => q.mehr && q.stimmen[0].some(b => b !== o && b.e.tu && !b.leer && b.zeit === o.zeit && b.d === o.d);
/* ---------- Maße des Vorspanns ---------- */
const jeVz = n => n > 0 ? 9.6 : 8.6, tonBreit = f => f ? Math.abs(f) * jeVz(f) + 7 : 0, zeitBreit = t => Math.max(...t.zeit.map(z => [...String(z)].reduce((a, c) => a + Z['z' + c].w, 0))) + 9;
const auflWeg = (m, vorher) => m.tonNeu && !m.t.tonart ? vorher : 0;
function vorspann(m, anfang, vorher) { return anfang ? 7 + 26 + 8 + tonBreit(m.t.tonart) + (m.zeitNeu ? zeitBreit(m.t) : 0) + (m.t.auf ? 15 : 0) : (m.schlNeu ? 28 : 0) + (m.tonNeu ? 9 + tonBreit(m.t.tonart || vorher) : 0) + (m.zeitNeu ? 8 + zeitBreit(m.t) : 0) + (m.t.auf ? 13 : 0); }

/* Eine Zeile verteilen: Abstände wachsen gemeinsam wie Federn, Text und Vorzeichen bekommen mindestens, was sie brauchen */
function verteile(ms, F, x0) {
  const X = [], letzt = new Map(); let x = x0; const dazu = (v, set) => { X.push({ v, set }); return X.length - 1; };
  for (const m of ms) {
    dazu(x, v => m.x = v); x += m.vor; dazu(x, v => m.nx = v);
    if (m.still) { x += Math.max(m.n > 1 ? 78 : 44, (m.n > 1 ? 88 + 8 * m.n : 62) * F); m.cs.forEach(c => c.ax = null); dazu(x, v => m.r = v); continue; }
    let vor = null; for (const c of m.cs) {
      x = vor ? x + Math.max(vor.re + c.li + 3.2, ideal(c.t - vor.t) * F) : x + Math.max(m.vor ? 7 + c.li : 12 + Math.max(0, c.li - 4), 12 + 5 * (F - 1)); const j = dazu(x, v => c.ax = v);
      for (const w of c.w) { const a = letzt.get(w.z); if (a) { const not = a.r + (a.tr ? 9.5 : 6.2) - w.l; if (X[j].v < not) { const von = X[a.j].v, s = (not - von) / Math.max(.01, X[j].v - von); for (let k = a.j + 1; k <= j; k++) X[k].v = von + (X[k].v - von) * s; x = X[j].v; for (const q of letzt.values()) if (q.j > a.j && q.j < j) q.r = X[q.j].v + q.w; } } }
      for (const w of c.w) letzt.set(w.z, { r: x + w.r, w: w.r, tr: w.tr, j }); vor = c;
    }
    const e = m.cs.at(-1); x += Math.max(e.re + (m.t.zu ? 23 : m.schluss ? 16 : 8), ideal(Math.max(120, m.L - e.t)) * F * .94); dazu(x, v => m.r = v);
  }
  const ende = x; let luft = 0; for (const a of letzt.values()) luft = Math.max(luft, a.r + (a.tr ? 7 : 0) - ende); X.forEach(q => q.set(q.v)); return ende + Math.max(0, luft - 12);
}

/* ---------- Ganze Seiten setzen ---------- */
export function setze(s, { zoom = .66, eng = true, H = 1414, mehrtakt = true, RAND = 58, OBEN = 62, FUSS = 74 } = {}) {
  s = { ...s, hatText: s.takte.some(t => t.sys.some(y => y.st.some(v => v.some(e => e.t?.some(Boolean))))) }; if (eng && !engGeht(s)) eng = false;
  const D = systemplan(s, eng), N = D.length, chor = D.some(d => d.singt), namen = s.teile.length > 1, offen = new Map();
  /* 1. Takte vermessen, reine Pausentakte zusammenziehen */
  const nrn = nummern(s), roh = [], takte = []; for (let i = 0; i < s.takte.length; i++) { const zwei = geteilt(s, i); const m = bereite(s, D, i, zwei, offen, nrn[i]), v = roh.at(-1); m.schlNeu = !!v && m.y.some((q, k) => q.schl !== v.y[k].schl); roh.push(m); if (zwei) i++; }
  for (let i = 0; i < roh.length; i++) { const m = roh[i]; if (mehrtakt && m.still && !m.zwei && !m.t.volta) { let j = i + 1; while (roh[j]?.still && !roh[j].zwei && !roh[j].tonNeu && !roh[j].zeitNeu && !roh[j].t.auf && !roh[j].t.volta && !roh[j - 1].t.zu && !roh[j].drueber.length && !m.drueber.some(u => u.art === 'akkord')) j++; if (j - i > 1) { takte.push({ ...m, n: j - i, t: { ...m.t, zu: roh[j - 1].t.zu } }); i = j - 1; continue; } } takte.push(m); }
  const vorTon = m => s.takte[m.mi - 1]?.tonart ?? 0;
  /* 2. Zeilen so umbrechen, dass alle möglichst gleich dicht sind */
  const B = (1000 - 2 * RAND) / zoom, nb = Math.max(0, ...D.flatMap(d => d.namen.map(n => breit(n, 17.5)))), kb = Math.max(0, ...D.flatMap(d => d.kurz.map(n => breit(n, 19)))), klammer = N > 1 ? 15 : 0, links = erste => namen ? (erste ? nb : kb) + 9 + klammer : N > 1 ? 14 : 0;
  /* Gabeln laufen über Takte und Zeilen hinweg, deshalb zählen sie in Ticks vom Anfang des Stücks */
  const T0 = [0]; s.takte.forEach((t, i) => T0.push(T0[i] + laenge(t))); const gabeln = takte.flatMap(m => m.drueber.filter(u => u.art === 'gabel').map(u => ({ u, a: T0[m.mi] + u.z, b: T0[m.mi] + u.z + u.d }))).map(q => { const i = T0.findLastIndex(v => v <= q.b); return q.b - T0[i] <= 480 && T0[i] > q.a + 900 ? { ...q, b: T0[i] } : q; }), bisTakt = m => T0[Math.min(s.takte.length, m.mi + (m.zwei ? 2 : m.n))];
  takte.at(-1).schluss = true; const nach = i => { const m = takte[i + 1]; return m ? (m.tonNeu ? 9 + tonBreit(m.t.tonart || vorTon(m)) : 0) + (m.zeitNeu ? 8 + zeitBreit(m.t) : 0) : 0; };
  const stell = (a, b) => { const ms = takte.slice(a, b + 1); ms.forEach((m, k) => m.vor = vorspann(m, !k, vorTon(m))); return ms; };
  const best = [{ k: 0, von: -1 }]; for (let b = 0; b < takte.length; b++) { let w = null; for (let a = b; a >= 0; a--) { const platz = B - links(a === 0) - nach(b), ms = stell(a, b), eng1 = verteile(ms, .6, 0); if (eng1 > platz && a < b) break; const q = Math.log(platz / verteile(ms, 1, 0)), schluss = b === takte.length - 1, k = best[a].k + (schluss && q > .75 ? .14 : (q < .26 ? (q - .26) * 1.5 : q - .26) ** 2) + .02; if (!w || k < w.k) w = { k, von: a }; } best.push(w); }
  const zeilen = []; for (let b = takte.length; b > 0; b = best[b].von) zeilen.unshift({ a: best[b].von, b: b - 1 });
  /* 3. Jede Zeile auf Breite bringen und ihre Höhe bestimmen */
  zeilen.forEach((z, zi) => {
    z.links = links(z.a === 0); const platz = B - z.links - nach(z.b); z.m = stell(z.a, z.b); z.naechst = takte[z.b + 1];
    /* Systeme, die eine ganze Zeile lang schweigen, fallen weg. In der ersten Zeile stehen immer alle. */
    const da = D.map((d, i) => i).filter(i => !zi || !mehrtakt || z.m.some(m => !m.y[i].stumm) || D.some((e, j) => e.teil === D[i].teil && z.m.some(m => !m.y[j].stumm))); z.D = D; if (da.length && da.length < D.length) { z.D = da.map(i => D[i]); z.m = z.m.map(m => ({ ...m, y: da.map(i => m.y[i]) })); } zeilenhoehe(z, platz, zi); });
  function zeilenhoehe(z, platz, zi) { const D = z.D, N = D.length; let u = .3, o = 5; if (verteile(z.m, o, 0) < platz) u = o; for (let i = 0; i < 26 && u < o; i++) { const f = (u + o) / 2; verteile(z.m, f, 0) > platz ? o = f : u = f; } let F = u; if (zi === zeilen.length - 1) { const n = verteile(z.m, 1, 0); if (platz / n > 1.6) F = Math.min(F, 1.35); } const w = verteile(z.m, F, z.links); if (F === u && Math.abs(w - z.links - platz) < 6) { const f = platz / (z.m.at(-1).r - z.links), sk = x => z.links + (x - z.links) * f; for (const m of z.m) { m.x = sk(m.x); m.nx = m.x + m.vor; m.r = sk(m.r); for (const c of m.cs) if (c.ax !== null) c.ax = sk(c.ax); } } z.ende = z.m.at(-1).r + nach(z.b); z.nach = nach(z.b);
    const hoch = z.hoch = Array(N).fill(-16), tief = z.tief = Array(N).fill(56); z.reihen = Array(N).fill(0);
    D.forEach((d, i) => { z.zeig ||= []; z.zeig[i] = d.singt && z.m.some(m => m.y[i].silben.length); if (z.zeig[i]) { const da = new Set(z.m.flatMap(m => m.y[i].silben.map(x => x.z))); z.versreihe ||= []; z.versreihe[i] = new Map([...da].sort((a, b) => a - b).map((v, k) => [v, k])); z.reihen[i] = da.size; } });
    for (const m of z.m) m.y.forEach((q, i) => {
      for (const o of q.evs) o.ax = o.ganzpause ? null : m.cs.find(c => c.t === o.zeit).ax;
      for (const o of q.evs) if (o.noten.length) { const ob = 40 - o.noten.at(-1).p * 5, un = 40 - o.noten[0].p * 5; hoch[i] = Math.min(hoch[i], ob - 7); tief[i] = Math.max(tief[i], un + 7); if (!o.e.typ) continue; o.hx = o.ax + o.rueck + (o.auf ? KOPF - .6 : .6); let lang = o.e.typ > 4 ? 42 : o.e.typ > 3 ? 36 : 35; const aussen = o.auf ? o.noten.at(-1).p - 5 : 3 - o.noten[0].p; if (q.mehr || aussen > 0) lang -= klemm(aussen, 0, o.e.typ > 3 ? 1 : 4) * 1.9; o.hy = o.auf ? Math.min(ob - lang, q.mehr || o.balken ? 99 : 20) : Math.max(un + lang, q.mehr || o.balken ? -99 : 20); }
      for (const g of q.balken) {
        const a = g[0], b = g.at(-1), v = a.auf ? -1 : 1, nahe = e => a.auf ? 40 - e.noten.at(-1).p * 5 : 40 - e.noten[0].p * 5, stufen = Math.max(...g.map(e => e.e.typ)) - 3; let dy = klemm((nahe(b) - nahe(a)) * .45, -10, 10); dy = klemm(dy, -(b.hx - a.hx) * .18, (b.hx - a.hx) * .18); if (g.slice(1, -1).some(e => v < 0 ? nahe(e) < Math.min(nahe(a), nahe(b)) : nahe(e) > Math.max(nahe(a), nahe(b)))) dy = 0; dy = Math.round(dy / 2.5) * 2.5;
        const lin = e => dy * (e.hx - a.hx) / ((b.hx - a.hx) || 1); let y1 = v < 0 ? Math.min(...g.map(e => nahe(e) - 31 - stufen * 4 - lin(e))) : Math.max(...g.map(e => nahe(e) + 31 + stufen * 4 - lin(e))); if (!q.mehr) y1 = v < 0 ? Math.min(y1, 22 - Math.min(0, dy)) : Math.max(y1, 18 - Math.max(0, dy)); y1 = Math.round(y1 / 2.5) * 2.5; g.forEach(e => e.hy = y1 + lin(e));
      }
      for (const o of q.evs) if (o.hy !== undefined) { hoch[i] = Math.min(hoch[i], o.hy - 3); tief[i] = Math.max(tief[i], o.hy + 3); }
      for (const o of q.evs) if (o.e.tu && !o.weg && (o.auf !== false || !zweimal(q, o))) { if (o.auf === false) tief[i] = Math.max(tief[i], (o.hy ?? 40) + 22); else hoch[i] = Math.min(hoch[i], (o.hy ?? 0) - 24); }
      for (const o of q.evs) if (!o.noten.length) { const k = o.ganzpause ? 'r0' : 'r' + Math.min(6, o.e.typ), kasten = Z[k].b, grund = k === 'r0' ? 10 : 20; let v = 0; if (q.mehr && !o.mitte) { const nb = q.evs.filter(e => e.sti !== o.sti && e.noten.length && e.zeit < o.zeit + o.d && e.zeit + e.d > o.zeit).flatMap(e => e.noten.map(n => 40 - n.p * 5)); if (o.sti === 0) { v = -10; const nah = Math.min(...nb, 99); while (grund + v + kasten[3] > nah - 7 && v > -70) v -= 10; } else { v = 10; const nah = Math.max(...nb, -99); while (grund + v + kasten[1] < nah + 7 && v < 70) v += 10; } } o.ry = grund + v; hoch[i] = Math.min(hoch[i], o.ry + kasten[1] - 3); tief[i] = Math.max(tief[i], o.ry + kasten[3] + 3); }
      for (const o of q.evs) if (o.e.fe && !o.ganzpause) { o.fy = Math.min(-5, ...(o.noten.length ? [40 - o.noten.at(-1).p * 5 - 9] : []), ...(o.auf && o.hy !== undefined ? [o.hy - 4] : [])); hoch[i] = Math.min(hoch[i], o.fy - 14); }
    });
    if (z.m.some(m => m.t.volta)) { z.volta = hoch[0] - 9; hoch[0] -= z.m[0].t.volta ? 46 : 28; } if (z.m.some(m => m.n > 1)) hoch[0] = Math.min(hoch[0], -46);
    z.von = T0[z.m[0].mi]; z.bis = bisTakt(z.m.at(-1)); z.gabeln = gabeln.filter(q => q.a < z.bis - 3 && q.b > z.von + 3); z.drueber = [];
    if (z.gabeln.length || z.m.some(m => m.drueber.length)) darueber(z, platz); else { z.kopf = z.a === 0 ? (z.volta ?? hoch[0]) - 16 : 0; if (z.a === 0) hoch[0] = Math.min(hoch[0], z.kopf - 24); else hoch[0] = Math.min(hoch[0], -34); }
    /* Abstände der Systeme: immer gleich, nur bei Platznot mehr */
    z.oben = [0]; z.grund = []; for (let i = 0; i < N; i++) { z.grund[i] = Math.max(eng ? 101 : 88, tief[i] + 21); const unten = z.reihen[i] ? z.grund[i] + (z.reihen[i] - 1) * ZEILE + 8 : Math.max(48, tief[i] + 2); if (i < N - 1) z.oben[i + 1] = z.oben[i] + Math.max(z.reihen[i] ? (eng ? 150 : 128) : D[i + 1].teil === D[i].teil && D[i].sys > 1 ? 100 : 92, unten + 10 - z.hoch[i + 1]); else z.fuss = z.oben[i] + unten; }
    z.h = z.fuss - hoch[0];
  }
  /* Alles über dem obersten System von unten nach oben stapeln: Lautstärken, Akkorde, Tempo, Marken. Nichts darf sich berühren. */
  function darueber(z, platz) {
    const kasten = [], hoch = z.hoch, rand = z.links + platz, dazu = (a, b, y) => kasten.push([a, b, y]), frei = (a, b, l = kasten) => l.reduce((y, k) => k[1] > a && k[0] < b ? Math.min(y, k[2]) : y, -5), erste = z.a === 0, umriss = (i, dazu) => {
    for (const m of z.m) { const q = m.y[i]; if (m.still) { if (m.n > 1) dazu(m.nx + 9, m.r - 9, -40); } else for (const o of q.evs) if (o.noten.length) { const x = o.ax + (o.rueck || 0); dazu(x - 4, x + KOPF + 6, Math.min(33 - o.noten.at(-1).p * 5, (o.hy ?? 99) - 3, (o.fy ?? 99) - 14)); if (o.noten.at(-1).geb && !(q.mehr ? o.sti > 0 : o.auf)) dazu(x + 6, x + 70, 24 - o.noten.at(-1).p * 5); if (o.e.tu && o.auf !== false) dazu(x - 4, x + KOPF + 30, (o.hy ?? 0) - 24); } for (const g of q.balken) dazu(g[0].hx, g.at(-1).hx, Math.min(...g.map(o => o.hy)) - 3); if (m.t.volta && !i) dazu(m.x, m.r, z.volta - 15); }
    if (/^G/.test(z.m[0].y[i].schl)) dazu(z.links + 5, z.links + 37, -17); }; umriss(0, dazu);
    if (!erste) dazu(z.links - 2, z.links + breit(String(z.m[0].nr), 18, 'bi') + 8, z.m[0].t.volta ? z.volta - 34 : -36); for (const m of z.m) if (m.still && m.n > 1) dazu(m.x - 6 + (m === z.m[0] ? 50 : 0), m.x + 50 + (m === z.m[0] ? 50 : 0), -36);
    const an = m => m === z.m[0], rein = (x, b, h, luft, male) => { x = Math.max(z.links, Math.min(x, rand - b)); const y = frei(x - 3, x + b + 3) - luft; dazu(x - 3, x + b + 3, y - h); z.drueber.push(Y => male(x, y + Y)); return [x, y]; }, reihe = (l, h, luft) => { const y = Math.min(...l.map(q => frei(q.x - 3, q.x + q.b + 3))) - luft; for (const q of l) { dazu(q.x - 3, q.x + q.b + 3, y - h); z.drueber.push(Y => q.male(q.x, y + Y)); } };
    const alle = z.m.flatMap(m => m.drueber.map(u => ({ u, m, x: m.still ? m.nx + 5 : u.c.ax }))), von = a => alle.filter(q => q.u.art === a);
    /* Lautstärken und Gabeln. Was für alle gilt, steht einmal ganz oben, was nur einer Stimme gehört, über deren System. Was zusammenhängt, steht auf einer Höhe. */
    const reihe0 = u => { if (!u.y) return 0; const i = z.D.findIndex(d => d.quellen.some(q => u.y.includes(q))); return i < 0 ? 0 : i; }, wo = t => { for (const m of z.m) { const a = T0[m.mi], b = bisTakt(m); if (t > b + 2 || (t > b - 3 && m !== z.m.at(-1))) continue; if (m.still || t < a) return m.nx; const l = [...m.cs.filter(c => c.ax !== null).map(c => [c.t, c.ax]), [m.L, m.r - 4]]; for (let k = 1; k < l.length; k++) if (t - a <= l[k][0] + 2) { const [p, q] = [l[k - 1], l[k]]; return p[1] + (q[1] - p[1]) * klemm((t - a - p[0]) / (q[0] - p[0] || 1), 0, 1); } return m.r - 4; } return z.m.at(-1).r - 4; };
    for (let i = 0; i < z.D.length; i++) {
      const d = von('dyn').filter(q => reihe0(q.u) === i).map(({ u, m, x }) => { const b = DYNB(u.w); return { t: T0[m.mi] + u.z, x: Math.max(z.links, Math.min(x + KOPF / 2 - b / 2, rand - b)), b, h: /f/.test(u.w) ? 17 : 11, male: (x, y) => { let s = ''; [...u.w].forEach((c, i) => { if (Z['d' + c]) s += zeig('d' + c, x, y, .92); x += DYNW(u.w, i); }); return s; } }; }), g = z.gabeln.filter(q => reihe0(q.u) === i).map(({ u, a, b }) => {
        const p = Math.max(0, (z.von - a) / (b - a)), q = Math.min(1, (z.bis - a) / (b - a)), v = a >= z.von - 3 && d.find(o => Math.abs(o.t - a) < 130), n = b <= z.bis + 3 && d.find(o => Math.abs(o.t - b) < 130); let x0 = v ? v.x + v.b + 5 : a < z.von ? z.m[0].nx - 2 : wo(a) + 1, x1 = n ? n.x - 5 : b > z.bis + 3 ? z.m.at(-1).r - 4 : wo(b) - 5; if (x1 - x0 < 18) { const f = 18 - x1 + x0; if (v && !n) x1 += f; else if (n && !v) x0 -= f; else { x0 -= f / 2; x1 += f / 2; } }
        const auf = f => 1 + 5.6 * (u.w === '<' ? f : 1 - f); return { x: x0, b: x1 - x0, h: 13, male: (x, y) => strich([-1, 1].map(s => `M${r(x)} ${r(y - 5.5 + s * (p === 0 && u.w === '<' ? 0 : auf(p)))}L${r(x + x1 - x0)} ${r(y - 5.5 + s * (q === 1 && u.w === '>' ? 0 : auf(q)))}`).join(''), 1.4) }; });
      const l = [...d, ...g].sort((a, b) => a.x - b.x); if (!l.length) continue; const eigen = []; if (i) umriss(i, (a, b, y) => eigen.push([a, b, y])); const K = i ? eigen : kasten;
      for (let j = 0; j < l.length;) { let k = j + 1, bis = l[j].x + l[j].b; while (k < l.length && l[k].x < bis + 46) { bis = Math.max(bis, l[k].x + l[k].b); k++; } const kette = l.slice(j, k), y = Math.min(...kette.map(q => frei(q.x - 3, q.x + q.b + 3, K))) - 7; for (const q of kette) { K.push([q.x - 3, q.x + q.b + 3, y - q.h]); if (i) hoch[i] = Math.min(hoch[i], y - q.h - 3); z.drueber.push(Object.assign(Y => q.male(q.x, y + Y), { i })); } j = k; }
    }
    for (const { u, x } of von('wort')) rein(x - 1, breit(u.w, 18, 'i'), 13, 8, (x, y) => wort(u.w, x, y, 18, 'i'));
    const ak = von('akkord').map(({ u, x }) => ({ x: Math.max(z.links, Math.min(x - 1, rand - u.bild.b)), b: u.bild.b, male: (x, y) => maleAkkord(u.bild, x, y) })); if (ak.length) reihe(ak, 14, 7);
    const tempo = von('tempo'); if (erste) { const k = tempo.findIndex(q => q.m === z.m[0] && !q.u.z), wt = k < 0 ? '' : tempo.splice(k, 1)[0].u.w, b = wt ? breit(wt, 19, 'b') + 12 : 0; z.kopfx = b; z.kopfwort = wt; const x = z.links + 7, y = frei(x - 3, x + b + 78) - 9; dazu(x - 3, x + b + 78, y - 20); z.kopf = y; } else z.kopf = 0;
    if (tempo.length) reihe(tempo.map(({ u, m, x }) => { const b = breit(u.w, 19, 'b'); return { x: Math.max(z.links, Math.min(u.z ? x - 1 : an(m) ? m.nx : m.x + 5, rand - b)), b, male: (x, y) => wort(u.w, x, y, 19, 'b') }; }), 14, 9);
    /* Marke im Kasten, der Name des Abschnitts gleich daneben */
    const kopf = []; for (const { u, m } of von('marke')) { const w = breit(u.w, 23, 'b'), k = Math.max(25, w + 9), n = alle.find(q => q.m === m && q.u.art === 'abschnitt' && q.u.an), b = k + (n ? 8 + breit(n.u.w, 19, 'bi') : 0); if (n) n.weg = true; kopf.push({ x: Math.max(z.links, Math.min(an(m) ? m.nx - 6 : m.x - k / 2, rand - b)), b, male: (x, y) => strich(`M${r(x)} ${r(y - 20)}h${r(k)}v25h${r(-k)}Z`, 1.5) + wort(u.w, x + k / 2, y, 23, 'b', 'middle') + (n ? wort(n.u.w, x + k + 8, y - 1, 19, 'bi') : '') }); }
    if (kopf.length) reihe(kopf, 21, 14); for (const { u, m, weg } of von('abschnitt')) if (!weg) rein(an(m) ? m.nx - 6 : m.x + 4, breit(u.w, 19, 'bi'), 14, 9, (x, y) => wort(u.w, x, y, 19, 'bi'));
    hoch[0] = Math.min(hoch[0], erste ? z.kopf - 24 : -34, ...kasten.map(k => k[2] - 1));
  }
  /* 4. Zeilen auf Seiten verteilen */
  const kopf1 = kopfzeile(s, D, RAND), voll = H - FUSS, plus = 52, seiten = []; const start = p => p ? OBEN + 52 : kopf1.h, platzAuf = p => (voll - start(p)) / zoom;
  const g = [{ k: 0, von: -1, p: 0 }]; for (let b = 0; b < zeilen.length; b++) { let w = null, h = 0; for (let a = b; a >= 0; a--) { h += zeilen[a].h + (a < b ? plus : 0); const P = platzAuf(a ? 1 : 0); if (h > P && a < b) break; const leer = Math.max(0, (P - h) / P), schluss = b === zeilen.length - 1, k = g[a].k + (schluss ? (leer > .6 ? .35 : .08) * leer : leer * leer) + .03; if (!w || k < w.k) w = { k, von: a }; } g.push(w); }
  for (let b = zeilen.length; b > 0; b = g[b].von) seiten.unshift(zeilen.slice(g[b].von, b)); let zuletzt = 60;
  seiten.forEach((l, p) => { const h = l.reduce((a, z) => a + z.h, 0), rest = platzAuf(p) - h, n = l.length - 1, letzte = p === seiten.length - 1; let ab = n ? rest / n : 0; const max = letzte ? (seiten.length > 1 ? Math.max(plus, Math.min(zuletzt, 150)) : 130) : 230; ab = klemm(ab, plus, max); if (!letzte) zuletzt = ab; let y = start(p) / zoom; for (const z of l) { z.y0 = y - z.hoch[0]; y += z.h + ab; } });
  /* 5. Zeichnen */
  const orte = [], bogenOffen = new Map(), aus = seiten.map((l, p) => {
    let o = `<g transform="translate(${RAND},0) scale(${r(zoom)})">`; for (const z of l) o += zeile(s, z.D, z, { p, zi: zeilen.indexOf(z), takte, zeilen, orte, bogenOffen, namen, eng, chor, RAND, zoom, vorTon, B }); o += '</g>';
    if (!p) o += kopf1.svg; else o += wort(kopf1.titel, 500, OBEN + 6, 19, 't', 'middle'); if (seiten.length > 1) o += wort(String(p + 1), 500, H - 34, 17, 'r', 'middle'); return o;
  });
  return { seiten: aus, orte, eng };
}

/* Titel, Besetzung und Namen wie auf dem gedruckten Blatt */
function kopfzeile(s, D, RAND) {
  const m = String(s.titel || '').match(/^(.*?)\s*\((Gemischter Chor|Männerchor|Frauenchor)\)$/), titel = m ? m[1] : s.titel || '', n = s.teile.map(p => p.name).join(' '), h = /sopran|alt\b|alt \d|frauen/i.test(n), t = /tenor|bass\b|bass \d|männer/i.test(n) && !/kontrabass/i.test(n), art = m ? m[2] : s.teile.filter(singt).length > 1 ? h && t ? 'Gemischter Chor' : t ? 'Männerchor' : h ? 'Frauenchor' : '' : '';
  let g = 40; while (g > 20 && breit(titel, g, 't') > 1000 - 2 * RAND) g--; let y = 104, svg = wort(titel, 500, y, g, 't', 'middle'); const von = String(s.von || ''), zeilen = []; if (von) { let z = ''; for (const w of von.split(' ')) { if (z && breit(z + ' ' + w, 17) > 330) { zeilen.push(z); z = w; } else z += (z ? ' ' : '') + w; } zeilen.push(z); }
  y += 46; if (art) svg += wort(art, 500, y, 17, 'i', 'middle'); zeilen.forEach((z, i) => svg += wort(z, 1000 - RAND, y + i * 20, 17, 'r', 'end')); return { titel, svg, h: y + Math.max(0, zeilen.length - 1) * 20 + (art || von ? 34 : 4) };
}

function zeile(s, D, z, { p, zi, takte, orte, bogenOffen, namen, chor, RAND, zoom, vorTon }) {
  const stuecke = m => m.zwei ? 2 : m.n, stueck = (m, k) => { if (m.zwei) { const c = m.cs.find(c => c.t >= m.L1 - 3), x = c && c.ax !== null ? c.ax - 5 : (m.x + m.r) / 2; return k ? [x, m.r] : [m.x, x]; } return [m.x + (m.r - m.x) * k / m.n, m.x + (m.r - m.x) * (k + 1) / m.n]; };
  const N = D.length, oben = z.oben.map(v => v + z.y0), LI = z.links, ende = z.ende, ya = z.y0 + z.hoch[0], yb = z.y0 + z.fuss + 4, erst = z.a === 0; let g = '', hinten = '', fein = '', dick = '';
  for (const m of z.m) for (let k = 0; k < stuecke(m); k++) { const [x0, x1] = stueck(m, k); hinten += `<rect class="takt${schief(s, m.mi + k) ? ' schief' : ''}" data-t="${m.mi + k}" x="${r(x0)}" y="${r(oben[0] - 18)}" width="${r(x1 - x0)}" height="${r(oben[N - 1] + 58 - oben[0] + 18)}"/>`; }
  /* Linien, Klammern, Namen */
  let linien = ''; for (const t of oben) for (let k = 0; k < 5; k++) linien += `M${r(LI)} ${r(t + k * 10)}H${r(ende)}`; g += strich(linien, 1.25); if (N > 1) fein += `M${r(LI)} ${r(oben[0] - .6)}V${r(oben[N - 1] + 40.6)}`;
  for (let i = 0; i < N; i++) {
    let j = i; if (D[i].sys === 1) while (j + 1 < N && D[j + 1].sys === 1 && D[j + 1].singt === D[i].singt) j++; else j = i + D[i].sys - 1;
    if (j > i) { const a = oben[i], b = oben[j] + 40; if (D[i].sys > 1) { const h = b - a; g += zeig('brace', LI - 5 - Z.brace.w * 2.4, b, 2.4, h / 40); } else { const x = LI - 9.5; g += `<path d="M${r(x)} ${r(a - 3)}h5V${r(b + 3)}h-5Z"/>` + zeig('ko', x, a - 3) + zeig('ku', x, b + 3); } } i = j;
  }
  if (namen) D.forEach((d, i) => { if (d.k) return; const l = erst ? d.namen : d.kurz, gr = erst ? 17.5 : 19, zh = gr * 1.1, mitte = (oben[i] + oben[i + d.sys - 1] + 40) / 2, x = LI - (N > 1 ? 15 : 0) - 9; l.forEach((n, k) => g += wort(n, x, mitte + gr * .33 + (k - (l.length - 1) / 2) * zh, gr, 'r', 'end')); });
  if (!erst) g += wort(String(z.m[0].nr), LI + 1, z.m[0].t.volta ? z.y0 + z.volta - 17 : oben[0] - 19, 18, 'bi');
  else { const [bz, bw] = s.takte[0].zeit, drei = bw === 8 && bz % 3 === 0, t = Math.round((s.bpm || 0) / (drei ? 1.5 : 1)), y = z.y0 + z.kopf, x = LI + 7 + (z.kopfx || 0); if (z.kopfwort) g += wort(z.kopfwort, LI + 7, y, 19, 'b'); if (t) { g += zeig('mv', x, y, .74) + (drei ? zeig('punkt', x + 12.5, y - 3) : '') + wort(`= ${t}`, x + (drei ? 22 : 15), y, 19.5); } }
  /* Taktstriche */
  const gruppen = []; D.forEach((d, i) => { const l = gruppen.at(-1); if (l && !d.singt && !D[i - 1].singt) l[1] = oben[i] + 40.6; else gruppen.push([oben[i] - .6, oben[i] + 40.6]); }); if (!chor && N > 1) gruppen.splice(0, gruppen.length, [oben[0] - .6, oben[N - 1] + 40.6]);
  const punkte = x => oben.map(t => zeig('wp', x - Z.wp.w / 2, t + 25) + zeig('wp', x - Z.wp.w / 2, t + 15)).join('');
  z.m.forEach((m, mk) => {
    const bis = m.mi + stuecke(m) - 1, schluss = bis === s.takte.length - 1, naechst = z.m[mk + 1] || z.naechst, doppelt = naechst && (naechst.tonNeu || naechst.drueber.some(u => u.art === 'marke')) && !m.t.zu, anfang = !mk;
    for (const [a, b] of gruppen) { if (m.t.zu || schluss) { fein += `M${r(m.r - 9)} ${r(a)}V${r(b)}`; dick += `M${r(m.r - 2.5)} ${r(a)}V${r(b)}`; } else if (doppelt) fein += `M${r(m.r - 4.6)} ${r(a)}V${r(b)}M${r(m.r)} ${r(a)}V${r(b)}`; else fein += `M${r(m.r)} ${r(a)}V${r(b)}`; if (m.t.auf) { const x = m.nx - (anfang ? 12 : 13); dick += `M${r(x + 2.5)} ${r(a)}V${r(b)}`; fein += `M${r(x + 9)} ${r(a)}V${r(b)}`; } }
    if (m.t.zu) g += punkte(m.r - 14.5); if (m.t.auf) g += punkte(m.nx - (anfang ? 12 : 13) + 14.5);
    /* Schlüssel, Vorzeichen, Taktart */
    const ton = (f, x, t, schl) => { let q = ''; const n = f || 0; for (let k = 0; k < Math.abs(n); k++) { const pp = (n > 0 ? KREUZ : BE)[k] + SCHUB[schl] + (schl === 'C4' && n > 0 && KREUZ[k] > 7 ? -7 : 0); q += zeig(n > 0 ? 'x' : 'b', x + k * jeVz(n), t + 40 - pp * 5); } return q; }, aufloesen = (f, x, t, schl) => { let q = ''; for (let k = 0; k < Math.abs(f); k++) { const pp = (f > 0 ? KREUZ : BE)[k] + SCHUB[schl]; q += zeig('n', x + k * jeVz(f), t + 40 - pp * 5); } return q; };
    const takt = (zt, x, t) => [0, 1].map(k => { const l = [...String(zt[k])], w = l.reduce((a, c) => a + Z['z' + c].w, 0), ganz = Math.max(...zt.map(v => [...String(v)].reduce((a, c) => a + Z['z' + c].w, 0))); let q = '', xx = x + (ganz - w) / 2; for (const c of l) { q += zeig('z' + c, xx, t + 10 + k * 20); xx += Z['z' + c].w; } return q; }).join('');
    oben.forEach((t, i) => { const schl = m.y[i].schl; let x = m.x; if (anfang || m.schlNeu) { x += anfang ? 7 : 5; const k = schl[0] === 'C' ? 'C' : schl; g += zeig(k, x, t + (schl === 'F' ? 10 : schl === 'C3' ? 20 : schl === 'C4' ? 10 : 30), anfang ? 1 : .78); x += anfang ? 34 : 24; }
      if (anfang ? m.t.tonart : m.tonNeu) { if (!anfang) x += 9; const f = m.t.tonart, alt = vorTon(m); g += f ? ton(f, x, t, schl) : aufloesen(alt, x, t, schl); x += tonBreit(f || alt); } if (m.zeitNeu) { if (!anfang) x += 8; g += takt(m.t.zeit, x, t); }
      if (mk === z.m.length - 1 && z.nach) { let xx = m.r; if (naechst.tonNeu) { xx += 9; const f = naechst.t.tonart, alt = vorTon(naechst); g += f ? ton(f, xx, t, schl) : aufloesen(alt, xx, t, schl); xx += tonBreit(f || alt); } if (naechst.zeitNeu) g += takt(naechst.t.zeit, xx + 8, t); } });
    if (m.t.volta) { const v = s.takte[m.mi - 1], n = s.takte[m.mi + 1], neu = String(v?.volta) !== String(m.t.volta), aus = String(n?.volta) !== String(m.t.volta), y = z.y0 + z.volta - 12; g += strich(`M${r(m.x + (anfang ? 6 : 2))} ${neu ? r(y + 17) + 'V' + r(y) : r(y)}H${r(m.r - 2)}${aus && m.t.zu ? 'V' + r(y + 17) : ''}`, 1.4); if (neu) g += wort(m.t.volta.join(', ') + '.', m.x + (anfang ? 12 : 8), y + 17, 17.5); }
    /* Mehrere Takte Pause */
    if (m.still && m.n > 1) { const a = m.nx + 9, b = m.r - 9; oben.forEach(t => { g += `<path d="M${r(a)} ${r(t + 16.5)}H${r(b)}v7H${r(a)}Z"/>`; fein += `M${r(a)} ${r(t + 10)}v20M${r(b)} ${r(t + 10)}v20`; const l = [...String(m.n)], w = l.reduce((q, c) => q + Z['z' + c].w, 0); let x = (a + b) / 2 - w / 2; for (const c of l) { g += zeig('z' + c, x, t - 15); x += Z['z' + c].w; } }); g += wort(`${m.nr}–${m.nr + m.n - 1}`, m.x - (anfang ? -46 : 4), oben[0] - 19, 18, 'bi'); }
    /* Noten */
    m.y.forEach((q, i) => {
      const t = oben[i], texte = new Map(); if (z.zeig[i]) for (const x of q.silben) { if (!texte.has(x.o)) texte.set(x.o, []); texte.get(x.o).push(x); }
      if (m.still && m.n > 1) return;
      for (const o of q.evs) {
        const e = o.e; if (o.ganzpause || !o.noten.length) { const mitte = o.ganzpause, k = mitte ? 'r0' : 'r' + Math.min(6, e.typ), raus = (k === 'r0' || k === 'r1') && (o.ry < 0 || o.ry > 40); const x = mitte ? (m.nx + m.r) / 2 - Z.r0.w / 2 : o.ax + (KOPF - Z[k].w) / 2; g += `<g class="n p" data-e="${o.id}">${zeig(raus && k === 'r0' ? 'r0l' : k, x, t + o.ry)}${!mitte && e.p ? zeig('punkt', x + Z[k].w + 4, t + o.ry - 5) : ''}${e.fe && !mitte ? zeig('fermate', o.ax + KOPF / 2 - Z.fermate.w / 2, t + o.fy) : ''}</g>`; continue; }
        let h = `<g class="n" data-e="${o.id}">`, hilf = ''; const hx = o.ax + o.rueck;
        for (const n of o.noten) {
          const ny = t + 40 - n.p * 5, nx = hx + n.dx; for (let k = -2; k >= n.p; k -= 2) hilf += `M${r(nx - 3.8)} ${r(t + 40 - k * 5)}h${r(o.kb + 7.6)}`; for (let k = 10; k <= n.p; k += 2) hilf += `M${r(nx - 3.8)} ${r(t + 40 - k * 5)}h${r(o.kb + 7.6)}`;
          h += zeig(e.typ === 0 ? 'ganz' : e.typ === 1 ? 'halb' : 'voll', nx, ny); if (n.vz) h += zeig(n.vz, hx + n.vx, ny); for (let k = 0; k < (e.p || 0); k++) h += zeig('punkt', hx + o.px + k * 5.6, ny - (n.p % 2 ? 0 : 5));
          /* Haltebögen: flach, in der Mitte dicker */
          const bk = o.si + ':' + o.vi + ':' + (n.p + q.ref), von = bogenOffen.get(bk), unten = q.mehr ? o.sti > 0 : o.noten.length > 1 ? n.p < (o.noten[0].p + o.noten.at(-1).p) / 2 || (o.noten.length === 1) : o.auf, vv = unten ? 1 : -1, zieh = (x1, x2, y, v) => { const w = klemm((x2 - x1) * .13 + 2.5, 4, 11) * v, dd = 2.3 * v, a = (x2 - x1) * .22; g += `<path d="M${r(x1)} ${r(y)}C${r(x1 + a)} ${r(y + w)} ${r(x2 - a)} ${r(y + w)} ${r(x2)} ${r(y)}C${r(x2 - a)} ${r(y + w + dd)} ${r(x1 + a)} ${r(y + w + dd)} ${r(x1)} ${r(y)}Z"/>`; };
          if (von) { bogenOffen.delete(bk); if (von.zi === zi) zieh(von.x, Math.max(von.x + 9, nx + 2.5), ny + von.v * 6.6, von.v); else zieh(Math.max(z.m[0].nx + 1, nx - 26), nx + 1, ny + von.v * 6.6, von.v); }
          if (n.geb) { const x = nx + o.kb - 2.5; bogenOffen.set(bk, { x, zi, v: vv }); if (z.m.at(-1) === m && o.zeit + o.d >= m.L - 3) zieh(x, Math.max(x + 14, m.r - 2), ny + vv * 6.6, vv); }
        }
        h += strich(hilf, 1.6); if (e.typ) { const nah = t + 40 - (o.auf ? o.noten[0].p : o.noten.at(-1).p) * 5 + (o.auf ? -1.7 : 1.7); h += strich(`M${r(o.hx)} ${r(nah)}V${r(t + o.hy)}`, 1.2); if (!o.balken && e.typ > 2) h += zeig((o.auf ? 'fa' : 'fu') + Math.min(6, e.typ), o.hx - .6, t + o.hy); }
        if (e.st) h += zeig('punkt', hx + o.kb / 2 - Z.punkt.w / 2, o.auf ? t + 40 - o.noten[0].p * 5 + 10 : t + 40 - o.noten.at(-1).p * 5 - 10); if (e.fe) h += zeig('fermate', hx + o.kb / 2 - Z.fermate.w / 2, t + o.fy);
        for (const x of texte.get(o) || []) { const y = t + z.grund[i] + z.versreihe[i].get(x.z) * ZEILE; x.x0 = o.ax + x.dx; x.x1 = x.x0 + x.b; x.y = y; h += (x.nr ? wort(x.nr, x.x0 - x.nb, y, TEXT) : '') + wort(x.wort, x.x0, y, TEXT); }
        g += h + '</g>';
      }
      /* Text von Silben, deren Note hier nur einmal gezeichnet ist, steht schon oben. Jetzt die Balken. */
      for (const b of q.balken) {
        const a = b[0], v = a.auf ? 1 : -1, pfad = (x1, y1, x2, y2) => `M${r(x1)} ${r(y1)}L${r(x2)} ${r(y2)}v${5 * v}L${r(x1)} ${r(y1 + 5 * v)}Z`; let d = pfad(a.hx - .6, t + a.hy, b.at(-1).hx + .6, t + b.at(-1).hy);
        for (let st = 1; st < 4; st++) for (let i = 0; i < b.length; i++) { if (b[i].e.typ < 3 + st) continue; let j = i; while (j + 1 < b.length && b[j + 1].e.typ >= 3 + st) j++; const yy = st * 7.5 * v; if (j > i) d += pfad(b[i].hx - .6, t + b[i].hy + yy, b[j].hx + .6, t + b[j].hy + yy); else { const n = b[i + 1] || b[i - 1], re = b[i + 1] && !(i && b[i].zeit % 960), x2 = b[i].hx + (re ? 10 : -10), st2 = (n.hy - b[i].hy) / (n.hx - b[i].hx); d += pfad(b[i].hx - (re ? .6 : -.6), t + b[i].hy + yy, x2, t + b[i].hy + yy + st2 * (x2 - b[i].hx)); } i = j; }
        g += `<path d="${d}"/>`;
      }
      /* Triolen */
      for (const v of q.stimmen) for (let a = 0; a < v.length; a++) { if (!v[a].e.tu || v[a].leer || (v[a].sti && zweimal(q, v[a]))) continue; const zahl = v[a].e.tu[0], nenn = 3840 >> v[a].e.typ; let j = a, sum = 0; while (j < v.length && (v[j].e.tu?.[0] === zahl || v[j].leer)) { sum += v[j].d; j++; if (sum >= nenn * v[a].e.tu[1] - 3) break; } const l = v.slice(a, j).filter(o => o.ax !== undefined && o.ax !== null); a = j - 1; if (!l.length) continue; const A = l[0], E = l.at(-1), auf = (l.find(o => o.noten.length) || {}).auf !== false, x1 = A.ax, x2 = E.ax + KOPF, xm = (x1 + x2) / 2, ys = l.map(o => o.hy ?? (auf ? 0 : 40)), y = auf ? Math.min(...ys, -2) - 6 : Math.max(...ys, 42) + 18, ganz = A.balken && A.balken === E.balken; let w = 0; const zf = [...String(zahl)]; for (const c of zf) w += Z['t' + c].w; let x = xm - w / 2; for (const c of zf) { g += zeig('t' + c, x, t + y); x += Z['t' + c].w; } if (!ganz) { const yy = t + y - 6, k = auf ? 6 : -6; fein += `M${r(x1 - 1)} ${r(yy + k)}V${r(yy)}H${r(xm - w / 2 - 4)}M${r(xm + w / 2 + 4)} ${r(yy)}H${r(x2 + 1)}V${r(yy + k)}`; } }
    });
    for (let k = 0; k < stuecke(m); k++) { const [x0, x1] = stueck(m, k), um = x => RAND + x * zoom, L = laenge(s.takte[m.mi + k]); orte[m.mi + k] = { seite: p, zeile: zi, y0: (oben[0] - 18) * zoom, y1: (oben[N - 1] + 58) * zoom, x: um(x0), r: um(x1), L, sp: m.still ? [[0, um(k ? x0 : m.nx)], [L, um(x1)]] : [...m.cs.filter(c => !m.zwei || (k ? c.t >= m.L1 - 3 : c.t < m.L1 - 3)).map(c => [Math.max(0, c.t - (k ? m.L1 || 0 : 0)), um((c.ax ?? m.nx) + KOPF / 2)]), [L, um(x1)]] }; }
  });
  for (const male of z.drueber) g += male(oben[male.i || 0]);
  /* Trennstriche und Haltelinien des Liedtexts */
  D.forEach((_, i) => { if (!z.zeig[i]) return; for (const vers of z.versreihe[i].keys()) {
    const l = z.m.flatMap(m => m.y[i].silben.filter(x => x.z === vers && x.y !== undefined).map(x => ({ x, m }))), y = l[0]?.x.y; l.forEach(({ x, m }, k) => { const n = l[k + 1], hb = breit('-', TEXT); if (x.tr) { const a = x.x1, b = n ? n.x.x0 - n.x.nb : Math.min(ende, a + 26), w = b - a; if (w < hb * .7) return; const zahl = n ? Math.max(1, Math.floor(w / 95)) : 1; for (let j = 0; j < zahl; j++) g += wort('-', a + w * (j + .5) / zahl - hb / 2, y, TEXT); }
      else if (x.mel) { let bis = null, mk = z.m.indexOf(m), st = x.o.si + '.' + x.o.vi, anz = 0; fertig: for (; mk < z.m.length; mk++) for (const o of z.m[mk].y[i].stimmen.find(v => v[0] && v[0].si + '.' + v[0].vi === st) || []) { if (mk === z.m.indexOf(m) && o.zeit <= x.o.zeit) continue; if (!o.noten.length || (o.e.t || [])[vers]) break fertig; bis = o.ax + KOPF; if (++anz > 5) { bis = null; break fertig; } } if (bis && n) bis = Math.min(bis, n.x.x0 - n.x.nb - 6); if (bis && bis - x.x1 > 24) fein += `M${r(x.x1 + 3)} ${r(y + 1)}H${r(bis)}`; } });
  } });
  void ya; void yb; return `<g>${hinten}${g}${strich(fein, 1.5)}${strich(dick, 5)}</g>`;
}

/* x-Stelle eines Zeitpunkts in einem Takt */
export function stelleX(ort, t) { const s = ort.sp; if (t <= s[0][0]) return s[0][1]; for (let i = 1; i < s.length; i++) if (t <= s[i][0]) { const [a, xa] = s[i - 1], [b, xb] = s[i]; return xa + (xb - xa) * (t - a) / ((b - a) || 1); } return ort.r; }
