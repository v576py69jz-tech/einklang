/* PDF öffnen, zeichnen und den Text darin lesen. Die Datei selbst wird nie verändert. */
const offen = new WeakMap(); let bib;
const hole = () => bib ||= import('./fremd/pdf/pdf.min.mjs').then(p => { p.GlobalWorkerOptions.workerSrc = new URL('fremd/pdf/pdf.worker.min.mjs', document.baseURI).href; return p; });
export function dokument(datei) {
  if (!offen.has(datei)) offen.set(datei, (async () => { const p = await hole(), ort = n => new URL(`fremd/pdf/${n}/`, document.baseURI).href; return p.getDocument({ data: await datei.arrayBuffer(), cMapUrl: ort('cmaps'), cMapPacked: true, standardFontDataUrl: ort('standard_fonts'), wasmUrl: ort('wasm'), iccUrl: ort('iccs') }).promise; })().catch(e => { offen.delete(datei); throw e; })); return offen.get(datei);
}
export async function verhaeltnis(datei, nr) { const v = (await (await dokument(datei)).getPage(nr)).getViewport({ scale: 1 }); return v.height / v.width; }
/* Zeichnet eine Seite genau so, wie sie in der Datei steht, in der gewünschten Breite */
export async function male(datei, nr, breite) {
  const s = await (await dokument(datei)).getPage(nr), v0 = s.getViewport({ scale: 1 }), f = Math.min(breite / v0.width, Math.sqrt(14e6 / (v0.width * v0.height))), v = s.getViewport({ scale: f }), c = document.createElement('canvas'); c.width = Math.round(v.width); c.height = Math.round(v.height); await s.render({ canvas: c, viewport: v, background: '#fff' }).promise; return c;
}
/* Textzeilen einer Seite in Einheiten von 1000 Breite. Leer, wenn die Seite nur ein Bild ist. */
export async function textzeilen(datei, nr) {
  const s = await (await dokument(datei)).getPage(nr), v = s.getViewport({ scale: 1 }), f = 1000 / v.width, t = await s.getTextContent(), st = [];
  /* Schriften, aus denen Notenköpfe gesetzt sind, enthalten keinen Text */
  const musik = new Set(t.items.filter(i => /^[œŒ˙™‰\uE000-\uF8FF\s]*[œŒ˙™‰\uE000-\uF8FF][œŒ˙™‰\uE000-\uF8FF\s]*$/.test(i.str || '')).map(i => i.fontName));
  /* Fett oder kursiv steht nur im Namen der Schrift, und der ist erst nach dem Zeichnen bekannt */
  const schrift = new Map(), artVon = n => { if (!schrift.has(n)) { let w = ''; try { const q = s.commonObjs.get(n)?.name || ''; w = (/bold|bd|black|demi|heavy/i.test(q) ? 'b' : '') + (/ita|obliq/i.test(q) ? 'i' : '') + (/SC\b|smallcap|caps/i.test(q) ? 'k' : ''); } catch { } schrift.set(n, w); } return schrift.get(n); }; try { await s.getOperatorList(); } catch { }
  for (const i of t.items) { if (!i.str?.trim() || musik.has(i.fontName) || /[\uE000-\uF8FF]/.test(i.str)) continue; const [a, b, c, d, e, g] = i.transform, [x, y] = v.convertToViewportPoint(e, g), h = Math.hypot(c, d) * f, w = i.width * f; if (Math.abs(b) > Math.abs(a) * .2 || h < 3) continue; const x0 = x * f, y1 = y * f, n = [...i.str]; st.push({ art: artVon(i.fontName), x0, x1: x0 + w, y0: y1 - h * .78, y1: y1 + h * .22, h, zeichen: n.map((q, k) => ({ c: q, x: x0 + (k + .5) * w / n.length })) }); }
  st.sort((a, b) => a.y1 - b.y1 || a.x0 - b.x0); const zeilen = [];
  for (const q of st) { const z = zeilen.find(z => Math.abs(z.y1 - q.y1) < q.h * .3 && Math.abs(z.h - q.h) < q.h * .25 && q.x0 > z.x0); if (z && q.x0 - z.x1 < q.h * 1.6) { if (q.x0 - z.x1 > q.h * (q.zeichen.length > 1 && z.zeichen.length > 1 ? .07 : .16)) z.zeichen.push({ c: ' ', x: (z.x1 + q.x0) / 2 }); z.zeichen.push(...q.zeichen); z.x1 = Math.max(z.x1, q.x1); } else zeilen.push({ ...q, zeichen: [...q.zeichen] }); }
  return zeilen.map(z => ({ ...z, text: z.zeichen.map(q => q.c).join('') }));
}
