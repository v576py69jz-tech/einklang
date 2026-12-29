/* Partitur als PDF: dieselben Seiten wie auf dem Bildschirm, als Vektoren und mit eingebetteter Schrift.
   Verstanden wird genau der kleine Teil von SVG, den satz.js erzeugt. */
import { ZEICHEN as Z } from './zeichen.js';
import { MASS } from './schriftmass.js';
import { setze, breit } from './satz.js';
const z = v => String(Math.round(v * 1000) / 1000), attr = (t, n) => t.match(new RegExp(`\\s${n}="([^"]*)"`))?.[1], frei = t => t.replace(/&(amp|lt|gt|quot);/g, (_, n) => ({ amp: '&', lt: '<', gt: '>', quot: '"' })[n]);
const hex = t => [...t].map(c => c.charCodeAt(0).toString(16).padStart(4, '0')).join('').toUpperCase(), text16 = t => `<FEFF${hex(t)}>`;
/* Pfade: M L H V C Z, dazu h und v */
function pfad(d) {
  let x = 0, y = 0, sx = 0, sy = 0, o = ''; for (const m of d.matchAll(/([MLHVCZhv])([^MLHVCZhv]*)/g)) { const a = (m[2].match(/-?(?:\d+\.?\d*|\.\d+)/g) || []).map(Number); switch (m[1]) {
    case 'M': for (let i = 0; i < a.length; i += 2) { x = a[i]; y = a[i + 1]; if (!i) { sx = x; sy = y; } o += `${z(x)} ${z(y)} ${i ? 'l' : 'm'} `; } break; case 'L': for (let i = 0; i < a.length; i += 2) { x = a[i]; y = a[i + 1]; o += `${z(x)} ${z(y)} l `; } break;
    case 'H': for (const v of a) { x = v; o += `${z(x)} ${z(y)} l `; } break; case 'V': for (const v of a) { y = v; o += `${z(x)} ${z(y)} l `; } break; case 'h': for (const v of a) { x += v; o += `${z(x)} ${z(y)} l `; } break; case 'v': for (const v of a) { y += v; o += `${z(x)} ${z(y)} l `; } break;
    case 'C': for (let i = 0; i < a.length; i += 6) { o += a.slice(i, i + 6).map(z).join(' ') + ' c '; x = a[i + 4]; y = a[i + 5]; } break; case 'Z': x = sx; y = sy; o += 'h '; } } return o;
}
function seite(svg, zeichen, schriften) {
  let o = ''; for (const m of svg.matchAll(/<text([^>]*)>([^<]*)<\/text>|<(\/?)(g|use|path|rect)([^>]*?)(\/?)>/g)) {
    if (m[1] !== undefined) { const s = attr(m[1], 'class').split(' ')[1], g = +attr(m[1], 'font-size'), t = frei(m[2]), f = MASS[s], wo = attr(m[1], 'text-anchor'); let x = +attr(m[1], 'x'); if (wo) x -= breit(t, g, s) * (wo === 'end' ? 1 : .5); if (!f.karte) f.karte = new Map([...f.z].map((c, i) => [c, f.g[i]])); let h = ''; if (!schriften.has(s)) schriften.set(s, new Set()); for (const c of t) { const n = f.karte.get(c) ?? 0; schriften.get(s).add(c); h += n.toString(16).padStart(4, '0'); } o += `BT /F${s} 1 Tf ${z(g)} 0 0 ${z(-g)} ${z(x)} ${z(+attr(m[1], 'y'))} Tm <${h}> Tj ET\n`; continue; }
    const [, , , zu, art, a] = m; if (art === 'rect') continue; if (art === 'g') { if (zu) { o += 'Q\n'; continue; } const t = a.match(/translate\(([-\d.]+),([-\d.]+)\)(?:\s*scale\(([-\d.]+)\))?/); o += 'q ' + (t ? `${t[3] || 1} 0 0 ${t[3] || 1} ${t[1]} ${t[2]} cm\n` : '\n'); continue; }
    if (art === 'use') { const k = attr(a, 'href').slice(3), t = a.match(/translate\(([-\d.]+),([-\d.]+)\) scale\(([-\d.]+),([-\d.]+)\)/); zeichen.add(k); o += t ? `q ${t[3]} 0 0 ${t[4]} ${t[1]} ${t[2]} cm /G${k} Do Q\n` : `q 1 0 0 1 ${attr(a, 'x')} ${attr(a, 'y')} cm /G${k} Do Q\n`; continue; }
    const w = attr(a, 'stroke-width'), d = pfad(attr(a, 'd')); o += w ? `${w} w ${d}S\n` : `${d}f\n`;
  } return o;
}
async function presse(b) { try { return [new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()), '/Filter /FlateDecode ']; } catch { return [b, '']; } }
/* s: ein Stück, oder eine Liste [{ s, opt }] für ein ganzes Heft. Dann bekommt jedes Lied ein Lesezeichen. */
export async function alsPDF(s, opt = {}) {
  const H = 1414, B = 595.276, blaetterVon = (s, opt) => { const q = setze(s, { H, ...opt }); return q.seiten.map((b, i) => [b, q.hoehen[i] * B / 1000]); }, heft = Array.isArray(s) ? s : null, marken = [], seiten = heft ? heft.flatMap(q => { const l = blaetterVon(q.s, q.opt); marken.push([q.s.titel || 'Lied', l.length]); return l; }) : blaetterVon(s, opt); if (heft) s = { titel: opt.titel }; const zeichen = new Set(), schriften = new Map(), k = B / 1000, inhalt = seiten.map(q => `${z(k)} 0 0 ${z(-k)} 0 ${z(q[1])} cm\n${seite(q[0], zeichen, schriften)}`);
  const enc = new TextEncoder(), teile = [], ort = [0]; let lang = 0, n = 0; const roh = b => { const a = typeof b === 'string' ? enc.encode(b) : b; teile.push(a); lang += a.length; }, neu = () => ++n, obj = (i, t) => { ort[i] = lang; roh(`${i} 0 obj\n${t}\nendobj\n`); }, strom = async (i, d, b) => { const [p, f] = await presse(typeof b === 'string' ? enc.encode(b) : b); ort[i] = lang; roh(`${i} 0 obj\n<< ${d}${f}/Length ${p.length} >>\nstream\n`); roh(p); roh('\nendstream\nendobj\n'); };
  roh('%PDF-1.7\n'); roh(new Uint8Array([37, 226, 227, 207, 211, 10])); const katalog = neu(), baum = neu(), info = neu(), mittel = neu(), gz = [], fz = [];
  for (const g of zeichen) { const i = neu(), b = Z[g].b; gz.push(`/G${g} ${i} 0 R`); await strom(i, `/Type /XObject /Subtype /Form /BBox [${b.map((v, j) => z(v + (j < 2 ? -1 : 1))).join(' ')}] `, pfad(Z[g].d) + 'f'); }
  for (const [f, da] of schriften) {
    const m = MASS[f], [i, nach, besch, datei, uni] = [neu(), neu(), neu(), neu(), neu()], ttf = new Uint8Array(await (await fetch(new URL(m.datei, import.meta.url))).arrayBuffer()), l = [...m.z].map((c, j) => [m.g[j], m.b[j], c]).sort((a, b) => a[0] - b[0]); fz.push(`/F${f} ${i} 0 R`);
    obj(i, `<< /Type /Font /Subtype /Type0 /BaseFont /${m.name} /Encoding /Identity-H /DescendantFonts [${nach} 0 R] /ToUnicode ${uni} 0 R >>`);
    obj(nach, `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${m.name} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${besch} 0 R /CIDToGIDMap /Identity /DW 500 /W [${l.map(([g, b]) => `${g} [${b}]`).join(' ')}] >>`);
    obj(besch, `<< /Type /FontDescriptor /FontName /${m.name} /Flags ${m.winkel ? 70 : 6} /FontBBox [${m.kasten.join(' ')}] /ItalicAngle ${m.winkel} /Ascent ${m.auf} /Descent ${m.ab} /CapHeight 662 /StemV ${f[0] === 'b' ? 140 : 80} /FontFile2 ${datei} 0 R >>`);
    await strom(datei, `/Length1 ${ttf.length} `, ttf); const uk = l.filter(([, , c]) => da.has(c)); let c = '/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n'; for (let j = 0; j < uk.length; j += 90) { const t = uk.slice(j, j + 90); c += `${t.length} beginbfchar\n${t.map(([g, , q]) => `<${g.toString(16).padStart(4, '0')}> <${hex(q)}>`).join('\n')}\nendbfchar\n`; } await strom(uni, '', c + 'endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend');
  }
  obj(mittel, `<< /XObject << ${gz.join(' ')} >> /Font << ${fz.join(' ')} >> /ProcSet [/PDF /Text] >>`); const blaetter = []; for (const [nr, t] of inhalt.entries()) { const i = neu(), q = neu(); blaetter.push(i); obj(i, `<< /Type /Page /Parent ${baum} 0 R /MediaBox [0 0 ${B} ${z(seiten[nr][1])}] /Resources ${mittel} 0 R /Contents ${q} 0 R >>`); await strom(q, '', t); }
  let inhaltNr = 0; if (heft) { inhaltNr = neu(); const nrn = marken.map(neu); let ab = 0; marken.forEach(([w, n], i) => { obj(nrn[i], `<< /Title ${text16(w)} /Parent ${inhaltNr} 0 R${i ? ` /Prev ${nrn[i - 1]} 0 R` : ''}${i < nrn.length - 1 ? ` /Next ${nrn[i + 1]} 0 R` : ''} /Dest [${blaetter[ab]} 0 R /Fit] >>`); ab += n; }); obj(inhaltNr, `<< /Type /Outlines /First ${nrn[0]} 0 R /Last ${nrn.at(-1)} 0 R /Count ${nrn.length} >>`); }
  obj(baum, `<< /Type /Pages /Count ${blaetter.length} /Kids [${blaetter.map(i => i + ' 0 R').join(' ')}] >>`); obj(katalog, `<< /Type /Catalog /Pages ${baum} 0 R${inhaltNr ? ` /Outlines ${inhaltNr} 0 R /PageMode /UseOutlines` : ''} /Lang (de-DE) /ViewerPreferences << /DisplayDocTitle true >> >>`); obj(info, `<< /Title ${text16(s.titel || 'Partitur')}${s.von ? ` /Author ${text16(s.von)}` : ''} /Creator (Einklang) >>`);
  const x = lang; roh(`xref\n0 ${n + 1}\n0000000000 65535 f \n${ort.slice(1).map(v => String(v).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${n + 1} /Root ${katalog} 0 R /Info ${info} 0 R >>\nstartxref\n${x}\n%%EOF\n`); return new Blob(teile, { type: 'application/pdf' });
}
