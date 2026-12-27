/* Notensatz: macht aus dem Stück eine Zeichnung, die sich der Breite anpasst.
   Einheit: ein Linienabstand = 10. */
import { ZEICHEN } from './zeichen.js';
import { dauer, laenge, systeme, schief, midi } from './noten.js';
const G = .0513, KOPF = 12.3, UNTEN = { G: 30, F: 18, C3: 24, C4: 22, G8: 23 }, KREUZ = [8, 5, 9, 6, 3, 7, 4], BE = [4, 7, 3, 6, 2, 5, 1], SCHUB = { G: 0, G8: 0, F: -2, C3: -1, C4: 1 };
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), r = v => Math.round(v * 10) / 10;
export const UMRISSE = Object.entries(ZEICHEN).map(([k, d]) => `<path id="z-${k}" d="${d}" transform="scale(${G},${-G})"/>`).join('');
const VS = .62; /* Vorzeichen kleiner als in der Schrift */
const zeig = (k, x, y, s = 1) => s === 1 ? `<use href="#z-${k}" x="${r(x)}" y="${r(y)}"/>` : `<use href="#z-${k}" transform="translate(${r(x)},${r(y)}) scale(${s})"/>`;
let mess; const breit = (t, g = 13) => { try { mess ||= document.createElement('canvas').getContext('2d'); mess.font = `500 ${g}px Inter,sans-serif`; return mess.measureText(t).width; } catch { return t.length * g * .55; } };
const HV = { x: 6.3, n: 6.1, b: 3, bb: 3, xx: 5.7 };
const ideal = d => 16.5 * (1 + .46 * Math.max(0, Math.log2(d / 240))), VZ = { 1: 'x', '-1': 'b', 0: 'n', 2: 'xx', '-2': 'bb' }, VB = { x: 10.5, b: 9, n: 9, xx: 13, bb: 16.5 };

export function setze(s, { breite, zoom = .8, namen = true, hoch: SEITE = Infinity, kopf = 0 }) {
  const B = breite / zoom, sys = systeme(s), N = sys.length, LINKS = N > 1 ? 14 : 8, RECHTS = 8;
  /* 1. Jeden Takt für sich vermessen */
  const takte = s.takte.map((t, mi) => {
    const L = laenge(t), sp = new Map(), stelle = k => { if (!sp.has(k)) sp.set(k, { t: k, li: 0, re: KOPF, w: {} }); return sp.get(k); }; let ganzNur = true;
    const y = t.sys.map((q, si) => {
      const ton = {}, ref = UNTEN[q.schl]; for (let i = 0; i < Math.abs(t.tonart); i++) ton[t.tonart > 0 ? [3, 0, 4, 1, 5, 2, 6][i] : [6, 2, 5, 1, 4, 0, 3][i]] = Math.sign(t.tonart);
      const evs = q.st.flatMap((v, vi) => { let zeit = 0; return v.map((e, ei) => { const o = { e, vi, ei, zeit, d: dauer(e), pos: [] }; zeit += o.d; return o; }); }).sort((a, b) => a.zeit - b.zeit || a.vi - b.vi), gemerkt = {};
      for (const o of evs) {
        if (o.e.leer) { if (o.e.ganz) stelle(o.zeit); continue; } ganzNur = false; const c = stelle(o.zeit);
        o.noten = o.e.n.map((n, k) => { const p = n[2] * 7 + n[0] - ref, key = n[2] + ':' + n[0], gilt = gemerkt[key] ?? ton[n[0]] ?? 0, vz = gilt !== n[1] ? VZ[n[1]] : null; gemerkt[key] = n[1]; return { p, vz, k, geb: n[3] }; }).sort((a, b) => a.p - b.p);
        /* Vorzeichen, die sich berühren würden, rücken nebeneinander */
        const spalte = []; for (const n of [...o.noten].reverse()) if (n.vz) { let k = 0; while (spalte[k] !== undefined && spalte[k] - n.p < 6) k++; spalte[k] = n.p; n.vs = k; c.li = Math.max(c.li, k * 9.5 + VB[n.vz] + 3.5); }
        o.noten.forEach((n, i) => { n.quer = i && n.p - o.noten[i - 1].p === 1 && !o.noten[i - 1].quer; }); const quer = o.noten.some(n => n.quer);
        const drunter = evs.find(b => b !== o && b.zeit === o.zeit && b.vi < o.vi && b.noten?.length); o.rueck = drunter && o.noten.length && drunter.noten[0].p - o.noten.at(-1).p < 2 && !(drunter.noten[0].p === o.noten.at(-1).p && (drunter.e.typ > 1) === (o.e.typ > 1)) ? KOPF + 1 : 0;
        c.re = Math.max(c.re, KOPF + o.rueck + (quer ? KOPF : 0) + (o.e.p ? 4 + 5 * o.e.p : 0) + (o.e.typ > 2 && o.vi === 0 ? 5 : 0));
        if (o.e.t) c.w[si] = Math.max(c.w[si] || 0, ...o.e.t.map(w => breit(w) + (o.e.tr ? 5 : 0)));
      } return { evs, mehr: q.st.filter(v => v.some(e => !e.leer)).length > 1, ref };
    });
    const cs = [...sp.values()].sort((a, b) => a.t - b.t); let x = 9; const letzter = {};
    cs.forEach((c, i) => { if (i) { const v = cs[i - 1]; x = Math.max(v.x + ideal(c.t - v.t), v.x + v.re + c.li + 4); } else x += c.li; for (const k in c.w) { const l = letzter[k], mitte = x + KOPF / 2; if (l && mitte - c.w[k] / 2 < l + 5) x = l + 5 + c.w[k] / 2 - KOPF / 2; else if (!l && mitte - c.w[k] / 2 < 2) x += 2 - (mitte - c.w[k] / 2); letzter[k] = x + KOPF / 2 + c.w[k] / 2; } c.x = x; });
    const e = cs.at(-1) || { x: 9, t: 0, re: KOPF }; let b = Math.max(e.x + ideal(Math.max(120, L - e.t)), e.x + e.re + 7, ...Object.values(letzter).map(v => v + 3)); if (ganzNur) b = Math.max(56, b * .7);
    const v = s.takte[mi - 1]; return { t, mi, L, y, cs, b, zeitNeu: !v || String(v.zeit) !== String(t.zeit), tonNeu: v && v.tonart !== t.tonart, schlNeu: v && t.sys.some((q, i) => q.schl !== v.sys[i].schl) };
  });
  const tonBreit = f => Math.abs(f) * 9.5 + (f ? 5 : 0), schluesselBreit = 33;
  const vorspann = (m, anfang) => anfang ? schluesselBreit + tonBreit(m.t.tonart) + (m.zeitNeu ? 20 : 0) + (m.t.auf ? 12 : 0) : (m.schlNeu ? 26 : 0) + (m.tonNeu ? tonBreit(m.t.tonart || s.takte[m.mi - 1].tonart) + 4 : 0) + (m.zeitNeu ? 22 : 0) + (m.t.auf ? 12 : 0);
  /* 2. Zeilen füllen */
  const platz = B - LINKS - RECHTS, zeilen = []; let z = null;
  for (const m of takte) { const v = z ? vorspann(m, false) : 0; if (z && z.fest + v + z.frei + m.b <= platz) { z.m.push(m); m.vor = v; z.fest += v; z.frei += m.b; } else { m.vor = vorspann(m, true); zeilen.push(z = { m: [m], fest: m.vor, frei: m.b }); } }
  /* 3. Zeichnen */
  let y0 = 6 + kopf, o = '', blattNr = 0; const orte = [], bogen = [], wo = new Map(), bogenOffen = new Map();
  zeilen.forEach((zl, zi) => {
    let f = (platz - zl.fest) / zl.frei; if (zi === zeilen.length - 1 && f > 1.35) f = Math.min(f, 1.25); let x = LINKS;
    for (const m of zl.m) { m.x = x; m.nx = x + m.vor; const bb = m.b * f; for (const c of m.cs) c.ax = m.nx + (c.x) * f; m.r = m.nx + bb; x = m.r; }
    const ende = x;
    /* Halsrichtung, Balken und Platzbedarf je System */
    const hoch = Array(N).fill(-14), tief = Array(N).fill(54), verse = Array(N).fill(0);
    for (const m of zl.m) m.y.forEach((q, si) => {
      const [bz, bw] = m.t.zeit, schlag = bw === 8 && bz % 3 === 0 ? 1440 : bw === 2 ? 1920 : 960, stimmen = {};
      for (const e of q.evs) { (stimmen[e.vi] ||= []).push(e); e.ax = m.cs.find(c => c.t === e.zeit)?.ax ?? m.nx; if (e.noten?.length) for (const n of e.noten) { hoch[si] = Math.min(hoch[si], 40 - n.p * 5 - 8); tief[si] = Math.max(tief[si], 40 - n.p * 5 + 8); } if (q.mehr && !e.e.leer && !e.noten.length && !e.vi) hoch[si] = Math.min(hoch[si], ...q.evs.filter(b => b.vi && b.zeit <= e.zeit && b.zeit + b.d > e.zeit).flatMap(b => (b.noten || []).map(n => 12 - n.p * 5))); if (e.e.t) verse[si] = Math.max(verse[si], e.e.t.length); if (e.e.fe) hoch[si] = Math.min(hoch[si], -26); }
      q.balken = [];
      for (const v of Object.values(stimmen)) { let g = []; const zu = () => { if (g.length > 1) q.balken.push(g); g = []; }; for (const e of v) { if (e.e.leer || !e.noten.length || e.e.typ < 3 || (g.length && Math.floor(g[0].zeit / schlag) !== Math.floor(e.zeit / schlag))) zu(); if (!e.e.leer && e.noten.length && e.e.typ > 2) g.push(e); } zu(); }
      const richtung = es => { if (q.mehr) return es[0].vi === 0; const p = es.flatMap(e => e.noten.map(n => n.p)); return Math.max(...p) - 4 < 4 - Math.min(...p) || (Math.max(...p) - 4 === 4 - Math.min(...p) && p.reduce((a, b) => a + b, 0) / p.length < 4); };
      for (const e of q.evs) if (e.noten?.length && e.e.typ) { e.auf = richtung([e]); } for (const g of q.balken) { const a = richtung(g); g.forEach(e => { e.auf = a; e.balken = g; }); }
      for (const e of q.evs) if (e.noten?.length && e.e.typ) { const oben = 40 - e.noten.at(-1).p * 5, unten = 40 - e.noten[0].p * 5; e.hx = e.ax + e.rueck + (e.auf ? KOPF - .6 : .6); const lang = e.e.typ > 4 ? 42 : 35; e.hy = e.auf ? Math.min(oben - lang, e.balken ? 99 : 20) : Math.max(unten + lang, e.balken ? -99 : 20); }
      for (const g of q.balken) {
        const a = g[0], b = g.at(-1), auf = a.auf, v = auf ? -1 : 1; let dy = Math.max(-9, Math.min(9, (b.hy - a.hy) * .6)), y1 = a.hy; const lin = e => y1 + dy * (e.hx - a.hx) / ((b.hx - a.hx) || 1), viel = Math.max(...g.map(e => e.e.typ)) - 3;
        const not = Math.max(...g.map(e => { const nah = auf ? 40 - e.noten.at(-1).p * 5 : 40 - e.noten[0].p * 5; return 27 + viel * 7 - v * (lin(e) - nah); })); if (not > 0) y1 += v * not; g.forEach(e => e.hy = lin(e));
      }
      for (const e of q.evs) if (e.hy !== undefined) { hoch[si] = Math.min(hoch[si], e.hy - 4); tief[si] = Math.max(tief[si], e.hy + 4); }
    });
    const klammer = zl.m.some(m => m.t.volta); if (klammer) hoch[0] -= 20; const zeigNamen = namen && zi === 0 && s.teile.length > 1; if (zeigNamen) sys.forEach((q, i) => { if (!q.k) hoch[i] -= 17; });
    const oben = []; let y = y0; for (let i = 0; i < N; i++) { y += -hoch[i]; oben[i] = y; const innen = sys[i + 1]?.teil === sys[i].teil; y += Math.max(innen ? 56 : 48, tief[i]) + (verse[i] ? 8 + verse[i] * 16 : 0) + (i < N - 1 ? 8 : 0); }
    const h0 = y - y0; if (y > SEITE && zi) { const d = 6 - y0; y0 = 6; for (let i = 0; i < N; i++) oben[i] += d; y += d; bogen.push(o); o = ''; blattNr++; void h0; }
    const yEnde = y; let g = '';
    /* Spielstand liegt hinter den Noten, die Trefferflächen auch */
    g += `<rect class="lauf" data-z="${zi}" x="${LINKS}" y="${r(y0)}" width="${r(ende - LINKS)}" height="${r(yEnde - y0)}"/>`;
    for (const m of zl.m) g += `<rect class="takt${schief(s, m.mi) ? ' schief' : ''}" data-t="${m.mi}" x="${r(m.x)}" y="${r(y0)}" width="${r(m.r - m.x)}" height="${r(yEnde - y0)}"/>`;
    /* Linien, Taktstriche, Schlüssel */
    let linien = ''; oben.forEach(t => { for (let k = 0; k < 5; k++) linien += `M${LINKS} ${r(t + k * 10)}H${r(ende)}`; }); if (N > 1) linien += `M${LINKS} ${r(oben[0])}V${r(oben[N - 1] + 40)}`; g += `<path class="li" d="${linien}"/>`;
    let striche = '', dick = ''; const jeTeil = s.teile.map((t, i) => { const a = sys.findIndex(q => q.teil === i); return [oben[a], oben[a + t.sys - 1] + 40]; });
    s.teile.forEach((t, i) => { if (t.sys > 1) { const [a, b] = jeTeil[i], h = b - a, x = LINKS - 3; g += `<path class="fest" d="M${x} ${r(a)}C${x - 14} ${r(a + h * .22)} ${x + 3} ${r(a + h * .36)} ${x - 9} ${r(a + h / 2)}C${x + 3} ${r(a + h * .64)} ${x - 14} ${r(a + h * .78)} ${x} ${r(b)}C${x - 9} ${r(a + h * .8)} ${x + 7} ${r(a + h * .64)} ${x - 9} ${r(a + h / 2)}C${x + 7} ${r(a + h * .36)} ${x - 9} ${r(a + h * .2)} ${x} ${r(a)}Z"/>`; } });
    for (const m of zl.m) {
      const schluss = m.mi === s.takte.length - 1, punkte = x => oben.map(t => `<circle cx="${r(x)}" cy="${r(t + 15)}" r="2"/><circle cx="${r(x)}" cy="${r(t + 25)}" r="2"/>`).join('');
      for (const [a, b] of jeTeil) { if (m.t.zu || schluss) { striche += `M${r(m.r - 6.5)} ${r(a)}V${r(b)}`; dick += `M${r(m.r - 2)} ${r(a)}V${r(b)}`; } else striche += `M${r(m.r)} ${r(a)}V${r(b)}`; if (m.t.auf) { dick += `M${r(m.nx - 11)} ${r(a)}V${r(b)}`; striche += `M${r(m.nx - 6.5)} ${r(a)}V${r(b)}`; } }
      if (m.t.zu) g += punkte(m.r - 11); if (m.t.auf) g += punkte(m.nx - 2);
      let vx = m.x; const anfang = m === zl.m[0];
      oben.forEach((t, si) => {
        const sch = m.t.sys[si].schl; let x = vx + 5; if (anfang || m.schlNeu) { const n = sch[0]; g += zeig(n, x + (n === 'F' ? -3 : n === 'G' ? -6 : 0), t + 39 + (sch === 'C4' ? -10 : 0)); if (sch === 'G8') g += `<text class="g8" x="${r(x + 8.5)}" y="${r(t + 66)}">8</text>`; x += anfang ? 28 : 26; }
        if (anfang || m.tonNeu) { const f = m.t.tonart, alt = !anfang && !f ? s.takte[m.mi - 1].tonart : 0, n = f || alt; for (let k = 0; k < Math.abs(n); k++) { const q = (n > 0 ? KREUZ : BE)[k] + SCHUB[sch] + (sch === 'C4' && n > 0 && KREUZ[k] > 7 ? -7 : 0), py = t + 40 - q * 5; const z = alt ? 'n' : n > 0 ? 'x' : 'b'; g += zeig(z, x - 1.5, py + HV[z], VS); x += 9.5; } if (n) x += 5; }
        if (m.zeitNeu) g += `<text class="zs" x="${r(x + 8)}" y="${r(t + 19.4)}">${m.t.zeit[0]}</text><text class="zs" x="${r(x + 8)}" y="${r(t + 39.4)}">${m.t.zeit[1]}</text>`;
        if (zeigNamen && anfang && !sys[si].k) g += `<text class="nm" x="${LINKS + 1}" y="${r(t + hoch[si] + 12)}">${esc(s.teile[sys[si].teil].name)}</text>`;
      });
      if (m.t.volta) { const v = s.takte[m.mi - 1], n = s.takte[m.mi + 1], neu = String(v?.volta) !== String(m.t.volta), aus = String(n?.volta) !== String(m.t.volta), y = oben[0] + hoch[0] + (zeigNamen ? 20 : 4); g += `<path class="st" d="M${r(m.x + 2)} ${neu ? r(y + 12) + 'V' + r(y) : r(y)}H${r(m.r - 2)}${aus ? 'V' + r(y + 12) : ''}"/>`; if (neu) g += `<text class="nm" x="${r(m.x + 7)}" y="${r(y + 13)}">${m.t.volta.join(', ')}.</text>`; }
      if (!anfang || m.mi) if (anfang) g += `<text class="nr" x="${LINKS + (N > 1 ? 1 : 0)}" y="${r(oben[0] - 6 + Math.min(0, (hoch[0] + 22) * .0))}">${m.mi + 1}</text>`;
      /* Noten */
      m.y.forEach((q, si) => {
        const t = oben[si]; for (const e of q.evs) {
          const id = [m.mi, si, e.vi, e.ei].join('.'); if (e.e.leer) { if (e.e.ganz) g += `<g class="n p" data-e="${id}">${zeig('r0', (m.nx + m.r) / 2 - 9, t + 39)}</g>`; continue; }
          let h = `<g class="n${e.noten.length ? '' : ' p'}" data-e="${id}">`;
          if (!e.noten.length) { const nb = q.mehr && q.evs.filter(b => b.vi !== e.vi && b.noten?.length && b.zeit <= e.zeit && b.zeit + b.d > e.zeit).flatMap(b => b.noten.map(n => 20 - n.p * 5)), ver = q.mehr ? (e.vi ? Math.max(20, ...nb.map(v => v + 22)) : Math.min(-20, ...nb.map(v => v - 26))) : 0, k = 'r' + Math.min(5, e.e.typ); h += zeig(k, e.ax - (e.e.typ < 2 ? 0 : 1), t + 39 + ver); if (e.e.p) h += `<circle cx="${r(e.ax + 17)}" cy="${r(t + 15 + ver)}" r="2"/>`; }
          else {
            const hx = e.ax + e.rueck, neben = n => q.mehr ? q.evs.filter(b => b !== e && b.zeit === e.zeit && b.noten?.some(o => Math.abs(o.p - n.p) < 3)).map(b => b.ax + b.rueck) : []; let hilf = '';
            for (const n of e.noten) {
              const ny = t + 40 - n.p * 5, nx = hx + (n.quer ? (e.auf === false ? -KOPF : KOPF) : 0) * .95; for (let k = -2; k >= n.p; k -= 2) hilf += `M${r(nx - 4)} ${t + 40 - k * 5}h20.3`; for (let k = 10; k <= n.p; k += 2) hilf += `M${r(nx - 4)} ${t + 40 - k * 5}h20.3`;
              h += zeig(e.e.typ === 0 ? 'ganz' : e.e.typ === 1 ? 'hohl' : 'voll', nx - 1.8 - (e.e.typ ? 0 : 1.5), ny + 4.67); if (n.vz) h += zeig(n.vz, hx - VB[n.vz] - 3.5 - n.vs * 9.5, ny + HV[n.vz], VS);
              for (let k = 0; k < (e.e.p || 0); k++) h += `<circle cx="${r(Math.max(hx, ...neben(n)) + KOPF + 5 + k * 5 + (e.noten.some(q => q.quer) && e.auf !== false ? KOPF : 0))}" cy="${r(ny - (n.p % 2 ? 0 : 5))}" r="1.9"/>`;
              /* Haltebögen */
              const bk = si + ':' + e.vi + ':' + (n.p + q.ref), von = bogenOffen.get(bk), unten = q.mehr ? e.vi > 0 : e.auf !== false, vz = unten ? 1 : -1; if (von) { const ze = von.zi === zi, x1 = ze ? von.x : LINKS + schluesselBreit, x2 = nx - 1, yy = ny + vz * 7, w = Math.min(9, 3 + (x2 - x1) * .1) * vz; g += `<path class="fest" d="M${r(x1)} ${r(yy)}Q${r((x1 + x2) / 2)} ${r(yy + w * 1.5)} ${r(x2)} ${r(yy)}Q${r((x1 + x2) / 2)} ${r(yy + w * 1.5 + vz * 2.4)} ${r(x1)} ${r(yy)}Z"/>`; bogenOffen.delete(bk); }
              if (n.geb) { bogenOffen.set(bk, { x: nx + KOPF + 1, zi, vz }); const folgt = zl.m.at(-1) === m && e.zeit + e.d >= m.L - 2; if (folgt) { const yy = ny + vz * 7; g += `<path class="st" d="M${r(nx + KOPF + 1)} ${r(yy)}Q${r((nx + KOPF + m.r) / 2)} ${r(yy + vz * 6)} ${r(m.r - 1)} ${r(yy + vz * 3)}"/>`; } }
            }
            if (hilf) h += `<path class="li" d="${hilf}"/>`;
            if (e.e.typ) { const nah = t + 40 - (e.auf ? e.noten[0].p : e.noten.at(-1).p) * 5; h += `<path class="hals" d="M${r(e.hx)} ${r(nah + (e.auf ? -1 : 1))}V${r(t + e.hy)}"/>`; if (!e.balken && e.e.typ > 2) { const k = 'f' + Math.min(5, e.e.typ); h += `<use href="#z-${k}" transform="translate(${r(e.hx - .6)},${r(t + e.hy + (e.auf ? 39.3 : -39.3))})${e.auf ? '' : ' scale(1,-1)'}"/>`; } }
            if (e.e.st) h += `<circle cx="${r(hx + KOPF / 2)}" cy="${r(e.auf === false ? t + 40 - e.noten.at(-1).p * 5 - 10 : t + 40 - e.noten[0].p * 5 + 10)}" r="1.9"/>`; if (e.e.fe) h += zeig('fermate', hx + KOPF / 2 - 14, t + Math.min(-4, e.auf ? e.hy - 2 : -4) + 6);
            if (e.e.t) e.e.t.forEach((w, k) => { if (w) h += `<text class="tx" x="${r(hx + KOPF / 2)}" y="${r(t + Math.max(sys[si + 1]?.teil === sys[si].teil ? 52 : 48, tief[si]) + 9 + k * 16)}">${esc(w)}${e.e.tr ? '-' : ''}</text>`; });
          }
          g += h + '</g>'; wo.set(id, { x: e.ax, y: t });
        }
        for (const b of q.balken) {
          const a = b[0], v = a.auf ? 1 : -1, pfad = (x1, y1, x2, y2) => `M${r(x1)} ${r(y1)}L${r(x2)} ${r(y2)}v${4.8 * v}L${r(x1)} ${r(y1 + 4.8 * v)}Z`; let d = pfad(a.hx - .6, t + a.hy, b.at(-1).hx + .6, t + b.at(-1).hy);
          for (let st = 1; st < 4; st++) for (let i = 0; i < b.length; i++) { if (b[i].e.typ < 3 + st) continue; let j = i; while (j + 1 < b.length && b[j + 1].e.typ >= 3 + st) j++; const yy = st * 7.4 * v; if (j > i) d += pfad(b[i].hx - .6, t + b[i].hy + yy, b[j].hx + .6, t + b[j].hy + yy); else { const n = b[i + 1] || b[i - 1], re = b[i + 1] && !(i && b[i].zeit % 960), x2 = b[i].hx + (re ? 8 : -8), st2 = (n.hy - b[i].hy) / (n.hx - b[i].hx); d += pfad(b[i].hx, t + b[i].hy + yy, x2, t + b[i].hy + yy + st2 * (x2 - b[i].hx)); } i = j; }
          g += `<path class="fest" d="${d}"/>`;
        }
        /* Triolen */
        const st = {}; for (const e of q.evs) if (!e.e.leer) (st[e.vi] ||= []).push(e); for (const v of Object.values(st)) for (let i = 0; i < v.length; i++) if (v[i].e.tu) { const zahl = v[i].e.tu[0], nenn = 3840 >> v[i].e.typ; let j = i, sum = 0; while (j < v.length && v[j].e.tu?.[0] === zahl) { sum += v[j].d; j++; if (sum >= nenn * v[i].e.tu[1] - 3) break; } const a = v[i], b = v[j - 1], x = (a.ax + b.ax + KOPF) / 2, ya = [a, b].map(e => e.hy ?? 0), y = a.auf === false ? Math.max(...ya, 44) + 13 : Math.min(...ya, -4) - 4; g += `<text class="tr" x="${r(x)}" y="${r(t + y)}">${zahl}</text>`; i = j - 1; }
      });
      orte[m.mi] = { seite: blattNr, y0, y1: yEnde, zeile: zi, x: m.x, r: m.r, L: m.L, sp: [...m.cs.map(c => [c.t, c.ax]), [m.L, m.r]] };
    }
    g += `<path class="st" d="${striche}"/><path class="di" d="${dick}"/>`; o += `<g>${g}</g>`; zl.y = y0; zl.h = yEnde - y0; y0 = yEnde + 16;
  });
  bogen.push(o); if (SEITE < Infinity) return { bogen, orte };
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r(B)} ${r(y0)}" width="${breite}" height="${r(y0 * zoom)}" role="img" aria-label="Noten"><defs>${UMRISSE}</defs>${o}</svg>`, orte, zeilen: zeilen.map(z => ({ y: z.y * zoom, h: z.h * zoom, x: LINKS })), zoom };
}
/* x-Stelle eines Zeitpunkts in einem Takt */
export function stelleX(ort, t) { const s = ort.sp; if (t <= s[0][0]) return ort.x + (s[0][1] - ort.x) * 1; for (let i = 1; i < s.length; i++) if (t <= s[i][0]) { const [a, xa] = s[i - 1], [b, xb] = s[i]; return xa + (xb - xa) * (t - a) / ((b - a) || 1); } return ort.r; }
