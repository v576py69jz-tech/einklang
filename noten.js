/* Das Stück im Speicher.
   Zeiten in Ticks, 960 je Viertel. Ein Takt hat je Notensystem Stimmen, eine Stimme ist eine Folge von Ereignissen:
   { typ: 0 Ganze … 5 Zweiunddreißigstel, p: Punkte, tu: [3, 2] bei Triolen, n: [[Stufe 0–6, Vorzeichen, Oktave, gebunden]], t: Liedtext, tr: Silbe geht weiter, leer: unsichtbar mit d } */
export const PPQ = 960;
const HALB = [0, 2, 4, 5, 7, 9, 11], QUINT = [0, 2, 4, -1, 1, 3, 5], STUFE_AUS = [3, 0, 4, 1, 5, 2, 6], NAMEN = 'CDEFGAB';
export const midi = n => (n[2] + 1) * 12 + HALB[n[0]] + n[1];
export const dauer = e => e.leer ? e.d : e.echt !== undefined ? e.echt : Math.round((3840 >> e.typ) * (e.p === 2 ? 1.75 : e.p === 1 ? 1.5 : 1) * (e.tu ? e.tu[1] / e.tu[0] : 1));
export const soll = t => 3840 * t.zeit[0] / t.zeit[1];
export const summe = st => st.reduce((s, e) => s + dauer(e), 0);
export const laenge = t => Math.max(0, ...t.sys.flatMap(s => s.st.map(summe))) || soll(t);
/* Ein Takt geht nicht auf, wenn eine Stimme mehr oder weniger Zeit füllt, als die Taktart sagt. Auftakt und Schlusstakt dürfen kürzer sein. */
/* Gedruckte Taktzahlen: ein Auftakt zählt nicht mit, ein über den Zeilenumbruch geteilter Takt ist ein einziger */
const gemerkteNummern = new WeakMap(), einig = t => { const l = laenge(t); return t.sys.every(y => y.st.every(v => !v.length || Math.abs(summe(v) - l) < 3)); };
export function geteilt(s, i) { const a = s.takte[i], b = s.takte[i + 1]; if (!a || !b || a.zu || b.auf || a.tonart !== b.tonart || String(a.zeit) !== String(b.zeit) || String(a.volta) !== String(b.volta)) return false; const v = soll(a), la = laenge(a), lb = laenge(b); return la > 0 && lb > 0 && la < v - 3 && Math.abs(la + lb - v) < 3 && !(i === 0 && s.takte.length > 2 && Math.abs(laenge(s.takte[1]) - v) < 3) && (!a.feld || !b.feld || a.feld.zeile !== b.feld.zeile || a.feld.seite !== b.feld.seite || !!(s.genau && a.strich && einig(a) && einig(b))); }
export function nummern(s) { const da = gemerkteNummern.get(s.takte); if (da?.length === s.takte.length) return da; const n = []; let k = laenge(s.takte[0]) < soll(s.takte[0]) - 3 && !geteilt(s, 0) && s.takte.length > 1 ? 0 : 1; for (let i = 0; i < s.takte.length; i++) { k = s.takte[i].nr ?? k; n.push(k); if (geteilt(s, i)) n.push(k), i++; k++; } gemerkteNummern.set(s.takte, n); return n; }
/* Geht die Silbe dieser Strophe im nächsten Ton weiter? */
export const weiter = (e, z = 0) => e.tv ? !!e.tv[z] : !z && !!e.tr;
/* Schweigen alle Stimmen eines Systems zugleich, müsste dort eine Pause stehen. Fehlt sie, hat das Lesen etwas übersehen. */
const uebersehen = t => t.sys.some(y => { const da = y.st.filter(v => v.length); if (!da.some(v => v.some(e => e.n?.length))) return false; const l = da.map(v => { let z = 0; return v.flatMap(e => { const a = z; z += dauer(e); return e.leer ? [[a, z]] : []; }); }); return l[0].some(([a, b]) => b - a > 100 && l.every(q => q.some(([c, d]) => Math.min(b, d) - Math.max(a, c) > (b - a) * .9))); });
export function schief(s, i) {
  if (s.genau && uebersehen(s.takte[i])) return true;
  const t = s.takte[i], voll = soll(t), rand = i === 0 || i === s.takte.length - 1 || t.zu || t.auf || s.takte[i - 1]?.zu, l = laenge(t); if (l > voll + 2) return true; if (l > voll - 3 || rand) return false;
  /* Über den Zeilenumbruch geteilte Takte gehören zusammen */
  const passt = j => { const o = s.takte[j]; return o && Math.abs(l + laenge(o) - voll) < 3 && (!t.feld || !o.feld || t.feld.zeile !== o.feld.zeile || t.feld.seite !== o.feld.seite || s.genau && einig(t) && einig(o)); }; return !(passt(i - 1) || passt(i + 1));
}
/* Eine neue Taktart mitten im Stück wird leicht übersehen. Sind mehrere Takte hintereinander in allen Stimmen gleich kurz oder gleich lang, gilt dort eine andere. */
export function taktwechsel(s) {
  /* Steht vor einem einzelnen Takt eine andere Taktart, sein Inhalt passt aber genau zu der im nächsten, war sie verlesen */
  for (let i = 1; i < s.takte.length - 1; i++) { const t = s.takte[i], n = s.takte[i + 1]; if (String(t.zeit) !== String(n.zeit) && String(t.zeit) !== String(s.takte[i - 1].zeit) && soll(t) > soll(n) && Math.abs(laenge(t) - soll(n)) < 3 && Math.abs(laenge(n) - soll(n)) < 3) t.zeit = [...n.zeit]; }
  for (let i = 1; i < s.takte.length; i++) { const t = s.takte[i], l = laenge(t), voll = soll(t); if (Math.abs(l - voll) < 3 || !einig(t)) continue; let j = i; while (j < s.takte.length && String(s.takte[j].zeit) === String(t.zeit) && einig(s.takte[j]) && Math.abs(laenge(s.takte[j]) - l) < 3) j++; if (j - i < 3 && !(j - i === 2 && j === s.takte.length)) { i = j - 1; continue; }
    const w = t.zeit[1], z = l / (3840 / w); if (Math.abs(z - Math.round(z)) > .01 || z < 2 || z > 12) { i = j - 1; continue; } for (let k = i; k < j; k++) s.takte[k].zeit = [Math.round(z), w]; i = j - 1; }
}
export const systeme = s => s.teile.flatMap((t, i) => Array.from({ length: t.sys }, (_, k) => ({ teil: i, k })));

/* ---------- Transponieren über den Quintenzirkel, damit Vorzeichen richtig heißen ---------- */
export function neueTonart(f, um) { let q = (((f + 7 * um) % 12) + 12) % 12; if (q > 6) q -= 12; if (um === 0) q = f; return q; }
export function verschiebe(n, df, um) {
  if (!um) return n; const l = QUINT[n[0]] + 7 * n[1] + df + 1, stufe = STUFE_AUS[((l % 7) + 7) % 7], alt = Math.floor(l / 7), ziel = midi(n) + um;
  return [stufe, alt, Math.round((ziel - alt - HALB[stufe]) / 12) - 1, n[3]];
}
/* Akkordnamen mitnehmen, wenn das Stück höher oder tiefer gesetzt wird */
export function transAkkord(w, um, tonart, deutsch = false) { if (!um) return w; const S = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, H: 11, B: deutsch ? 10 : 11 }, N = tonart < 0 || (!tonart && um < 0) ? ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] : ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], t = (a, b) => { const n = N[(((S[a] + (b === 'b' ? -1 : b === '#' ? 1 : 0) + um) % 12) + 12) % 12]; return deutsch ? n === 'B' ? 'H' : n === 'Bb' ? 'B' : n : n; }; return w.replace(/^([A-H])([b#]?)/, (_, a, b) => t(a, b)).replace(/\/([A-H])([b#]?)$/, (_, a, b) => '/' + t(a, b)); }
/* Steht irgendwo ein H, ist die Schreibweise deutsch, und ein B meint den Ton einen Halbton tiefer */
const deutsch = s => s.takte.some(t => t.ueber?.some(q => q.art === 'akkord' && /H/.test(q.w)));
export function transponiert(s, um) {
  if (!um) return s; const de = deutsch(s);
  return { ...s, takte: s.takte.map(t => { const f = neueTonart(t.tonart, um), df = f - t.tonart; return { ...t, tonart: f, ...(t.ueber ? { ueber: t.ueber.map(q => q.art === 'akkord' ? { ...q, w: transAkkord(q.w, um, f, de) } : q) } : {}), sys: t.sys.map(y => ({ ...y, st: y.st.map(v => v.map(e => e.n?.length ? { ...e, n: e.n.map(n => verschiebe(n, df, um)) } : e)) })) }; }) };
}
const DUR = ['Ces', 'Ges', 'Des', 'As', 'Es', 'B', 'F', 'C', 'G', 'D', 'A', 'E', 'H', 'Fis', 'Cis'], MOLL = ['as', 'es', 'b', 'f', 'c', 'g', 'd', 'a', 'e', 'h', 'fis', 'cis', 'gis', 'dis', 'ais'];
export const tonartName = (f, moll) => moll ? MOLL[f + 7] + '-Moll' : DUR[f + 7] + '-Dur';

/* ---------- Ablauf mit Wiederholungen und Klammern ---------- */
export function ablauf(s) {
  const aus = []; let i = 0, anfang = 0, runde = 1, tick = 0, schutz = 0; const N = s.takte.length;
  while (i < N && schutz++ < N * 8) {
    const t = s.takte[i]; if (t.auf && anfang !== i) { anfang = i; runde = 1; }
    if (t.volta && !t.volta.includes(runde)) { i++; continue; }
    const l = laenge(t); aus.push({ takt: i, t: tick, l }); tick += l;
    const mehr = t.volta ? s.takte.slice(i + 1).some((x, k, a) => x.volta && a.slice(0, k).every(y => y.volta) && Math.max(...x.volta) > runde) || Math.max(...t.volta) > runde : runde < 2;
    if (t.zu && mehr) { runde++; i = anfang; } else { if (t.zu) { anfang = i + 1; runde = 1; } i++; }
  }
  return { folge: aus, ende: tick };
}
/* ---------- Lautstärke aus p, f, Gabeln, cresc. und dim. ---------- */
const STUFE = { pppp: -18, ppp: -16, pp: -12.5, p: -9, mp: -5.5, mf: -2, f: 1.5, ff: 4.5, fff: 6.5, ffff: 7.5 }, AKZENT = { sf: 5, sfz: 5, fz: 5, rf: 4, rfz: 4 }, WORTLAUT = /^(?:poco\s+|molto\s+|a poco a poco\s+)*(cresc|crescendo|decresc|decrescendo|dim|diminuendo)\b/i;
export const hatDynamik = s => s.takte.some(t => t.ueber?.some(q => q.art === 'dyn' || q.art === 'gabel' || q.art === 'wort' && WORTLAUT.test(q.w)));
/* Für jedes Notensystem eine Kurve über die geschriebenen Takte: [Tick, Dezibel]. Dazwischen geht es gerade. */
export function dynamik(s) {
  const T = [0]; s.takte.forEach((t, i) => T.push(T[i] + laenge(t))); const alle = s.takte.flatMap((t, i) => (t.ueber || []).filter(q => q.art === 'dyn' || q.art === 'gabel' || q.art === 'wort' && WORTLAUT.test(q.w)).map(q => ({ ...q, t: T[i] + q.z }))); if (!alle.length) return null;
  const n = systeme(s).length, gilt = si => alle.filter(q => !q.y || q.y.includes(si)), erste = Array.from({ length: n }, (_, i) => gilt(i)).find(l => l.length), kurven = new Map();
  const kurve = si => {
    const l = gilt(si), q = (l.length ? l : erste).sort((a, b) => a.t - b.t || (a.art === 'dyn' ? -1 : 1)), dyn = q.filter(x => x.art === 'dyn'), wege = [];
    for (const x of q) { if (x.art === 'dyn') continue; if (x.art === 'gabel') { const v = wege.at(-1), r = x.w === '<' ? 1 : -1; if (v && v.r === r && x.t - v.b < 1000 && !dyn.some(o => o.t >= v.b - 2 && o.t <= x.t + 2)) v.b = Math.max(v.b, x.t + x.d); else wege.push({ a: x.t, b: x.t + x.d, r }); } else { const next = Math.min(...q.filter(o => o !== x && o.t > x.t + 2).map(o => o.t), Infinity), ta = 3840; wege.push({ a: x.t, b: isFinite(next) ? Math.min(next, x.t + 8 * ta) : Math.min(T.at(-1), x.t + 2 * ta), r: /^(?:\w+\s+)*?cresc/i.test(x.w) ? 1 : -1 }); } }
    const k = [[0, STUFE.mf]], stand = t => { const [a, v] = k.at(-1); if (a < t) k.push([t, v]); return v; }, setz = (t, v) => { if (t > 0) stand(Math.max(k.at(-1)[0], t - 40)); if (t <= 0) k[0] = [0, v]; else k.push([t, v]); };
    const lauf = [...dyn.map(x => ({ t: x.t, x })), ...wege.map(w => ({ t: w.a, w }))].sort((a, b) => a.t - b.t || (a.x ? -1 : 1));
    for (const { t, x, w } of lauf) {
      if (x) { const m = x.w.match(/^(sfz?|fz|rfz?)?(p{1,4}|m[pf]|f{1,4})?$/); if (AKZENT[x.w]) { const v = k.at(-1)[1]; setz(t, Math.min(8, v + AKZENT[x.w])); k.push([t + 360, v]); continue; } if (x.w === 'sp') { setz(t, STUFE.p); continue; } if (x.w === 'fp' || x.w === 'sfp') { setz(t, STUFE.f); k.push([t + 420, STUFE.p]); continue; } if (!m || STUFE[m[2]] === undefined) continue; setz(t, STUFE[m[2]]); continue; }
      const v = stand(Math.max(t, k.at(-1)[0])), n = dyn.find(o => o.t >= w.b - 500 && o.t <= w.b + 2000 && STUFE[o.w] !== undefined), zwischen = dyn.find(o => o.t > w.a + 2 && o.t < w.b - 500), b = zwischen ? zwischen.t - 45 : w.b; let ziel = n && Math.sign(STUFE[n.w] - v) === w.r ? STUFE[n.w] : v + w.r * 4.5; ziel = klemm(ziel, -15, 7); if (b > k.at(-1)[0]) k.push([b, ziel]);
    }
    return k;
  }, hol = si => { if (!kurven.has(si)) kurven.set(si, kurve(si)); return kurven.get(si); };
  const wert = (k, t) => { let j = k.findLastIndex(p => p[0] <= t); if (j < 0) return k[0][1]; const a = k[j], b = k[j + 1]; return !b || b[0] === a[0] ? a[1] : a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); };
  return { T, kurve: hol, wert: (si, t) => wert(hol(si), t),
    /* Lautstärke einer Note und ihr Verlauf, solange sie klingt */
    note(si, t, d) { const k = hol(si), v = wert(k, t), ende = t + Math.max(d * .5, d - 45), vv = [...k.filter(p => p[0] > t + 1 && p[0] < ende).map(p => [p[0] - t, p[1]]), [ende - t, wert(k, ende)]]; return { v, ...(vv.some(p => Math.abs(p[1] - v) > .3) ? { vv } : {}) }; } };
}
/* Alle klingenden Noten: { t, d, m, teil, wo } – wo zeigt auf das gedruckte Zeichen. Gebundene Noten werden eine lange. */
export function klingend(s) {
  const { folge, ende } = ablauf(s), sys = systeme(s), aus = [], offen = new Map(), dyn = s.dynamik === false ? null : dynamik(s);
  for (const f of folge) s.takte[f.takt].sys.forEach((y, si) => y.st.forEach((v, vi) => {
    let t = f.t; v.forEach((e, ei) => {
      const d = dauer(e); for (const n of e.n || []) {
        const p = s.teile[sys[si].teil], m = midi(n) + (p.trans || 0) + 12 * (p.okt || 0), k = si + ':' + m, alt = offen.get(k), wo = [f.takt, si, vi, ei].join('.');
        if (alt && Math.abs(alt.t + alt.d - t) < 3) { alt.d += d; alt.orte.push({ t, d, wo }); if (!n[3]) offen.delete(k); }
        else { const x = { t, d, m, teil: sys[si].teil, si, tw: dyn ? dyn.T[f.takt] + t - f.t : 0, st: !!e.st, ...(e.te ? { te: 1 } : {}), ...(e.ak || e.ma ? { bet: e.ma ? 4.5 : 3 } : {}), orte: [{ t, d, wo }] }; aus.push(x); if (n[3]) offen.set(k, x); else offen.delete(k); }
      } t += d;
    });
  }));
  if (dyn) for (const x of aus) Object.assign(x, dyn.note(x.si, x.tw, x.d));
  /* Akzente klingen lauter als ihre Umgebung */
  for (const x of aus) if (x.bet) x.v = Math.min(8, (x.v ?? STUFE.mf) + x.bet);
  aus.sort((a, b) => a.t - b.t || a.m - b.m); return { noten: aus, folge, ende };
}

/* ---------- Kurzschrift: so schreibt Claude ab, was auf dem Foto steht ---------- */
const TYPEN = 'whqest';
export function stimmeAusText(text) {
  const aus = [], fehler = [];
  for (const wort of text.trim().split(/\s+/)) {
    if (!wort) continue; const m = /^([^:]+):([whqest])(\.{0,2})(3?)(\*?)(~?)(?:=(.+))?$/.exec(wort); if (!m) { fehler.push(wort); continue; }
    const e = { typ: TYPEN.indexOf(m[2]), n: [] }; if (m[3]) e.p = m[3].length; if (m[4]) e.tu = [3, 2]; if (m[5]) e.fe = 1;
    if (!/^r$/i.test(m[1])) for (const h of m[1].split('+')) { const q = /^([A-Ga-g])(##|bb|#|b)?(\d)(~?)$/.exec(h); if (!q) { fehler.push(h); continue; } const n = [NAMEN.indexOf(q[1].toUpperCase()), { '##': 2, bb: -2, '#': 1, b: -1 }[q[2]] || 0, +q[3]]; if (m[6] || q[4]) n[3] = 1; e.n.push(n); }
    if (m[7]) { const x = m[7].replace(/_/g, ' '); e.tr = /-$/.test(x); e.t = [x.replace(/-$/, '')]; } aus.push(e);
  }
  return { st: aus, fehler };
}
export function ausKurz(o) {
  if (!o || !Array.isArray(o.systeme) || !o.systeme.length) throw new Error('keine Noten');
  const teile = [], fehler = [], N = Math.max(...o.systeme.map(y => y.takte?.length || 0)); if (!N) throw new Error('keine Noten');
  for (const y of o.systeme) { const name = String(y.teil || 'Stimme').slice(0, 40), l = teile.at(-1); if (l && l.name === name && l.sys < 3) l.sys++; else teile.push({ name, sys: 1 }); }
  let zeit = lesZeit(o.zeit) || [4, 4], tonart = klemm(o.tonart | 0, -7, 7); const takte = [];
  for (let i = 0; i < N; i++) {
    const t = { zeit, tonart, sys: [] };
    o.systeme.forEach(y => {
      let roh = String(y.takte[i] ?? '');
      roh = roh.replace(/(^|\s)(T\d+\/\d+|K-?\d|\|:|:\||V[\d,]+)(?=\s|$)/g, (_, a, x) => { if (x[0] === 'T') t.zeit = zeit = lesZeit(x.slice(1)) || zeit; else if (x[0] === 'K') t.tonart = tonart = klemm(+x.slice(1), -7, 7); else if (x === '|:') t.auf = 1; else if (x === ':|') t.zu = 1; else t.volta = x.slice(1).split(',').map(Number).filter(Boolean); return ' '; });
      t.sys.push({ schl: /^(G|F|C3|C4|G8)$/.test(y.schluessel) ? y.schluessel : 'G', st: roh.split('//').map(v => { const r = stimmeAusText(v); fehler.push(...r.fehler); return r.st; }).filter((v, k) => v.length || !k) });
    }); takte.push(t);
  }
  const s = { titel: String(o.titel || 'Ohne Titel').slice(0, 120), von: String(o.von || '').slice(0, 120), bpm: klemm(+o.bpm || 96, 20, 330), teile, takte }; fuellePausen(s); return { stueck: s, fehler };
}
const klemm = (x, a, b) => Math.min(b, Math.max(a, x));
function lesZeit(x) { const m = /^(\d+)\/(\d+)$/.exec(x || ''); return m && +m[1] && [1, 2, 4, 8, 16, 32].includes(+m[2]) ? [+m[1], +m[2]] : null; }
/* Leere Takte bekommen eine ganze Taktpause */
function fuellePausen(s) { for (const t of s.takte) { const l = laenge(t); for (const y of t.sys) { if (!y.st.length) y.st = [[]]; if (!y.st[0].length) y.st[0] = [{ leer: 1, ganz: 1, d: l, n: [] }]; } } }
/* Mehrere fotografierte Seiten hintereinander */
export function anhaengen(a, b) {
  const n = systeme(a).length, m = systeme(b).length;
  for (const t of b.takte) { const l = laenge(t), k = { ...t, sys: t.sys.slice(0, n) }; for (let i = m; i < n; i++) k.sys.push({ schl: a.takte.at(-1).sys[i].schl, st: [[{ leer: 1, ganz: 1, d: l, n: [] }]] }); a.takte.push(k); }
  return m === n;
}

/* ---------- MusicXML lesen ---------- */
const TN = ['whole', 'half', 'quarter', 'eighth', '16th', '32nd', '64th'], KLANG_AUS = [[/sopran|alt\b|tenor|bari|chor|voice|stimme|gesang|sing|vocal/i, 'chora'], [/violin|geige/i, 'geige'], [/viola|bratsche/i, 'bratsche'], [/cello/i, 'cello'], [/kontrab|contrab|double bass/i, 'kontrabass'], [/^bass?$|bass\b/i, 'chora'], [/orgel|organ/i, 'orgel'], [/fl(ö|oe)te|flute/i, 'querfloete'], [/recorder|blockfl/i, 'blockfloete'], [/klarin|clarin/i, 'klarinette'], [/oboe/i, 'oboe'], [/fagott|bassoon/i, 'fagott'], [/trompet|trumpet/i, 'trompete'], [/posaune|trombone/i, 'posaune'], [/horn/i, 'horn'], [/tuba/i, 'tuba'], [/alt.?sax/i, 'altsax'], [/sax/i, 'tenorsax'], [/gitarr|guitar/i, 'gitarre'], [/harfe|harp/i, 'harfe'], [/string|streich/i, 'streicher'], [/cemb|harpsi/i, 'cembalo']];
export function klangFuer(name) { if (/alt.?sax/i.test(name)) return 'altsax'; if (/blockfl/i.test(name)) return 'blockfloete'; return KLANG_AUS.find(([r]) => r.test(name))?.[1] || 'klavier'; }
/* Was in einer fremden Datei über den Noten steht: Marken, Worte, Lautstärken, Akkorde */
function ausUeber(e, z) {
  const q = (e, s) => e.querySelector(s)?.textContent.trim() || '', ton = (e, n) => { const s = q(e, `${n} > ${n}-step`), a = Math.round(+q(e, `${n} > ${n}-alter`)) || 0; return s ? s + (a < 0 ? 'b' : a > 0 ? '#' : '') : ''; };
  if (e.nodeName === 'harmony') { const g = ton(e, 'root'), k = e.querySelector('kind'), b = ton(e, 'bass'); if (!g) return []; const art = k?.getAttribute('text') ?? Object.keys(HARM).find(x => HARM[x] === k?.textContent.trim()) ?? ''; return [{ z, art: 'akkord', w: g + art + (b ? '/' + b : '') }]; }
  const m = q(e, 'rehearsal'), w = [...e.querySelectorAll('words')].map(x => x.textContent.trim()).filter(Boolean).join(' '), aus = []; if (m) aus.push({ z, art: 'marke', w: m.slice(0, 12) });
  if (w && w.length < 40) aus.push({ z, art: /vers\b|strophe|refrain|chorus|bridge|spiel|intro|coda|schluss/i.test(w) ? 'abschnitt' : /bold/.test(e.querySelector('words').getAttribute('font-weight') || '') ? 'tempo' : 'wort', w }); return aus;
}
const lage = (e, y) => { const p = e.getAttribute('placement'); return p ? { an: [[y[0], p === 'below' ? 2 : 1]] } : {}; };
let bogenZahl = 0;
function bogenAn(e, ev, { offen, pi }) {
  const nr = z => (z.getAttribute('number') || '1'), l = [...e.querySelectorAll('notations > slur')];
  for (const z of l) if (z.getAttribute('type') === 'stop' && offen.has(nr(z))) { const { id, von } = offen.get(nr(z)); offen.delete(nr(z)); if (von !== ev) (ev.bz ||= []).push(id); else von.ba = von.ba.filter(q => q[0] !== id); }
  for (const z of l) if (z.getAttribute('type') === 'start') { const id = `x${pi}.${++bogenZahl}`, seite = z.getAttribute('placement') === 'below' || z.getAttribute('orientation') === 'under' ? 2 : 1; (ev.ba ||= []).push([id, seite]); offen.set(nr(z), { id, von: ev }); }
}
/* Steht vor der Note ein gedrucktes Vorzeichen? 1 ja, 2 in Klammern */
const mitZeichen = (e, f) => { const a = f && e.querySelector('accidental'); return a ? Object.assign([...f], { 6: f[6] ?? null, 7: a.getAttribute('parentheses') === 'yes' ? 2 : a.getAttribute('cautionary') === 'yes' ? 1 : 0 }) : f; };
export function ausXML(text, name = '', felder = null) {
  const doc = new DOMParser().parseFromString(text, 'application/xml'); if (doc.querySelector('parsererror')) throw new Error('Die Datei ist beschädigt.');
  const wurzel = doc.documentElement; if (wurzel.nodeName !== 'score-partwise') throw new Error(wurzel.nodeName === 'score-timewise' ? 'Diese MusicXML-Art (timewise) geht noch nicht.' : 'Das ist keine MusicXML-Datei.');
  const q = (e, s) => e.querySelector(s)?.textContent.trim() || '', s = { titel: q(doc, 'work > work-title') || q(doc, 'movement-title') || name.replace(/\.[^.]+$/, '') || 'Ohne Titel', von: q(doc, 'identification > creator[type=composer]') || q(doc, 'identification > creator'), bpm: 0, teile: [], takte: [] }, weg = { vorschlag: 0 }, offen = new Map();
  const namen = Object.fromEntries([...doc.querySelectorAll('part-list > score-part')].map(p => [p.id, q(p, 'part-name')]));
  [...doc.querySelectorAll('score-partwise > part')].forEach((part, pi) => {
    const ms = [...part.children].filter(e => e.nodeName === 'measure'), anz = Math.max(1, ...ms.map(m => +q(m, 'attributes > staves') || 1)), teil = { name: namen[part.id] || 'Stimme ' + (pi + 1), sys: anz }, erstes = s.teile.reduce((a, t) => a + t.sys, 0); s.teile.push(teil);
    const boegen = { offen: new Map(), pi }; let symbol = '', div = 1, zeit = [4, 4], tonart = 0, schl = Array(anz).fill('G'), zuletzt = null;
    ms.forEach((m, mi) => {
      const t = s.takte[mi] ||= { zeit, tonart, sys: [] }, neu = [...schl]; if (!felder && !pi) { const n = +m.getAttribute('number'); if (n > 0) { if (n > (zuletzt ?? 0) + 1 && n < (zuletzt ?? 0) + 400) t.nr = n; zuletzt = n; } } let jetzt = 0, ende = 0, letzte = null; const stimmen = Array.from({ length: anz }, () => new Map());
      for (const e of m.children) {
        /* Lautstärken und Gabeln gibt es in jeder Stimme, danach werden gleiche zusammengelegt */
        if (!felder && e.nodeName === 'direction') { const nr = (+q(e, 'staff') || 1) - 1, y = anz > 1 && !nr ? Array.from({ length: anz }, (_, i) => erstes + i) : [erstes + klemm(nr, 0, anz - 1)], z = Math.max(0, Math.round(jetzt + (+[...e.children].find(k => k.nodeName === 'offset')?.textContent || 0) / div * PPQ)); for (const d of e.querySelectorAll('dynamics > *')) if (/^(p{1,4}|m[pf]|f{1,4}|sfz?|fz|rfz?|sfp|fp)$/.test(d.nodeName)) (t.ueber ||= []).push({ z, art: 'dyn', w: d.nodeName, y, ...lage(e, y) });
          for (const w of e.querySelectorAll('wedge')) { const a = w.getAttribute('type'), nr = pi + ':' + (w.getAttribute('number') || 1); if (a === 'stop') { const g = offen.get(nr); if (g) { g.ende = [mi, z]; offen.delete(nr); } } else if (a === 'crescendo' || a === 'diminuendo') { const g = { z, art: 'gabel', w: a === 'crescendo' ? '<' : '>', y, takt: mi, ...lage(e, y) }; offen.set(nr, g); (t.ueber ||= []).push(g); } } }
        if (e.nodeName === 'attributes') {
          div = +q(e, 'divisions') || div; const f = e.querySelector('key > fifths'), b = q(e, 'time > beats'); if (f) { const tr = +q(e, 'transpose > chromatic') || teil.trans || 0; tonart = +f.textContent || 0; if (!teil.trans || !pi) t.tonart = tonart; void tr; } if (b) { zeit = [b.split('+').reduce((a, x) => a + +x, 0) || 4, +q(e, 'time > beat-type') || 4]; t.zeit = zeit; const zz = { cut: 'zs', common: 'zc' }[e.querySelector('time').getAttribute('symbol')]; symbol = zz && !felder ? zz : ''; }
          const tr = e.querySelector('transpose'); if (tr) teil.trans = (+q(tr, 'chromatic') || 0) + 12 * (+q(tr, 'octave-change') || 0);
          for (const c of e.querySelectorAll('clef')) { const nr = (+c.getAttribute('number') || 1) - 1, z = q(c, 'sign'), l = q(c, 'line'), o = q(c, 'clef-octave-change'), w = z === 'F' ? 'F' : z === 'C' ? (l === '4' ? 'C4' : 'C3') : o === '-1' ? 'G8' : 'G'; if (nr < anz) { schl[nr] = w; if (jetzt === 0) neu[nr] = w; } }
        } else if (!felder && !pi && jetzt >= 0 && (e.nodeName === 'harmony' || e.nodeName === 'direction') && !(e.getAttribute('placement') === 'below') && (+q(e, 'staff') || 1) === 1) { const b = +e.querySelector('sound[tempo]')?.getAttribute('tempo'); if (b && !s.bpm) s.bpm = b; const l = ausUeber(e, Math.max(0, Math.round(jetzt + (+[...e.children].find(k => k.nodeName === 'offset')?.textContent || 0) / div * PPQ))); if (l.length) { const alt = t.ueber ||= [], marke = [...alt, ...l].some(u => u.art === 'marke'); for (const u of l) alt.push(u.art === 'abschnitt' && marke && !u.z ? { ...u, an: 1 } : u); }
        } else if (e.nodeName === 'backup') jetzt -= +q(e, 'duration') / div * PPQ; else if (e.nodeName === 'forward') jetzt += +q(e, 'duration') / div * PPQ;
        else if (e.nodeName === 'direction' || e.nodeName === 'sound') { const b = +(e.getAttribute('tempo') || e.querySelector('sound[tempo]')?.getAttribute('tempo')); if (b && !s.bpm) s.bpm = b; }
        else if (e.nodeName === 'barline') { const stil = { 'light-light': 'double', dashed: 'dashed', dotted: 'dotted', 'light-heavy': 'final' }[q(e, 'bar-style')]; if (!felder && stil && e.getAttribute('location') !== 'left' && (stil !== 'final' || mi < ms.length - 1)) t.strich = stil; const w = e.querySelector('repeat')?.getAttribute('direction'), v = e.querySelector('ending'); if (w === 'forward') t.auf = 1; if (w === 'backward') t.zu = 1; if (v) { const z = (v.getAttribute('number') || '').match(/\d+/g)?.map(Number); if (z && v.getAttribute('type') === 'start') s.klammer = z; if (s.klammer) t.volta = s.klammer; if (v.getAttribute('type') !== 'start') s.klammer = null; } }
        else if (e.nodeName === 'note') {
          if (e.querySelector('grace')) { weg.vorschlag++; continue; } if (e.querySelector('cue')) continue;
          const chord = !!e.querySelector('chord'), p = e.querySelector('pitch'), d = +q(e, 'duration') / div * PPQ, sy = klemm((+q(e, 'staff') || 1) - 1, 0, anz - 1), vo = q(e, 'voice') || '1', n = p ? [NAMEN.indexOf(q(p, 'step')), Math.round(+q(p, 'alter')) || 0, +q(p, 'octave')] : null; if (n && e.querySelector('tie[type=start]')) n[3] = 1;
          const feld = felder?.get((e.getAttribute('id') || '').replace(/-b$/, '')) || null; if (chord && letzte) { if (n && !letzte.n.some(q => midi(q) === midi(n))) { letzte.n.push(n); if (felder) letzte.b.push(mitZeichen(e, feld)); } if (!felder) bogenAn(e, letzte, boegen); continue; }
          let typ = TN.indexOf(q(e, 'type')); const ev = { typ, n: n ? [n] : [] }, punkte = e.querySelectorAll('dot').length; if (punkte) ev.p = Math.min(2, punkte); const tm = e.querySelector('time-modification'); if (tm) ev.tu = [+q(tm, 'actual-notes') || 3, +q(tm, 'normal-notes') || 2];
          if (typ < 0) { if (!n) Object.assign(ev, { leer: 1, ganz: 1, d: Math.round(d) }); else ev.typ = klemm(Math.round(Math.log2(3840 / d)), 0, 6); }
          if (e.querySelector('rest[measure=yes]')) Object.assign(ev, { leer: 1, ganz: 1, d: Math.round(d) }); if (!n && e.getAttribute('print-object') === 'no') Object.assign(ev, { leer: 1, ganz: 0, d: Math.round(d) });
          if (e.querySelector('unpitched')) Object.assign(ev, { leer: 1, d: Math.round(d) }); for (const f of e.querySelectorAll('fermata')) ev.fe = (ev.fe || 0) | (f.getAttribute('type') === 'inverted' ? 2 : 1); for (const [k, a] of [['st', 'staccato,staccatissimo'], ['te', 'tenuto'], ['ak', 'accent'], ['ma', 'strong-accent']]) { const z = e.querySelector(a); if (z) { ev[k] = 1; const wo = z.getAttribute('placement'); if (wo) ev.as = wo === 'below' ? 2 : 1; } } if (!felder) bogenAn(e, ev, boegen);
          if (felder) ev.b = [mitZeichen(e, feld)]; if (!ev.leer && Math.abs(dauer(ev) - d) > 3) ev.echt = Math.round(d);
          const ly = [...e.children].filter(x => x.nodeName === 'lyric'); if (ly.length) { ev.t = ly.slice(0, 4).map(x => [...x.children].filter(y => y.nodeName === 'text').map(y => y.textContent).join(' ')); const tv = ly.slice(0, 4).map(x => /begin|middle/.test(q(x, 'syllabic'))); ev.tr = tv[0]; if (tv.length > 1) ev.tv = tv; }
          const k = stimmen[sy]; if (!k.has(vo)) k.set(vo, []); k.get(vo).push({ t: Math.round(jetzt), d: Math.round(d), ev }); letzte = ev; jetzt += d; ende = Math.max(ende, jetzt);
        }
      }
      if (symbol) t.zz = symbol; if (s.klammer && !t.volta) t.volta = s.klammer;
      stimmen.forEach((k, i) => { t.sys[erstes + i] = { schl: neu[i], st: spuren(k) }; });
    });
  });
  delete s.klammer; if (!s.takte.length) throw new Error('In der Datei stehen keine Noten.');
  const n = s.teile.reduce((a, t) => a + t.sys, 0); for (const t of s.takte) for (let i = 0; i < n; i++) t.sys[i] ||= { schl: 'G', st: [[]] };
  s.bpm = klemm(Math.round(s.bpm || 96), 20, 330); fuellePausen(s); buendle(s); return { stueck: s, weg };
}
/* Steht dieselbe Lautstärke in mehreren Stimmen, ist es ein Zeichen für mehrere Systeme. Gilt es für alle, braucht es keine Aufzählung. */
function buendle(s) {
  const T = [0], n = systeme(s).length; s.takte.forEach((t, i) => T.push(T[i] + laenge(t)));
  for (const t of s.takte) { if (!t.ueber) continue; const aus = []; for (const q of t.ueber) { if (q.art === 'gabel') { const e = q.ende; delete q.ende; if (!('d' in q)) { if (!e) continue; q.d = Math.round(T[e[0]] + e[1] - T[q.takt] - q.z); } delete q.takt; if (q.d < 60) continue; } if (q.art !== 'dyn' && q.art !== 'gabel' || !q.y) { aus.push(q); continue; } const da = aus.find(o => o.art === q.art && o.w === q.w && Math.abs(o.z - q.z) < 60 && Math.abs((o.d || 0) - (q.d || 0)) < 60 && o.y); if (da) { da.y = [...new Set([...da.y, ...q.y])].sort((a, b) => a - b); if (da.an && q.an) da.an.push(...q.an); } else aus.push(q); } for (const q of aus) if (q.y?.length === n) delete q.y; t.ueber = aus; if (!aus.length) delete t.ueber; }
}
/* Töne, die sich in einer Stimme überlappen, bekommen eine eigene Spur. Sonst schöben sie alles Folgende nach hinten. */
function spuren(k) {
  const erste = [], weitere = []; for (const liste of k.values()) { const bahnen = []; for (const x of [...liste].sort((a, b) => a.t - b.t)) { let b = bahnen.find(b => b.wo <= x.t + 2); if (!b) bahnen.push(b = { wo: 0, v: [] }); if (x.t > b.wo + 2) b.v.push({ leer: 1, d: x.t - b.wo, n: [] }); b.v.push(x.ev); b.wo = Math.max(b.wo, x.t) + dauer(x.ev); } bahnen.forEach((b, i) => (i ? weitere : erste).push(b.v)); } return [...erste, ...weitere];
}
/* Was auf dem Blatt untereinander steht, klingt zusammen. Stimmen, die im Takt nicht aufgehen, richten sich nach denen, die aufgehen. */
export function richte(s) {
  let zahl = 0; for (const [i, t] of s.takte.entries()) {
    const voll = soll(t), alle = t.sys.flatMap(y => y.st.map((v, k) => ({ y, k, v }))).filter(q => q.v.some(e => e.b?.[0])), gut = q => !q.v.some(e => e.leer) && q.v.length > 1 && Math.abs(summe(q.v) - voll) < 3, sicher = alle.filter(gut); if (!sicher.length) continue; void i;
    const anker = []; for (const q of sicher) { let z = 0; for (const e of q.v) { if (e.b?.[0]) anker.push([e.b[0][1], z]); z += dauer(e); } } anker.sort((a, b) => a[0] - b[0]); const mono = []; for (const a of anker) if (!mono.length || a[1] >= mono.at(-1)[1]) { if (!mono.length || a[0] - mono.at(-1)[0] > 3) mono.push(a); }
    const zeitBei = x => { let nah = null; for (const a of mono) if (Math.abs(a[0] - x) <= 8 && (!nah || Math.abs(a[0] - x) < Math.abs(nah[0] - x))) nah = a; if (nah) return nah[1]; const j = mono.findIndex(a => a[0] > x); if (j === 0) return 0; const [x0, t0] = mono.at(j < 0 ? -1 : j - 1), [x1, t1] = j < 0 ? [t.feld ? t.feld.x1 : x0 + 60, voll] : mono[j]; return Math.round((t0 + (t1 - t0) * (x - x0) / (x1 - x0 || 1)) / 120) * 120; };
    for (const q of alle) { if (gut(q)) continue; const ev = q.v.filter(e => e.b?.[0] && !e.leer); if (ev.length < 1 || ev.length !== q.v.filter(e => !e.leer).length) continue; const T = ev.map(e => zeitBei(e.b[0][1])); if (T.some((x, j) => j && x <= T[j - 1]) || T.at(-1) >= voll) continue;
      const neu = []; if (T[0] > 2) neu.push({ leer: 1, d: T[0], n: [] }); let anders = false; ev.forEach((e, j) => { const platz = (T[j + 1] ?? voll) - T[j], hat = dauer(e), d = Math.abs(hat - platz) < 3 || hat > platz ? platz : j === ev.length - 1 || !e.n.length ? platz : hat; if (Math.abs(hat - d) > 3) { anders = true; e.echt = d; } neu.push(e); if (platz - d > 2) neu.push({ leer: 1, d: platz - d, n: [] }); }); const alt = JSON.stringify(q.v.map(dauer)); q.y.st[q.k] = neu; if (anders || JSON.stringify(neu.map(dauer)) !== alt) zahl++; }
  } return zahl;
}
/* Wird ein Taktstrich übersehen, entsteht ein doppelt langer Takt. Beginnt in allen Stimmen genau dort etwas Neues, wird er wieder geteilt. */
export function teileDoppelte(s) {
  for (let i = 0; i < s.takte.length; i++) {
    const t = s.takte[i], voll = soll(t), n = Math.round(laenge(t) / voll); if (n < 2 || n > 4 || Math.abs(laenge(t) - n * voll) > 3) continue; if (s.takte.filter(q => Math.abs(laenge(q) - voll) < 3).length < s.takte.length * .5) continue;
    const stuecke = Array.from({ length: n }, () => []); let geht = true, x = Array.from({ length: n }, () => [1e9, -1e9]);
    t.sys.forEach(y => { const je = stuecke.map(() => []); y.st.forEach(v => { const teile = stuecke.map(() => []); let z = 0; for (const e of v) { const d = dauer(e), k = Math.min(n - 1, Math.floor((z + 3) / voll)); if (e.leer && e.ganz) { teile.forEach(q => q.push({ ...e })); z += d; continue; } if (z + d > (k + 1) * voll + 3) geht = false; teile[k].push(e); for (const b of e.b?.filter(Boolean) || []) { x[k][0] = Math.min(x[k][0], b[1]); x[k][1] = Math.max(x[k][1], b[1] + b[3]); } z += d; } teile.forEach((q, k) => { if (q.length) je[k].push(q); }); }); if (je.some(q => !q.length)) geht = false; stuecke.forEach((q, k) => q.push({ ...y, st: je[k] })); });
    if (!geht) continue;
    const rand = k => k === 0 ? t.feld?.x0 : k === n ? t.feld?.x1 : (x[k - 1][1] + x[k][0]) / 2; if (t.feld && Array.from({ length: n + 1 }, (_, k) => rand(k)).some((q, k, a) => !isFinite(q) || k && q <= a[k - 1])) continue;
    s.takte.splice(i, 1, ...stuecke.map((sys, k) => { const q = { ...t, sys }; if (k) delete q.auf; if (k < n - 1) delete q.zu; if (t.feld) q.feld = { ...t.feld, x0: rand(k), x1: rand(k + 1) }; return q; })); i += n - 1;
  } return s;
}
/* Die kleine 8 unter dem Violinschlüssel wird leicht übersehen. Steht sie in einem Teil der Zeilen, gilt sie für die ganze Stimme. */
export function gleicheSchluessel(s) {
  const n = systeme(s).length; for (let i = 0; i < n; i++) { let g = 0, g8 = 0; for (const t of s.takte) { const y = t.sys[i]; if (!y?.st.some(v => v.some(e => e.n?.length))) continue; if (y.schl === 'G8') g8++; else if (y.schl === 'G') g++; } if (!g8 || !g || g8 / (g + g8) < .2) continue; for (const t of s.takte) { const y = t.sys[i]; if (y?.schl !== 'G') continue; y.schl = 'G8'; for (const v of y.st) for (const e of v) for (const x of e.n || []) x[2]--; } }
  /* Vier einzelne Systeme mit drei Violinschlüsseln über dem Bass sind Sopran, Alt, Tenor und Bass. Der Tenor klingt eine Oktave tiefer, auch wenn die 8 fehlt. */
  if (n === 4 && s.teile.every(p => p.sys === 1)) { const meist = i => { const z = {}; for (const t of s.takte) { const y = t.sys[i]; if (y?.st.some(v => v.some(e => e.n?.length))) z[y.schl] = (z[y.schl] || 0) + 1; } return Object.entries(z).sort((a, b) => b[1] - a[1])[0]?.[0]; }; if ([0, 1, 2, 3].map(meist).join(' ') === 'G G G F') for (const t of s.takte) { const y = t.sys[2]; if (y?.schl !== 'G') continue; y.schl = 'G8'; for (const v of y.st) for (const e of v) for (const x of e.n || []) x[2]--; } }
  return s;
}
/* Zwei Chorstimmen in einem System werden zwei Stimmen. Steht nur eine Note da, singen sie beide, bei Zweiklängen bekommt jede ihren Ton. */
export const teilbar = s => s.teile.map((p, i) => { const a = s.teile.slice(0, i).reduce((n, q) => n + q.sys, 0); let zwei = 0, da = 0; for (const t of s.takte) for (let k = a; k < a + p.sys; k++) { const st = t.sys[k].st; if (!st.some(v => v.some(e => e.n?.length))) continue; da++; if (st.filter(v => v.some(e => e.n?.length)).length > 1 || st[0].some(e => e.n?.length === 2)) zwei++; } return da && zwei / da > .3; });
export function teileAuf(s, welche) {
  /* Ein Zusammenklang für zwei Stimmen: Jeder Ton bleibt erhalten, der oberste geht an die obere Stimme, der Rest an die untere. zs merkt sich, dass sie auf dem Blatt an einem Hals hängen. */
  const eins = (e, oben) => { const c = structuredClone(e); c.zs = 1; if (!e.n?.length) return c; const ord = e.n.map((n, i) => [midi(n), i]).sort((a, b) => b[0] - a[0]).map(q => q[1]), m = ord.length < 2 ? ord : oben ? ord.slice(0, Math.max(1, ord.length >> 1)) : ord.slice(Math.max(1, ord.length >> 1)); c.n = m.map(i => c.n[i]); if (c.b) c.b = m.map(i => c.b[i]); return c; };
  const teile = [], plan = []; let a = 0; s.teile.forEach((p, i) => { for (let k = 0; k < p.sys; k++) { if (welche[i]) { teile.push({ name: '', sys: 1, klang: p.klang, trans: p.trans }, { name: '', sys: 1, klang: p.klang, trans: p.trans }); plan.push([a + k, 0], [a + k, 1]); } else { if (!k) teile.push(p); plan.push([a + k, -1]); } } a += p.sys; });
  for (const t of s.takte) t.sys = plan.map(([k, art]) => {
    const y = t.sys[k]; if (art < 0) return y; const [v1 = [], v2] = y.st, voll = v2?.some(e => e.n?.length); if (!voll) return { schl: y.schl, st: [v1.map(e => eins(e, art === 0)), ...(art === 0 ? y.st.slice(2) : [])] };
    /* Lücken der Unterstimme füllt, was die Oberstimme dort singt */
    const aus = [], geteilt = new Set(), oben = []; let z = 0, zz = 0; for (const e of v1) { oben.push([zz, e]); zz += dauer(e); } const dazu = q => { geteilt.add(q); aus.push(eins(q, false)); };
    for (const e of v2) { const d = dauer(e); if (e.leer && !e.ganz) { const drin = oben.filter(([x, q]) => x >= z - 2 && x + dauer(q) <= z + d + 2); let w = z; for (const [x, q] of drin) { if (x > w + 2) aus.push({ leer: 1, d: x - w, n: [] }); dazu(q); w = x + dauer(q); } if (z + d > w + 2) aus.push({ leer: 1, d: z + d - w, n: [] }); } else aus.push(structuredClone(e)); z += d; } if (zz > z + 2) for (const [x, q] of oben) if (x >= z - 2) dazu(q);
    return art === 0 ? { schl: y.schl, st: [v1.map(e => geteilt.has(e) ? eins(e, true) : structuredClone(e)), ...y.st.slice(2)] } : { schl: y.schl, st: [aus] };
  });
  for (const t of s.takte) for (const q of t.ueber || []) if (q.y) q.y = plan.flatMap(([k], i) => q.y.includes(k) ? [i] : []); for (const t of s.takte) for (const q of t.ueber || []) if (Array.isArray(q.an)) q.an = plan.flatMap(([k], i) => q.an.filter(a => a[0] === k).map(a => [i, a[1]]));
  /* Teilen sich zwei Stimmen einen Kopf, gilt der Haltebogen für beide */
  s.takte.forEach(t => { for (let i = 0; i + 1 < plan.length; i++) if (plan[i][1] === 0 && plan[i + 1][1] === 1) { const lage = v => { const m = new Map(); let z = 0; for (const e of v || []) { if (e.n?.length) m.set(Math.round(z) + ':' + dauer(e), e); z += dauer(e); } return m; }, A = lage(t.sys[i].st[0]), B = lage(t.sys[i + 1].st[0]); for (const [k, a] of A) { const b = B.get(k); if (b && a.n.length === 1 && b.n.length === 1 && midi(a.n[0]) === midi(b.n[0]) && !!a.n[0][3] !== !!b.n[0][3]) a.n[0][3] = b.n[0][3] = 1; } } });
  s.teile = teile; benenne(s); return s;
}
export function benenne(s) {
  const sys = systeme(s), sch = sys.map((_, i) => { const z = {}; for (const t of s.takte) { const y = t.sys[i]; if (y?.st.some(v => v.some(e => e.n?.length))) z[y.schl] = (z[y.schl] || 0) + 1; } return Object.entries(z).sort((a, b) => b[1] - a[1])[0]?.[0] || 'G'; }).join(' '), n = { 'G G F F': ['Sopran', 'Alt', 'Tenor', 'Bass'], 'G G G8 F': ['Sopran', 'Alt', 'Tenor', 'Bass'], 'G8 G8 F F': ['Tenor 1', 'Tenor 2', 'Bass 1', 'Bass 2'], 'G G G G': ['Sopran 1', 'Sopran 2', 'Alt 1', 'Alt 2'], 'G G F': ['Sopran', 'Alt', 'Männer'], 'G8 G8 F': ['Tenor 1', 'Tenor 2', 'Bass'], 'G8 F F': ['Tenor', 'Bass 1', 'Bass 2'], 'G8 F': ['Tenor', 'Bass'], 'G F': ['Oberstimme', 'Unterstimme'], 'G G': ['Oberstimme', 'Unterstimme'], 'G8 G8': ['Tenor 1', 'Tenor 2'], 'G G G': ['Sopran 1', 'Sopran 2', 'Alt'] }[sch], ein = s.teile.every(t => t.sys === 1);
  s.teile.forEach((t, i) => t.name = ein && n ? n[i] : s.teile.length === 1 ? (t.sys > 1 ? 'Klavier' : 'Melodie') : t.sys > 1 ? 'Klavier' : 'Stimme ' + (i + 1));
}
/* MXL ist ein ZIP mit der MusicXML darin */
export async function ausMXL(puffer) {
  const v = new DataView(puffer), u = new Uint8Array(puffer); let e = u.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('Die Datei ist beschädigt.');
  let o = v.getUint32(e + 16, true); const akten = {};
  for (let i = v.getUint16(e + 10, true); i--;) { const nl = v.getUint16(o + 28, true), name = new TextDecoder().decode(u.subarray(o + 46, o + 46 + nl)); akten[name] = { art: v.getUint16(o + 10, true), n: v.getUint32(o + 20, true), wo: v.getUint32(o + 42, true) }; o += 46 + nl + v.getUint16(o + 30, true) + v.getUint16(o + 32, true); }
  const hole = async name => { const a = akten[name], b = a.wo + 30 + v.getUint16(a.wo + 26, true) + v.getUint16(a.wo + 28, true), roh = u.subarray(b, b + a.n); return new TextDecoder().decode(a.art ? await new Response(new Blob([roh]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer() : roh); };
  let ziel = akten['META-INF/container.xml'] && /full-path="([^"]+)"/.exec(await hole('META-INF/container.xml'))?.[1]; if (!akten[ziel]) ziel = Object.keys(akten).find(n => /\.(musicxml|xml)$/i.test(n) && !n.startsWith('META-INF')); if (!ziel) throw new Error('In der Datei stehen keine Noten.');
  return hole(ziel);
}

/* ---------- Schreiben: MusicXML und MIDI ---------- */
const x = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function silbenArt(s) { const m = new Map(); s.takte[0].sys.forEach((_, i) => { for (let v = 0; v < 4; v++) { const war = []; for (const t of s.takte) for (const e of t.sys[i].st[v] || []) { if (!e.t) continue; m.set(e, e.t.map((w, z) => { if (!w) return null; const g = weiter(e, z), a = war[z] ? g ? 'middle' : 'end' : g ? 'begin' : 'single'; war[z] = g; return a; })); } } }); return m; }
const HARM = { '%': 'major-sixth', 'ø7': 'half-diminished', '': 'major', m: 'minor', 7: 'dominant', maj7: 'major-seventh', m7: 'minor-seventh', '°7': 'diminished-seventh', dim: 'diminished', '°': 'diminished', '+': 'augmented', aug: 'augmented', 6: 'major-sixth', m6: 'minor-sixth', 9: 'dominant-ninth', m9: 'minor-ninth', maj9: 'major-ninth', sus4: 'suspended-fourth', sus2: 'suspended-second', 5: 'power' };
/* Marken, Worte, Lautstärken und Akkorde für andere Notenprogramme */
function ueberXML(q, de) {
  if (q.art === 'tempo' && q.bpm) return `<direction placement="above"><direction-type>${q.w ? `<words font-weight="bold">${x(q.w)}</words></direction-type><direction-type>` : ''}<metronome><beat-unit>quarter</beat-unit><per-minute>${q.bpm}</per-minute></metronome></direction-type>${q.z ? `<offset>${q.z}</offset>` : ''}</direction>`;
  const ab = q.z ? `<offset>${q.z}</offset>` : '', d = t => `<direction placement="above"><direction-type>${t}</direction-type>${ab}</direction>`; if (q.art === 'marke') return d(`<rehearsal>${x(q.w)}</rehearsal>`);  if (q.art !== 'akkord') return d(`<words${q.art === 'wort' ? ' font-style="italic"' : ' font-weight="bold"'}>${x(q.w)}</words>`);
  const m = q.w.match(/^([A-H])([b#]?)(.*?)(?:\/([A-H])([b#]?))?$/); if (!m) return ''; const st = (n, a, b) => { if (de && a === 'B' && !b) b = 'b'; return `<${n}><${n}-step>${a === 'H' ? 'B' : a}</${n}-step>${b ? `<${n}-alter>${b === 'b' ? -1 : 1}</${n}-alter>` : ''}</${n}>`; }, rest = m[3], art = HARM[rest.replace(/[()]/g, '')] || (/^m/.test(rest) && !/^maj/.test(rest) ? 'minor' : 'major'); return `<harmony>${st('root', m[1], m[2])}<kind text="${x(rest.replace('%', '6/9'))}">${art}</kind>${m[4] ? st('bass', m[4], m[5]) : ''}${ab}</harmony>`;
}
const slurZahl = (nr, id, neu) => { if (neu) { const frei = [1, 2, 3, 4, 5, 6].find(k => ![...nr.values()].includes(k)) || 1; nr.set(id, frei); return frei; } const k = nr.get(id); nr.delete(id); return k; };
/* Fermaten, Betonungen und Bögen einer Note */
function zeichenXML(e, nr) {
  const wo = e.as ? ` placement="${e.as === 2 ? 'below' : 'above'}"` : '', art = [['ak', 'accent'], ['ma', 'strong-accent'], ['st', 'staccato'], ['te', 'tenuto']].filter(([k]) => e[k]).map(([, n]) => `<${n}${wo}/>`).join('');
  const zu = (e.bz || []).map(id => { const k = slurZahl(nr, id, false); return k ? `<slur type="stop" number="${k}"/>` : ''; }).join(''), auf = (e.ba || []).map(([id, seite]) => `<slur type="start" number="${slurZahl(nr, id, true)}" placement="${seite === 2 ? 'below' : 'above'}"/>`).join('');
  return zu + auf + (e.fe ? (e.fe & 1 ? '<fermata type="upright"/>' : '') + (e.fe & 2 ? '<fermata type="inverted"/>' : '') : '') + (art ? `<articulations>${art}</articulations>` : '');
}
export function alsXML(s) { const silbig = silbenArt(s), nrn = nummern(s), de = deutsch(s);
  const T = [0]; s.takte.forEach((t, i) => T.push(T[i] + laenge(t))); const laute = s.takte.flatMap((t, i) => (t.ueber || []).filter(q => q.art === 'dyn' || q.art === 'gabel').map(q => [q, T[i] + q.z, T[i] + q.z + (q.d || 0)]));
  let vor = 0; const teile = s.teile.map((p, pi) => {
    const a = vor; vor += p.sys; const gebunden = new Set(), slurNr = new Map(); let zeit = '', ton = null, schl = '';
    return `<part id="P${pi + 1}">` + s.takte.map((t, mi) => {
      let o = nrn[mi] && nrn[mi] !== nrn[mi - 1] ? `<measure number="${nrn[mi]}">` : `<measure number="${nrn[mi] ? 'X' + nrn[mi] : 0}" implicit="yes">`; const z = t.zeit.join('/'), sch = t.sys.slice(a, a + p.sys).map(y => y.schl).join(), att = [];
      if (!mi) att.push(`<divisions>${PPQ}</divisions>`); if (t.tonart !== ton) att.push(`<key><fifths>${t.tonart}</fifths></key>`); if (z !== zeit) att.push(`<time${t.zz ? ` symbol="${t.zz === 'zs' ? 'cut' : 'common'}"` : ''}><beats>${t.zeit[0]}</beats><beat-type>${t.zeit[1]}</beat-type></time>`); if (!mi && p.sys > 1) att.push(`<staves>${p.sys}</staves>`);
      if (sch !== schl) sch.split(',').forEach((c, i) => att.push(`<clef number="${i + 1}"><sign>${c[0]}</sign><line>${{ G: 2, G8: 2, F: 4, C3: 3, C4: 4 }[c]}</line>${c === 'G8' ? '<clef-octave-change>-1</clef-octave-change>' : ''}</clef>`)); if (!mi && p.trans) att.push(`<transpose><chromatic>${p.trans % 12}</chromatic><octave-change>${Math.trunc(p.trans / 12)}</octave-change></transpose>`);
      zeit = z; ton = t.tonart; schl = sch;
      if (t.auf || t.volta && s.takte[mi - 1]?.volta !== t.volta && String(s.takte[mi - 1]?.volta) !== String(t.volta)) o += `<barline location="left">${t.volta ? `<ending number="${t.volta}" type="start"/>` : ''}${t.auf ? '<repeat direction="forward"/>' : ''}</barline>`;
      if (mi && s.genau && t.feld && s.takte[mi - 1].feld) { const v = s.takte[mi - 1].feld; if (v.seite !== t.feld.seite) o += '<print new-page="yes"/>'; else if (v.zeile !== t.feld.zeile) o += '<print new-system="yes"/>'; } if (att.length) o += `<attributes>${att.join('')}</attributes>`; if (!mi && !pi) o += `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${s.bpm}</per-minute></metronome></direction-type><sound tempo="${s.bpm}"/></direction>`;
      if (!pi) o += (t.ueber || []).filter(q => q.art !== 'dyn' && q.art !== 'gabel').map(q => ueberXML(q, de)).join('');
      /* Lautstärken und Gabeln stehen in jeder Stimme, für die sie gelten. Das Ende einer Gabel gehört in den Takt, in dem sie endet. */
      for (const [q, von, bis] of laute) for (let k = 0; k < p.sys; k++) { const gilt = q.y ? q.y.includes(a + k) && !(k && q.y.includes(a)) : !k; if (!gilt) continue; const da = T[mi], ende = T[mi + 1], letzter = mi === s.takte.length - 1, zeig = (w, z) => o += `<direction placement="${(q.an || []).some(o => o[0] === a + k && o[1] === 2) ? 'below' : 'above'}"><direction-type>${w}</direction-type>${z ? `<offset>${z}</offset>` : ''}${p.sys > 1 ? `<staff>${k + 1}</staff>` : ''}</direction>`; if (von >= da && von < ende) zeig(q.art === 'dyn' ? `<dynamics>${q.w === 'sp' ? '<other-dynamics>sp</other-dynamics>' : `<${q.w}/>`}</dynamics>` : `<wedge type="${q.w === '<' ? 'crescendo' : 'diminuendo'}"/>`, von - da); if (q.art === 'gabel' && bis > da && (bis <= ende || letzter)) zeig('<wedge type="stop"/>', Math.min(bis, ende) - da); }
      let zurueck = 0; t.sys.slice(a, a + p.sys).forEach((y, si) => y.st.forEach((v, vi) => {
        if (zurueck) o += `<backup><duration>${zurueck}</duration></backup>`; zurueck = 0;
        for (const e of v) {
          const d = dauer(e); zurueck += d; const fuss = `<voice>${si * 4 + vi + 1}</voice>`, sys = p.sys > 1 ? `<staff>${si + 1}</staff>` : '';
          if (e.leer) { o += e.ganz ? `<note><rest measure="yes"/><duration>${d}</duration>${fuss}${sys}</note>` : `<forward><duration>${d}</duration></forward>`; continue; }
          const art = `<type>${TN[e.typ]}</type>${'<dot/>'.repeat(e.p || 0)}`, tm = e.tu ? `<time-modification><actual-notes>${e.tu[0]}</actual-notes><normal-notes>${e.tu[1]}</normal-notes></time-modification>` : '', zus = zeichenXML(e, slurNr);
          if (!e.n.length) { o += `<note><rest/><duration>${d}</duration>${fuss}${art}${tm}${sys}</note>`; continue; }
          e.n.forEach((n, i) => { const k = si + ':' + midi(n), ab = gebunden.has(k), an = n[3]; if (an) gebunden.add(k); else gebunden.delete(k); const ties = (ab ? '<tie type="stop"/>' : '') + (an ? '<tie type="start"/>' : '');
            o += `<note>${i ? '<chord/>' : ''}<pitch><step>${NAMEN[n[0]]}</step>${n[1] ? `<alter>${n[1]}</alter>` : ''}<octave>${n[2]}</octave></pitch><duration>${d}</duration>${ties}${fuss}${art}${tm}${sys}${ties || zus && !i ? `<notations>${ties.replace(/<tie /g, '<tied ')}${i ? '' : zus}</notations>` : ''}${!i && e.t ? e.t.map((w, k) => w ? `<lyric number="${k + 1}"><syllabic>${silbig.get(e)?.[k] || 'single'}</syllabic><text>${x(w)}</text>${e.tl && !k ? '<extend/>' : ''}</lyric>` : '').join('') : ''}</note>`; });
        }
      })); const strich = t.zu || mi === s.takte.length - 1 ? 'light-heavy' : { double: 'light-light', final: 'light-heavy', dashed: 'dashed', dotted: 'dotted' }[t.strich]; if (strich || t.volta && String(s.takte[mi + 1]?.volta) !== String(t.volta)) o += `<barline location="right">${strich ? `<bar-style>${strich}</bar-style>` : ''}${t.volta && String(s.takte[mi + 1]?.volta) !== String(t.volta) ? `<ending number="${t.volta}" type="stop"/>` : ''}${t.zu ? '<repeat direction="backward"/>' : ''}</barline>`;
      return o + '</measure>';
    }).join('\n') + '</part>';
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">\n<score-partwise version="4.0"><work><work-title>${x(s.titel)}</work-title></work><identification>${s.von ? `<creator type="composer">${x(s.von)}</creator>` : ''}${s.fuss?.length ? `<rights>${x(s.fuss.map(q => q.t).join(', '))}</rights>` : ''}<encoding><software>Einklang</software></encoding></identification><part-list>${s.teile.map((p, i) => `<score-part id="P${i + 1}"><part-name>${x(p.name)}</part-name></score-part>`).join('')}</part-list>\n${teile.join('\n')}</score-partwise>`;
}
export function alsMIDI(s, { noten, ende }, bpm, gm, laut = () => 1) {
  const vlq = n => { const b = [n & 127]; while (n >>= 7) b.unshift(n & 127 | 128); return b; }, spur = ev => { ev.sort((a, b) => a[0] - b[0] || a[2] - b[2]); const b = []; let t = 0; for (const [w, d] of ev) { b.push(...vlq(w - t), ...d); t = w; } b.push(0, 255, 47, 0); return [77, 84, 114, 107, b.length >>> 24, b.length >> 16 & 255, b.length >> 8 & 255, b.length & 255, ...b]; };
  const u = Math.round(6e7 / bpm), enc = t => [...new TextEncoder().encode(t)].slice(0, 100), name = t => { const b = enc(t); return [255, 3, b.length, ...b]; }, z = s.takte[0].zeit, spuren = [spur([[0, name(s.titel), 0], [0, [255, 81, 3, u >> 16 & 255, u >> 8 & 255, u & 255], 0], [0, [255, 88, 4, z[0], Math.log2(z[1]), 24, 8], 0], [Math.round(ende), [255, 1, 0], 3]])];
  s.teile.forEach((p, i) => { const k = i % 15 + (i % 15 >= 9 ? 1 : 0), ev = [[0, name(p.name), 0], [0, [192 | k, gm(p.klang)], 0]]; if (laut(i) > 0) for (const n of noten) if (n.teil === i) ev.push([Math.round(n.t), [144 | k, n.m, klemm(Math.round(90 * laut(i) * 10 ** ((n.v || 0) / 40)), 1, 127)], 2], [Math.round(n.t + n.d * .97), [128 | k, n.m, 0], 1]); spuren.push(spur(ev)); });
  return new Uint8Array([77, 84, 104, 100, 0, 0, 0, 6, 0, 1, 0, spuren.length, PPQ >> 8, PPQ & 255, ...spuren.flat()]);
}
