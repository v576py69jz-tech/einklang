/* Kleine Hilfen am Bild für alles, was über den Noten steht: Bruchstriche in Akkorden, übersehene Zeichen, Rahmen um Worte, gestrichelte Linien. Alles in Bildpunkten. */
export function tinte({ data, width: B, height: H }) {
  const dunkel = (x, y) => { if (x < 0 || y < 0 || x >= B || y >= H) return false; const i = (y * B + x) * 4; return data[i] + data[i + 1] + data[i + 2] < 420; };
  const anteil = (x0, y0, x1, y1) => { let n = 0, d = 0; for (let y = Math.round(y0); y < y1; y++) for (let x = Math.round(x0); x < x1; x++) { n++; if (dunkel(x, y)) d++; } return n ? d / n : 0; };
  /* Enger Rahmen um alles Dunkle in einem Bereich */
  const eng = (x0, y0, x1, y1) => { let l = 1e9, r = -1, o = 1e9, u = -1; for (let y = Math.round(y0); y < y1; y++) for (let x = Math.round(x0); x < x1; x++) if (dunkel(x, y)) { if (x < l) l = x; if (x > r) r = x; if (y < o) o = y; if (y > u) u = y; } return r < 0 ? null : [l, o, r + 1, u + 1]; };
  /* Helle Flecken, die ringsum von Schwarz eingeschlossen sind: ein o hat einen, ein ø zwei */
  const loecher = (x0, y0, x1, y1) => { const a = Math.round(x0), o = Math.round(y0), b = Math.round(x1) - a, h = Math.round(y1) - o, da = new Uint8Array(b * h); let n = 0; for (let s = 0; s < b * h; s++) { if (da[s] || dunkel(a + s % b, o + (s / b | 0))) continue; const st = [s]; da[s] = 1; let k = 0, rand = false; while (st.length) { const q = st.pop(), x = q % b, y = q / b | 0; k++; if (!x || !y || x === b - 1 || y === h - 1) rand = true; for (const [u, v] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) { if (u < 0 || v < 0 || u >= b || v >= h) continue; const w = v * b + u; if (!da[w] && !dunkel(a + u, o + v)) { da[w] = 1; st.push(w); } } } if (!rand && k > 5) n++; } return n; };
  return { dunkel, anteil, eng, loecher,
    /* Eckige Klammern vor den Systemen: ein dicker senkrechter Balken links vom Anfangsstrich. l: [{ x0, y0, y1, sp }] von oben nach unten. Zurück kommen [von, bis]. */
    klammern(l, genug = .9) {
      const balken = (x, sp, a, b) => { let da = 0; for (let q = x - 2.4 * sp; q < x - .3 * sp; q++) { let n = 0, g = 0; for (let y = a; y < b; y += 1) { g++; if (dunkel(Math.round(q), Math.round(y))) n++; } if (n > g * genug) { if (++da >= sp * (genug < .9 ? .2 : .28)) return true; } else da = 0; } return false; };
      /* Weite Lücken in Stücken prüfen, falls das Blatt etwas schief liegt */
      const lang = (x, sp, a, b) => { for (let y = a; y < b; y += sp * 3) if (!balken(x, sp, y, Math.min(b, y + sp * 3))) return false; return true; }, aus = []; let an = null;
      l.forEach((s, k) => { if (!lang(s.x0, s.sp, s.y0 + s.sp * .2, s.y1 - s.sp * .2)) { an = null; return; } if (an && lang(s.x0, s.sp, l[k - 1].y1, s.y0)) an[1] = k; else aus.push(an = [k, k]); }); return aus; },
    /* Läuft der Taktstrich von einem Notensystem bis zum nächsten durch? l wie oben, xe: Orte der Taktstriche */
    durchgezogen(l, xe) { return l.slice(1).map((u, k) => { const o = l[k], sp = o.sp; let ja = 0; for (const x of xe) { let da = false; for (let q = Math.round(x - .7 * sp); q <= x + .5 * sp && !da; q++) { let n = 0, g = 0; for (let y = o.y1 + .4 * sp; y < u.y0 - .4 * sp; y++) { g++; if (dunkel(q, Math.round(y))) n++; } da = g > 2 && n > g * .9; } if (da) ja++; } return +(ja > xe.length * .5); }); },
    /* Waagerechte Striche mit Schrift darüber und darunter: Akkord über Basston */
    brueche(x0, y0, x1, y1, sp) {
      const aus = []; for (let y = Math.round(y0 + 2 * sp); y < y1 - 1.2 * sp; y++) for (let x = Math.round(x0); x < x1; x++) {
        if (!dunkel(x, y) || dunkel(x - 1, y)) continue; let e = x; while (e < x1 && dunkel(e, y) || dunkel(e + 1, y)) e++; const b = e - x, von = x; x = e; if (b < sp * 1.05 || b > sp * 5.6 || anteil(von, y - 1, e, y) > .96) continue;
        let d = 0; while (d < sp * .4 && [.2, .5, .8].filter(q => dunkel(Math.round(von + b * q), y + d)).length > 1) d++; if (d >= sp * .32) continue;
        if (anteil(von, y - sp * .3, e, y - sp * .08) > .66 || anteil(von, y + d + sp * .06, e, y + d + sp * .28) > .5) continue; if (dunkel(von - Math.round(sp * .25), y) || dunkel(e + Math.round(sp * .25), y)) continue;
        const o = eng(von - sp * .3, y - sp * 2.7, e + sp * .3, y - sp * .06), u = eng(von - sp * .3, y + d + sp * .06, e + sp * .5, y + d + sp * 2.6); if (!o || !u || o[3] - o[1] < sp * .9 || u[3] - u[1] < sp * .9 || o[2] - o[0] < sp * .5 || u[2] - u[0] < sp * .5) continue;
        aus.push({ x0: von, x1: e, y, d, o, u }); }
      /* Teile von Buchstaben sind kürzer als der Bruchstrich daneben */
      return aus.sort((a, b) => b.x1 - b.x0 - a.x1 + a.x0).filter((q, i, l) => !l.slice(0, i).some(o => Math.abs(o.y - q.y) < sp * 2.4 && o.x0 < q.x1 + 2 && o.x1 > q.x0 - 2)); },
    /* Schriftzeichen in einer Zeile, die nirgends dazugehören. belegt: Kästen, die schon gelesen sind */
    reste(x0, y0, x1, y1, sp, belegt) {
      const aus = []; let an = -1, leer = 0; const zu = e => { if (an < 0) return; const k = eng(an, y0, e, y1); an = -1; if (k && k[2] - k[0] > sp * .5 && k[2] - k[0] < sp * 7 && k[3] - k[1] > sp * .9) aus.push(k); };
      for (let x = Math.round(x0); x < x1; x++) { const besetzt = belegt.some(k => x >= k[0] && x <= k[2]); let da = false; if (!besetzt) for (let y = Math.round(y0); y < y1 && !da; y++) da = dunkel(x, y); if (da) { if (an < 0) an = x; leer = 0; } else if (an >= 0 && (++leer > sp * .85 || besetzt)) { zu(x - leer + 1); leer = 0; } } zu(Math.round(x1)); return aus; },
    /* Kleine hochgestellte Zeichen am Ende, etwa die 9 in Ebm9: alles, was deutlich über der Grundlinie des ersten Buchstabens endet */
    hochgestellt(k) {
      let e = eng(...k); if (!e) return null; { /* Der Kasten ist oft zu schmal: nach rechts weiter, solange die Lücke klein bleibt */ const h0 = e[3] - e[1]; let bis = e[2], leer = 0; for (let x = e[2]; x < e[2] + h0 * 1.7 && leer < h0 * .32; x++) { let da = false; for (let y = e[1] - Math.round(h0 * .12); y < e[3] && !da; y++) da = dunkel(x, y); if (da) { bis = x + 1; leer = 0; } else leer++; } e = eng(e[0], e[1] - h0 * .12, bis, e[3]); } const teile = []; let an = -1; for (let x = e[0]; x <= e[2]; x++) { let da = false; for (let y = e[1]; y < e[3] && !da && x < e[2]; y++) da = dunkel(x, y); if (da && an < 0) an = x; else if (!da && an >= 0) { teile.push(eng(an, e[1], x, e[3])); an = -1; } }
      const g = teile.filter(Boolean); if (g.length < 2) return null; const grund = g[0][3], h = grund - g[0][1]; let j = g.length; while (j > 1 && g[j - 1][3] < grund - h * .2) j--; if (j === g.length) return null; const l = g.slice(j); return { h, k: [l[0][0], Math.min(...l.map(t => t[1])), l.at(-1)[2], Math.max(...l.map(t => t[3]))], n: g.length }; },
    /* Rechteckige Rahmen in der Größe eines Buchstabens: Marken wie [A] */
    kaesten(x0, y0, x1, y1, sp) {
      const aus = []; for (let y = Math.round(y0); y < y1 - 2 * sp; y++) for (let x = Math.round(x0); x < x1; x++) {
        if (!dunkel(x, y) || dunkel(x - 1, y)) continue; let e = x; while (e < x1 && dunkel(e, y)) e++; const b = e - x, von = x; x = e; if (b < sp * 1.9 || b > sp * 6.5) continue; if (anteil(von + 2, y - 3, e - 2, y - 1) > .5) continue; let w = null;
        for (let h = Math.round(sp * 2); h < sp * 5.5; h++) if (dunkel(von + 3, y + h) && dunkel(e - 4, y + h) && anteil(von + 2, y + h, e - 2, y + h + 1) > .96 && anteil(von - 1, y + 2, von + 4, y + h - 2) > .3 && anteil(e - 4, y + 2, e + 1, y + h - 2) > .3) { w = h; } if (!w) continue; let li = 0, re = 0; for (let k = 0; k < w; k++) { if ([-1, 0, 1, 2].some(d => dunkel(von + d, y + k))) li++; if ([-2, -1, 0, 1].some(d => dunkel(e + d, y + k))) re++; } if (Math.min(li, re) < w * .95) continue;
        if (!aus.some(q => Math.abs(q[0] - von) < 6 && Math.abs(q[1] - y) < 8)) aus.push([von, y, e, y + w]); } return aus; },
    /* Steht ein Rahmen um diese Schrift? */
    rahmen([x0, y0, x1, y1], sp) {
      const waag = (y, a, b) => { let n = 0; for (let x = Math.round(a); x < b; x++) if (dunkel(x, y)) n++; return n / (b - a) > .92; }; let o = false, u = false; for (let y = Math.round(y0 - .9 * sp); y < y0 + .8 * sp && !o; y++) o = waag(y, x0 + sp * .2, x1 - sp * .2); for (let y = Math.round(y1 - .8 * sp); y < y1 + .9 * sp && !u; y++) u = waag(y, x0 + sp * .2, x1 - sp * .2); return o && u; },
    /* Strichelt es rechts neben einem Wort weiter, etwa „poco rit. _ _ _“? Gibt das Ende zurück. */
    gestrichelt(x, y0, y1, grenze, sp, vorn = 3.4) {
      let bis = 0, n = 0; for (let y = Math.round(y0); y <= y1; y++) { let ende = x, z = 0, luecke = 0, lauf = 0; for (let q = Math.round(x); q < grenze; q++) { if (dunkel(q, y)) { lauf++; luecke = 0; } else { if (lauf) { if (lauf >= sp * .22 && lauf < sp * 1.6) { let d = 1; const m = q - (lauf >> 1) - 1; while (d < sp && dunkel(m, y - d)) d++; let u = 1; while (u < sp && dunkel(m, y + u)) u++; if (d + u - 1 < sp * .36 && lauf > (d + u - 1) * 1.25) { z++; ende = q; } } else if (lauf >= sp * 1.6) break; lauf = 0; } if (++luecke > sp * (z ? 3.4 : vorn)) break; } } if (z > n) { n = z; bis = ende; } } return n >= 3 || n === 2 && bis > grenze - sp * 7 ? bis : 0; },
  };
}
