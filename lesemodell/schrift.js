/* Liest gedruckte Schrift auf dem Blatt: Titel, Namen, Liedtext. Modelle: PP-OCRv5 von PaddlePaddle, Apache 2.0. */
let bereit = null;
const lade = ort => bereit ||= (async () => { const hol = async n => { const r = await fetch(new URL('./schrift/' + n, import.meta.url)); if (!r.ok) throw new Error('download ' + n); return r; }, [a, b, z] = await Promise.all([hol('finden.onnx').then(r => r.arrayBuffer()), hol('lesen.onnx').then(r => r.arrayBuffer()), hol('zeichen.json').then(r => r.json())]), o = { executionProviders: ['wasm'], logSeverityLevel: 4 }; return { finden: await ort.InferenceSession.create(a, o), lesen: await ort.InferenceSession.create(b, o), zeichen: ['', ...z, ' '] }; })().catch(e => { bereit = null; throw e; });
/* Ausschnitt [x0, y0, x1, y1] auf b mal h verkleinert, über die Fläche gemittelt, damit dünne Striche bleiben */
function probe({ data, width: W, height: H }, x0, y0, x1, y1, b, h, mittel, streu) {
  const aus = new Float32Array(3 * b * h), sx = (x1 - x0) / b, sy = (y1 - y0) / h;
  for (let y = 0; y < h; y++) for (let x = 0; x < b; x++) {
    const ax = x0 + x * sx, ay = y0 + y * sy, nx = Math.max(1, Math.min(4, Math.round(sx))), ny = Math.max(1, Math.min(4, Math.round(sy))); let r = 0, g = 0, bl = 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const fx = Math.min(W - 1, Math.max(0, ax + (i + .5) * sx / nx - .5)), fy = Math.min(H - 1, Math.max(0, ay + (j + .5) * sy / ny - .5)), X = fx | 0, Y = fy | 0, X2 = Math.min(W - 1, X + 1), Y2 = Math.min(H - 1, Y + 1), u = fx - X, v = fy - Y, a = 4 * (Y * W + X), c = 4 * (Y * W + X2), d = 4 * (Y2 * W + X), e = 4 * (Y2 * W + X2), w = [(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v]; r += data[a] * w[0] + data[c] * w[1] + data[d] * w[2] + data[e] * w[3]; g += data[a + 1] * w[0] + data[c + 1] * w[1] + data[d + 1] * w[2] + data[e + 1] * w[3]; bl += data[a + 2] * w[0] + data[c + 2] * w[1] + data[d + 2] * w[2] + data[e + 2] * w[3]; }
    const n = nx * ny * 255, k = y * b + x; aus[k] = (bl / n - mittel[0]) / streu[0]; aus[b * h + k] = (g / n - mittel[1]) / streu[1]; aus[2 * b * h + k] = (r / n - mittel[2]) / streu[2];
  } return aus;
}
/* Textzeilen suchen */
async function finde(ort, m, bild, [x0, y0, x1, yEnde], lang) {
  /* Das Modell will Maße in Schritten von 32. Bei der feinen Suche auf Fotos reicht der Ausschnitt unten etwas weiter, statt die Schrift zu verzerren. */
  const fein = lang > 1600, b = Math.max(32, Math.round((x1 - x0) * Math.min(1, lang / Math.max(x1 - x0, yEnde - y0)) / 32) * 32), f0 = Math.min(1, lang / Math.max(x1 - x0, yEnde - y0)), h = Math.max(32, fein ? Math.ceil((yEnde - y0) * b / (x1 - x0) / 32) * 32 : Math.round((yEnde - y0) * f0 / 32) * 32), y1 = fein ? y0 + h * (x1 - x0) / b : yEnde, f = h / (y1 - y0), t = probe(bild, x0, y0, x1, y1, b, h, [.485, .456, .406], [.229, .224, .225]), r = await m.finden.run({ x: new ort.Tensor('float32', t, [1, 3, h, b]) }), p = Object.values(r)[0].data, da = new Uint8Array(b * h), aus = [], stapel = [];
  for (let s = 0; s < p.length; s++) { if (da[s] || p[s] < .3) continue; let a = b, c = 0, d = h, e = 0, n = 0, sum = 0; stapel.push(s); da[s] = 1; while (stapel.length) { const q = stapel.pop(), x = q % b, y = (q / b) | 0; n++; sum += p[q]; if (x < a) a = x; if (x > c) c = x; if (y < d) d = y; if (y > e) e = y; if (x && !da[q - 1] && p[q - 1] >= .3) { da[q - 1] = 1; stapel.push(q - 1); } if (x < b - 1 && !da[q + 1] && p[q + 1] >= .3) { da[q + 1] = 1; stapel.push(q + 1); } if (y && !da[q - b] && p[q - b] >= .3) { da[q - b] = 1; stapel.push(q - b); } if (y < h - 1 && !da[q + b] && p[q + b] >= .3) { da[q + b] = 1; stapel.push(q + b); } }
    const bw = c - a + 1, bh = e - d + 1; if (n < 12 || sum / n < .55 || bh < 3 || (d + e) / 2 > (yEnde - y0) * f) continue; const auf = bw * bh * 1.6 / (2 * (bw + bh)); aus.push([x0 + Math.max(0, a - auf) * (x1 - x0) / b, y0 + Math.max(0, d - auf) * (y1 - y0) / h, x0 + Math.min(b, c + 1 + auf) * (x1 - x0) / b, y0 + Math.min(h, e + 1 + auf) * (y1 - y0) / h]); }
  return aus;
}
async function liesZeile(ort, m, bild, [x0, y0, x1, y1]) {
  const b = Math.max(48, Math.min(3200, Math.ceil(48 * (x1 - x0) / (y1 - y0)))), t = probe(bild, x0, y0, x1, y1, b, 48, [.5, .5, .5], [.5, .5, .5]), r = Object.values(await m.lesen.run({ x: new ort.Tensor('float32', t, [1, 3, 48, b]) }))[0], [, T, K] = r.dims, p = r.data, z = []; let vor = 0, sicher = 0;
  for (let i = 0; i < T; i++) { let best = 0, w = -1; for (let k = 0; k < K; k++) { const v = p[i * K + k]; if (v > w) { w = v; best = k; } } if (best && best !== vor) { z.push({ c: m.zeichen[best] ?? '', x: x0 + (i + .5) / T * (x1 - x0) }); sicher += w; } vor = best; } return { text: z.map(q => q.c).join(''), sicher: z.length ? sicher / z.length : 0, zeichen: z, x0, y0, x1, y1 };
}
export const schriftSuchen = async (ort, bild, wo, lang) => finde(ort, await lade(ort), bild, wo, lang), schriftLesen = async (ort, bild, k) => liesZeile(ort, await lade(ort), bild, k);
export async function liesSchrift(ort, bild, { bereiche = null, lang = 1600, direkt = false, genau = false } = {}) {
  /* Einzelne Zeilen, deren Kasten schon feststeht */
  if (direkt) { const m = await lade(ort), aus = []; for (const k of bereiche) aus.push(await liesZeile(ort, m, bild, k)); return aus; }
  const m = await lade(ort), aus = []; for (const g of bereiche || [[0, 0, bild.width, bild.height]]) { const l = await finde(ort, m, bild, g, lang);
    /* Kleine einzelne Buchstaben fallen in der ganzen Breite durch. In zwei Hälften noch einmal nachsehen, was fehlt. */
    if (genau) { const [a, o, c, u] = g, b = c - a; for (const h of [[a, o, a + b * .52, u], [a + b * .48, o, c, u]]) for (const k of await finde(ort, m, bild, h, lang)) { if (k[0] < h[0] + 3 && h[0] > a || k[2] > h[2] - 3 && h[2] < c) continue; const fl = (k[2] - k[0]) * (k[3] - k[1]); if (!l.some(q => { const w = Math.min(k[2], q[2]) - Math.max(k[0], q[0]), v = Math.min(k[3], q[3]) - Math.max(k[1], q[1]); return w > 0 && v > 0 && w * v > .25 * Math.min(fl, (q[2] - q[0]) * (q[3] - q[1])); })) l.push(k); } }
    for (const k of l) { const z = await liesZeile(ort, m, bild, k); if (z.text.trim() && z.sicher > .5) aus.push(z); } } return aus;
}
