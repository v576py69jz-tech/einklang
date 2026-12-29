/* Für Einklang geschrieben: aus einer gelesenen Seite alles, was die App braucht. Der Browser und die Prüfungen benutzen denselben Weg. */
import { resultOf } from './edit.js';
import { bogen, bogenVomRand, kurzstrich, sucheGabeln } from './messen.js';
let letzterTakt = null;
/** Einklang: Wo die Takte auf der Seite stehen, in derselben Reihenfolge wie im MusicXML (siehe writeTree, columns). */
function taktfelder({ layout: L }) {
	const aus = [];
	L.systems.forEach((sy, si) => {
		const cols = sy.columns.filter((c) => c.length).map((c) => Math.max(...c));
		const n = 1 + (cols.length ? Math.max(...cols) : -1);
		const y0 = Math.min(...sy.staves.map((k) => L.staves[k].y0));
		const y1 = Math.max(...sy.staves.map((k) => L.staves[k].y1));
		const sp = L.staves[sy.staves[0]].sp;
		for (let c = 0; c < n; c++) {
			let x0 = Infinity;
			let x1 = -Infinity;
			sy.staves.forEach((k, i) => {
				sy.columns[i].forEach((cc, j) => {
					if (cc === c) {
						const b = L.syms[L.staves[k].bars[j]].box;
						x0 = Math.min(x0, b[0]);
						x1 = Math.max(x1, b[2]);
					}
				});
			});
			aus.push({ system: si, x0, x1, y0: y0 - 2.5 * sp, y1: y1 + 2.5 * sp });
		}
	});
	return aus.map((t) => ({ ...t, x0: Number(t.x0), x1: Number(t.x1), y0: Number(t.y0), y1: Number(t.y1) }));
}

/* Statt Zahlen ein C oder ein durchgestrichenes C? Das C ist nur zwei Zwischenräume hoch und in der Mitte offen. */
function taktzeichen(bild, box, st) {
	if (!bild?.data) return null;
	const { data, width: B } = bild, h = (st.y1 - st.y0) / 4, x0 = Math.round(box[0]), x1 = Math.round(box[2]), da = (x, y) => data[y * B + x] < 150;
	const feld = (a, b, xa = x0, xb = x1) => { let n = 0, g = 0; for (let y = Math.round(st.y0 + a * h); y < st.y0 + b * h; y++) for (let x = xa; x < xb; x++) { g++; if (da(x, y)) n++; } return n / Math.max(1, g); };
	if (x1 - x0 < h || x1 - x0 > 2.6 * h) return null;
	const oben = feld(0.2, 0.8), unten = feld(3.2, 3.8), mitte = feld(1.15, 1.85) + feld(2.15, 2.85); if (mitte < 0.35) return null;
	if (oben > 0.2 || unten > 0.2) return null;
	/* Beim durchgestrichenen C läuft ein Strich senkrecht durch die offene Mitte und ragt oben und unten hinaus */
	const ragt = (x, a, b) => [x - 1, x, x + 1].some((q) => feld(a, b, q, q + 1) >= 0.5);
	let strich = false;
	for (let x = Math.round(x0 + (x1 - x0) * 0.33); x < x0 + (x1 - x0) * 0.68; x++) { let d = 0, g = 0; for (let y = Math.round(st.y0 + 1.1 * h); y < st.y0 + 2.9 * h; y++) { g++; if (da(x, y)) d++; } if (d > g * 0.92 && ragt(x, 0.7, 0.92) && ragt(x, 3.08, 3.3)) strich = true; }
	return strich ? "zs" : oben < 0.05 && unten < 0.05 ? "zc" : null;
}
/* Doppelstrich oder Schlussstrich entscheidet die Dicke des rechten Strichs */
function strichart(bild, box, st, art) {
	if (!bild?.data || (art !== "double" && art !== "final")) return art;
	const { data, width: B } = bild, sp = st.sp, stimmen = { double: 0, final: 0 };
	for (let k = 0; k < 4; k++) for (const d of [-0.12, 0, 0.12]) {
		const y = Math.round(st.y0 + ((k + 0.5) * (st.y1 - st.y0)) / 4 + d * sp), l = []; let an = -1;
		for (let x = Math.round(box[0] - 0.7 * sp); x <= box[2] + 0.5 * sp; x++) { const da = data[y * B + x] < 150; if (da && an < 0) an = x; else if (!da && an >= 0) { l.push(x - an); an = -1; } }
		if (l.length === 2) stimmen[l[1] > 0.36 * sp && l[1] > 1.6 * l[0] ? "final" : "double"]++;
	}
	return stimmen.double === stimmen.final ? art : stimmen.double > stimmen.final ? "double" : "final";
}
/* Ein Wiederholungszeichen hat zwei Punkte in den mittleren Zwischenräumen, rechts oder links vom Strich */
function wiederholt(bild, box, st, anfang) {
	const { data, width: B } = bild, sp = st.sp, hell = (x, y) => data[Math.round(y) * B + Math.round(x)] ?? 255, voll = (x, y) => { let n = 0; for (const [a, b] of [[0, 0], [-0.13, 0], [0.13, 0], [0, -0.13], [0, 0.13]]) if (hell(x + a * sp, y + b * sp) < 150) n++; return n > 3; }, h = (st.y1 - st.y0) / 4;
	const m = (box[0] + box[2]) / 2, von = anfang ? m - 0.6 * sp : box[0] - 1.6 * sp, bis = anfang ? box[2] + 1.6 * sp : m + 0.6 * sp;
	for (let x = von; x <= bis; x += sp * 0.08) for (const d of [-0.15, 0, 0.15]) { const y = (k) => st.y0 + (k + 0.5) * h + d * sp; if ([1, 2].every((k) => voll(x, y(k)) && hell(x - 0.42 * sp, y(k)) > 150 && hell(x + 0.42 * sp, y(k)) > 150) && !voll(x, y(0)) && !voll(x, y(3)) && hell(x - 0.42 * sp, y(1.25)) > 150 && hell(x + 0.42 * sp, y(1.75)) > 150) return true; }
	return false;
}
/* Bögen, Betonungen, Fermaten und Taktstriche mit ihrem Ort. kurven: Was als Haltebogen geschrieben ist, trägt halte. */
function zeichen({ layout: L, tok }, bild, geschrieben) {
	const kurven = [], marken = [], striche = [], vorn = [], halte = new Set(geschrieben.filter((q) => q.kind === "tie").map((q) => q.box.join()));
	for (const s of L.syms) {
		const r = tok.get(s.i);
		if (!r || r.real.p < 0.5 || s.staff < 0) continue;
		const c = r.cls.v, box = s.box.map(Number), basis = { box, staff: s.staff, bar: s.bar, p: r.real.p * r.cls.p }, sp = L.staves[s.staff].sp;
		if (/^(clef|keySig|meterSig)_/.test(c)) vorn.push({ art: c.split("_")[0], box, staff: s.staff, bar: s.bar });
		if (c === "curve") kurven.push({ ...basis, halte: halte.has(box.join()), form: bild?.data ? bogen(bild, box, sp, L.staves[s.staff]) : null });
		else if (c === "fermata") marken.push({ ...basis, art: "fermate", seite: r.seite || (s.cy > (L.staves[s.staff].y0 + L.staves[s.staff].y1) / 2 ? 2 : 1) });
		else if (/^artic_/.test(c)) marken.push({ ...basis, art: c.slice(6) });
		else if (/^meterSig_/.test(c)) { const w = taktzeichen(bild, box, L.staves[s.staff]); if (w) marken.push({ ...basis, art: "takt", w }); }
		else if (/^barLine_/.test(c)) striche.push({ ...basis, art: strichart(bild, box, L.staves[s.staff], c.slice(8)) });
	}
	/* Tragen zwei Noten eines Taktes auf derselben Höhe einen Tenutostrich oder viele im ganzen Takt, wird bei den Nachbarn nachgesehen */
	if (bild?.data) for (const m of marken.filter((q) => q.art === "ten")) {
		const sp = L.staves[m.staff].sp, y = (q) => (q.box[1] + q.box[3]) / 2, reihe = marken.filter((q) => q.art === "ten" && q.staff === m.staff && q.bar === m.bar && Math.abs(y(q) - y(m)) < sp * 1.2), viele = marken.filter((q) => q.art === "ten" && q.bar === m.bar && L.staves[q.staff].system === L.staves[m.staff].system).length > 3; if (reihe.length < 2 && !viele || reihe[0] !== m) continue;
		for (const s of L.syms) { if (s.staff !== m.staff || s.bar !== m.bar || !(tok.get(s.i)?.real.p >= 0.5) || !/^note_/.test(tok.get(s.i).cls.v)) continue; const x = Number(s.cx); if (marken.some((q) => q.art === "ten" && q.staff === m.staff && Math.abs(y(q) - y(m)) < sp * 1.5 && Math.abs((q.box[0] + q.box[2]) / 2 - x) < sp * 1.1)) continue; const b = kurzstrich(bild, x, y(m) - sp * 0.42, y(m) + sp * 0.42, sp); if (b) marken.push({ box: b, staff: m.staff, bar: m.bar, p: 0.8, art: "ten" }); }
	}
	/* Läuft ein Bogen in die nächste Zeile, fehlt dem Modell oft sein Anfang. Am rechten Rand des Systems davor wird nachgesehen. */
	const rand = [];
	if (bild?.data) for (const st of L.staves.keys()) { const q = L.staves[st], sp = q.sp; for (const oben of [true, false]) for (const x of [q.x1 - 2.4 * sp, q.x1 - 1.2 * sp]) { const f = bogenVomRand(bild, Math.round(x), oben ? q.y0 - 4 * sp : q.y1 + 0.3 * sp, oben ? q.y0 - 0.3 * sp : q.y1 + 4 * sp, sp, q.x0 + 5 * sp, oben); if (f) { rand.push({ staff: st, oben, x: f.x, y: f.y }); break; } } }
	return { kurven, marken, striche, rand, vorn };
}
export function ausLesung(reading, page, bild) {
	const L = reading.layout;
	/* Taktart über Seiten hinweg */
	if (page === 0) letzterTakt = null;
	const erste = L.systems[0]?.staves.map((k) => L.staves[k].bars[0]);
	const gedruckt = erste?.length && L.syms.some((s) => s.bar === 0 && L.systems[0].staves.includes(s.staff) && reading.tok.get(s.i)?.real.p >= 0.5 && String(reading.tok.get(s.i).cls.v).startsWith("meterSig"));
	if (page > 0 && letzterTakt && !gedruckt) reading.takt = letzterTakt;
	/* Eine dicke Klammer am Zeilenanfang sieht dem Wiederholungszeichen ähnlich. Ohne Punkte ist es keins. */
	if (bild?.data) for (const y of L.systems) { const l = L.syms.filter((q) => y.staves.includes(q.staff) && /^barLine_repeat_(start|end)$/.test(reading.tok.get(q.i)?.cls.v || "")), art = (q) => reading.tok.get(q.i).cls.v; for (const q of l) { const gleich = l.filter((o) => art(o) === art(q) && Math.abs(Number(o.cx) - Number(q.cx)) < L.staves[q.staff].sp * 2); q.punkte = gleich.some((o) => wiederholt(bild, o.box.map(Number), L.staves[o.staff], art(o).endsWith("start"))); } for (const q of l) if (!q.punkte) { const r = reading.tok.get(q.i); r.cls = { ...r.cls, v: "barLine_single" }; } }
	const fertig = resultOf(reading, new Set(), page), zeiten = [...fertig.musicXml.matchAll(/<beats>(\d+)<\/beats>\s*<beat-type>(\d+)</g)];
	if (zeiten.length) letzterTakt = `${zeiten.at(-1)[1]}/${zeiten.at(-1)[2]}`;
	if (bild?.data) for (const [i, g] of sucheGabeln(reading, bild, fertig.symbols.filter((q) => q.family === "hairpin").map((q) => q.box)).entries()) fertig.symbols.push({ id: `p${page}-gabel-${i}`, page, box: g.box, staff: g.staff, system: L.staves[g.staff].system, family: "hairpin", value: g.w, p: 0.9, gefunden: true });
	/* An jeder Note: mit welchen Nachbarn sie am Balken hängt. [Hals oben, Hals unten], 1 links, 2 rechts verbunden */
	const nachId = new Map(L.syms.map((s) => [`p${page}-sym-${s.i}`, s.i]));
	for (const q of fertig.symbols) if (q.family === "note") { const l = reading.tok.get(nachId.get(q.id))?.haelse; if (l?.some((h) => h.n)) { const w = (auf) => { const h = l.find((h) => h.auf === auf); return h ? (h.li ? 1 : 0) + (h.re ? 2 : 0) : null; }; q.bk = [w(true), w(false)]; } }
	return { ...fertig, takte: taktfelder(reading), zeichen: zeichen(reading, bild, fertig.symbols.filter((q) => q.family === "curve")) };
}
