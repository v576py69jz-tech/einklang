/* Bögen, Betonungen, Fermaten und Taktstriche vom Blatt an die Noten hängen, zu denen sie gedruckt sind.
   Am Ereignis steht danach: fe (1 Fermate darüber, 2 darunter, 3 beides), st Staccato, te Tenuto, ak Akzent, ma Marcato, as (1 darüber, 2 darunter),
   ba [[Nummer, Seite]] Bogen fängt an, bz [Nummer] Bogen hört auf. Seite: 1 oben, 2 unten. */
import { midi, dauer, laenge, soll } from './noten.js';
const ART = { stacc: 'st', stacciss: 'st', ten: 'te', acc: 'ak', 'acc-soft': 'ak', marc: 'ma' };
/* seiten: [{ f, staves: [{ x0, x1, y0, y1, sp, system }], zeichen }], alles in Bildpunkten, f rechnet in Blatteinheiten um */
export function zeichenAn(s, seiten) {
  const je = new Map(); let nr = 0;
  s.takte.forEach((t, ti) => t.sys.forEach((y, si) => y.st.forEach((v, vi) => { let z = 0; v.forEach((e, ei) => { const b = e.b?.filter(Boolean); if (b?.length) { delete e.fe; delete e.st; const k = b[0][0] + ':' + b[0][5]; if (!je.has(k)) je.set(k, []); const xs = b.map(q => q[1] + q[3] / 2).sort((a, c) => a - c); je.get(k).push({ e, vi, si, ti, ei, v, z, x: xs[xs.length >> 1], l: Math.min(...b.map(q => q[1])), r: Math.max(...b.map(q => q[1] + q[3])), o: Math.min(...b.map(q => q[2])), u: Math.max(...b.map(q => q[2] + q[4])), note: !!e.n?.length }); } z += dauer(e); }); })));
  for (const l of je.values()) l.sort((a, b) => a.x - b.x); const letzte = new Map();
  seiten.forEach((p, pi) => {
    if (!p.zeichen) return; const { f, staves } = p, offen = [];
    const platz = k => staves.filter((q, i) => q.system === staves[k].system && staves[i].y0 < staves[k].y0).length;
    /* Wer steht an dieser Stelle? Bei zwei Stimmen gehört, was oben steht, der oberen und was unten steht, der unteren. */
    const nimm = (l, x, sp, seite, weit) => { const nah = l.filter(q => Math.abs(q.x - x) <= weit * sp); if (!nah.length) return null; const m = nah.reduce((a, b) => Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a), da = nah.filter(q => q.z === m.z && q.ti === m.ti || Math.abs(q.x - m.x) < 1.7 * sp); return da.reduce((a, b) => (seite === 1 ? b.vi < a.vi : b.vi > a.vi) ? b : a); };
    for (const m of p.zeichen.marken) {
      if (m.art === 'takt') { const x = (m.box[0] + m.box[2]) / 2 * f, t = s.takte.find(t => t.feld?.seite === pi && t.feld.zeile === staves[m.staff].system && x > t.feld.x0 - 3 && x < t.feld.x1); if (t && t.zeit[0] / t.zeit[1] === 1) { for (let k = s.takte.indexOf(t), alt = String(t.zeit); k < s.takte.length && String(s.takte[k].zeit) === alt; k++) { s.takte[k].zz = m.w; s.takte[k].zeit = m.w === 'zs' ? [2, 2] : [4, 4]; } } continue; }
      const l = je.get(pi + ':' + m.staff); if (!l) continue; const sp = staves[m.staff].sp * f, x = (m.box[0] + m.box[2]) / 2 * f, y = (m.box[1] + m.box[3]) / 2 * f;
      if (m.art === 'fermate') { const q = nimm(l.filter(q => q.note), x, sp, m.seite, 1.9) || nimm(l, x, sp, m.seite, 2.4); if (q) q.e.fe = (q.e.fe || 0) | m.seite; continue; }
      const a = ART[m.art]; if (!a) continue; const noten = l.filter(q => q.note), nah = noten.filter(q => Math.abs(q.x - x) < 1.5 * sp); if (!nah.length) continue; const oben = y < Math.min(...nah.map(q => q.o + sp * .3)), unten = y > Math.max(...nah.map(q => q.u - sp * .3)), q = oben || unten ? nimm(noten, x, sp, oben ? 1 : 2, 1.5) : nah.reduce((a, b) => Math.min(Math.abs(b.o - y), Math.abs(b.u - y)) < Math.min(Math.abs(a.o - y), Math.abs(a.u - y)) ? b : a); q.e[a] = 1; q.e.as = y < (q.o + q.u) / 2 ? 1 : 2;
    }
    /* Bögen */
    for (const c of p.zeichen.kurven) {
      const l = je.get(pi + ':' + c.staff)?.filter(q => q.note); if (!l?.length || c.halte) continue; const S = staves[c.staff], sp = S.sp * f, x0 = c.box[0] * f, x1 = c.box[2] * f, ym = (c.box[1] + c.box[3]) / 2 * f, drin = l.filter(q => q.x > x0 - sp && q.x < x1 + sp), mitte = drin.length ? drin.reduce((a, q) => a + (q.o + q.u) / 2, 0) / drin.length : (S.y0 + S.y1) / 2 * f, seite = (c.form && c.form.tief > .3 * S.sp ? c.form.auf : ym < mitte) ? 1 : 2;
      const zwei = l.some(q => q.vi > 0 && q.x > x0 - 2 * sp && q.x < x1 + 2 * sp), vi = zwei ? (seite === 1 ? 0 : 1) : null, kand = l.filter(q => vi === null || q.vi === vi || !l.some(o => o.vi === vi && (Math.abs(o.x - q.x) < 1.5 * sp || o.ti === q.ti && Math.abs(o.z - q.z) < 3))), ye = q => seite === 1 ? q.o : q.u, y0 = (c.form?.y0 ?? c.box[seite === 1 ? 3 : 1]) * f, y1 = (c.form?.y1 ?? c.box[seite === 1 ? 3 : 1]) * f;
      const wahl = (x, y, vor) => { let b = null, k = 1e9; for (const q of kand) { const d = (x - q.x) / sp, w = Math.abs(d) + (vor ? (d < -.9 ? 1.2 : 0) : (d > .9 ? 1.2 : 0)) + .22 * Math.abs(y - ye(q)) / sp; if (Math.abs(d) < 2.7 && w < k) { k = w; b = q; } } return b; };
      const erst = kand[0], letzt = kand.at(-1), rein = x0 < erst.x - (x1 < erst.x + 2.6 * sp ? .9 : 1.45) * sp, raus = x1 > letzt.x + 1.6 * sp && x1 > (S.x1 - 3.6 * S.sp) * f, a = rein ? null : wahl(x0, y0, true), z = raus ? null : wahl(x1, y1, false);
      if (!rein && !a || !raus && !z || a && a === z) continue; if (rein && raus) continue; offen.push({ staff: c.staff, si: erst.si, sys: S.system, seite, a, z, ym });
    }
    const verbinde = (a, z, seite) => {
      /* Zwei gleiche Töne direkt hintereinander: Das ist ein Haltebogen */
      if ([...a.e.n, ...z.e.n].every(n => midi(n) === midi(a.e.n[0])) && a.vi === z.vi && (a.ti === z.ti && a.v.slice(a.ei + 1, z.ei).every(e => !e.n?.length && e.leer) || z.ti === a.ti + 1 && a.v.slice(a.ei + 1).every(e => !e.n?.length && e.leer) && !z.v.slice(0, z.ei).some(e => e.n?.length || !e.leer))) { for (const n of a.e.n) n[3] = 1; return; }
      if (a.ti > z.ti || a.ti === z.ti && a.z >= z.z) return; const n = ++nr; (a.e.ba ||= []).push([n, seite]); (z.e.bz ||= []).push(n);
    };
    for (const o of offen) if (o.a && o.z) verbinde(o.a, o.z, o.seite);
    /* Über den Zeilenwechsel: Enden am Rand und Anfänge der nächsten Zeile zusammenbringen, auch über die Seite */
    const systeme = [...new Set(staves.map(q => q.system))].sort((a, b) => a - b); for (const y of systeme) {
      const hier = offen.filter(o => o.sys === y), erste = k => je.get(pi + ':' + k)?.filter(q => q.note) || [];
      for (const [k, st] of staves.entries()) { if (st.system !== y) continue; const pl = platz(k), vorher = letzte.get(pl); if (vorher) for (const seite of [1, 2]) {
        const l = erste(k), ein = hier.filter(o => o.staff === k && !o.a && o.z && o.seite === seite), aus = vorher.aus.filter(o => o.seite === seite), n = Math.max(ein.length, aus.length); for (let i = 0; i < n; i++) {
          let a = aus[i]?.a, z = ein[i]?.z; if (!z && a) { const q = l.filter(q => q.x < (l[0]?.x ?? 0) + st.sp * f * 1.7); z = q.find(o => o.vi === a.vi) || q[0]; } if (!a && z) { const r = vorher.rand.find(r => r.oben === (seite === 1)); if (r) a = nimm(vorher.noten, r.x * vorher.f, vorher.sp, seite, 2.6); a ||= [...vorher.noten].reverse().find(o => o.vi === z.vi && o.e.n.length === 1 && z.e.n.length === 1 && midi(o.e.n[0]) === midi(z.e.n[0]) && o.x > vorher.noten.at(-1).x - 3 * vorher.sp); }
          if (a && z) verbinde(a, z, seite); } }
        letzte.set(pl, { aus: hier.filter(o => o.staff === k && o.a && !o.z), rand: p.zeichen.rand.filter(r => r.staff === k), noten: erste(k), f, sp: st.sp * f }); }
    }
  });
  return nr;
}
/* Doppelstriche und Schlussstriche genau dort, wo sie gedruckt sind. takte: die Felder der Takte in Blatteinheiten */
export function stricheAnTakte(s, seiten) {
  let gelesen = false; for (const t of s.takte) { if (!t.feld) continue; const p = seiten[t.feld.seite], sp = p.staves[0].sp * p.f, l = p.zeichen?.striche.filter(q => p.staves[q.staff].system === t.feld.zeile && Math.abs((q.box[0] + q.box[2]) / 2 * p.f - t.feld.x1) < 1.6 * sp); if (!l?.length) continue; gelesen = true; if (laenge(t) < soll(t) - 3) t.rand = 1; const z = {}; for (const q of l) z[q.art] = (z[q.art] || 0) + q.p; const art = Object.entries(z).sort((a, b) => b[1] - a[1])[0][0]; if (art !== 'single' && !/repeat/.test(art)) t.strich = art; } if (gelesen) s.genau = 1;
}
