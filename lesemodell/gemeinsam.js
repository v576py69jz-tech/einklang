/* Gemeinsame Zeitrechnung für einen Takt über alle Systeme einer Zeile (für Einklang geschrieben).
   Grundsatz des Notensatzes: Was in einer Spalte steht, beginnt zusammen. Und die nächste Spalte beginnt genau dann,
   wenn irgendwo der kürzeste noch klingende Ton endet. So laufen alle Stimmen gleichzeitig und trotzdem jede in ihrem Rhythmus.
   Eingabe: [{ si, staff, x, pos, sp, dur, alt: [[dur, kosten]], dist, rest }], Zeiten in Achtundvierzigsteln eines Viertels. */
const NAH = 1.5, PAAR = 2.45, VIELLEICHT = 2.15, BREIT = 320;
/* Spalten: Ein Kopf ist gut 1,2 Linienabstände breit. Köpfe, die dichter stehen als anderthalb, können nur versetzt sein. */
export function spalten(items) {
  const l = [...items].sort((a, b) => a.x - b.x), aus = []; for (const e of l) { const c = aus.at(-1); if (c && e.x - c.x <= NAH * e.sp && !c.e.some(q => q.staff === e.staff && !q.rest && !e.rest && q.pos === e.pos && e.x - q.x > 1.36 * e.sp)) { c.e.push(e); c.r = e.x; } else aus.push({ x: e.x, r: e.x, e: [e], sp: e.sp }); }
  /* Zwei Stimmen, die sich ausweichen: links nur Hals nach unten, rechts nur nach oben oder umgekehrt. Das ist ein Paar und keine Folge. */
  const hals = (c, k) => new Set(c.e.filter(e => e.staff === k && !e.rest).map(e => e.stem || '?')), stoert = (a, b) => { let paar = false; for (const k of new Set([...a.e, ...b.e].map(e => e.staff))) { const p = hals(a, k), q = hals(b, k); if ([...a.e, ...b.e].some(e => e.staff === k && e.rest) && p.size + q.size) return true; if (!p.size || !q.size) continue; for (const x of p) if (q.has(x) || x === 'both' || q.has('both') || x === '?' || q.has('?')) return true; paar = true; } return !paar; };
  for (let i = 0; i + 1 < aus.length; i++) { const a = aus[i], b = aus[i + 1]; if ((b.x - a.x <= PAAR * a.sp || b.x - a.r <= 1.75 * a.sp && b.x - a.x <= 3.3 * a.sp) && !stoert(a, b)) { a.e.push(...b.e); a.r = b.r; aus.splice(i + 1, 1); } }
  /* Ein einzelner Kopf dicht neben einer Spalte, in der sein System noch fehlt, gehört dazu */
  for (let i = 0; i + 1 < aus.length; i++) { const a = aus[i], b = aus[i + 1]; if (b.x - a.r > 1.75 * a.sp) continue; const ka = new Set(a.e.map(e => e.staff)), kb = new Set(b.e.map(e => e.staff)); if (![...kb].some(k => ka.has(k))) { a.e.push(...b.e); a.r = b.r; aus.splice(i + 1, 1); i--; } }
  return aus;
}
export function zeiten(items, L) {
  const S = spalten(items); if (!S.length) return null; const n = S.length;
  /* Wo das Modell die Spalte vermutet */
  const wert = S.map(s => { const d = s.e.filter(e => e.dist); return t => { if (!d.length) return 0; let v = 0; const b = Math.floor(t / 48), f = t % 48; for (const e of d) v += Math.max(-5, Math.log(Math.max(1e-6, e.dist.beat[b] ?? 1e-6)) + Math.log(Math.max(1e-6, e.dist.frac[f] ?? 1e-6))); return -v / d.length; }; }), ahnung = S.map((_, i) => { let best = null, w = Infinity; for (let t = 0; t < L + 48; t += 4) { const v = wert[i](t); if (v < w) { w = v; best = t; } } return best; });
  let front = [{ t: 0, ends: [], k: 0, vor: null, wahl: 0 }]; const schritte = [];
  for (let i = 0; i < n; i++) {
    const neu = new Map(), s = S[i];
    /* Lesarten der Notenwerte dieser Spalte: wie gelesen, oder eine Note anders (Punkt übersehen, Fähnchen übersehen) */
    const lesart = [[s.e.map(e => e.dur), 0]]; s.e.forEach((e, j) => { for (const [d, k] of e.alt || []) { const v = s.e.map(q => q.dur); v[j] = d; lesart.push([v, k]); } }); if (s.e.length > 1) { const gem = (s.e[0].alt || []).filter(([d]) => s.e.every(q => q.dur === s.e[0].dur && (q.alt || []).some(a => a[0] === d))); for (const [d, k] of gem) lesart.push([s.e.map(() => d), k * 1.25]); }
    for (const z of front) { const kt = wert[i](z.t); for (const [w, [d, kd]] of lesart.entries()) {
      const ends = [...new Set([...z.ends.filter(e => e > z.t), ...d.map(q => z.t + q)])].sort((a, b) => a - b), grund = z.k + kt + kd + (z.t >= L ? 4 : 0) + ends.filter(e => e > L).length * 2.2;
      const geh = (t, k) => { if (t < z.t || t > L + 960) return; const rest = ends.filter(e => e > t), key = t + '|' + rest.join(), alt = neu.get(key), ges = grund + k; if (!alt || ges < alt.k) neu.set(key, { t, ends: rest, k: ges, vor: z, wahl: w }); };
      if (i === n - 1) { const offen = ends.filter(e => e !== L).length, max = ends.at(-1), krumm = max % 48 ? (max % 24 ? 5 : 2.6) : 0; geh(max, offen === 0 ? 0 : (ends.length === 1 && max < L ? 2.4 : 2.4 + 1.4 * offen) + krumm); continue; }
      const abst = S[i + 1].x - s.x, lue = abst / s.sp; if (lue < VIELLEICHT && s.e.length + S[i + 1].e.length < 6) { /* fraglich, ob versetzt oder nacheinander */ const r = ends; const key = z.t + '|' + r.join(), ges = grund - 0 + 1.2 + (lue - NAH) * 5, alt = neu.get(key); if (!alt || ges < alt.k) neu.set(key, { t: z.t, ends: r, k: ges, vor: z, wahl: w }); }
      ends.forEach((e, j) => geh(e, j ? 2.2 * j + .6 : 0)); if (ahnung[i + 1] !== null && ahnung[i + 1] > z.t && !ends.includes(ahnung[i + 1])) geh(ahnung[i + 1], 3.4 + ends.filter(e => e < ahnung[i + 1]).length * 1.2 + (ahnung[i + 1] > ends.at(-1) ? 5.5 : 0));
    } }
    schritte.push(front); front = [...neu.values()].sort((a, b) => a.k - b.k).slice(0, BREIT); if (!front.length) return null;
  }
  const best = front[0], weg = []; for (let z = best; z.vor; z = z.vor) weg.unshift([z.vor.t, z.wahl]); const on = new Map(), dur = new Map();
  S.forEach((s, i) => { const [t, w] = weg[i]; const lesart = [s.e.map(e => e.dur)]; s.e.forEach((e, j) => { for (const [d] of e.alt || []) { const v = s.e.map(q => q.dur); v[j] = d; lesart.push(v); } }); if (s.e.length > 1) { const gem = (s.e[0].alt || []).filter(([d]) => s.e.every(q => q.dur === s.e[0].dur && (q.alt || []).some(a => a[0] === d))); for (const [d] of gem) lesart.push(s.e.map(() => d)); } s.e.forEach((e, j) => { on.set(e.si, t); dur.set(e.si, lesart[w][j]); }); });
  const enden = S.flatMap(s => s.e.map(e => on.get(e.si) + dur.get(e.si))), max = Math.max(...enden); return { on, dur, max, kosten: best.k, schluss: Math.max(...on.values()) };
}
