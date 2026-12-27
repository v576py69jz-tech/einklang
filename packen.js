/* ZIP ohne Verdichtung, MP3 ist schon klein */
const TAB = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const pruef = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = TAB[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
export async function alsZIP(dateien) {
  const t = new Date(), zeit = t.getHours() << 11 | t.getMinutes() << 5 | t.getSeconds() >> 1, tag = (t.getFullYear() - 1980) << 9 | (t.getMonth() + 1) << 5 | t.getDate(), aus = [], ende = []; let ort = 0;
  for (const { name, blob } of dateien) { const n = new TextEncoder().encode(name), b = new Uint8Array(await blob.arrayBuffer()), c = pruef(b), kopf = (sig, mehr) => { const v = new DataView(new ArrayBuffer(mehr ? 46 : 30)); let o = 0; const h = x => { v.setUint16(o, x, true); o += 2; }, w = x => { v.setUint32(o, x, true); o += 4; }; w(sig); if (mehr) h(20); h(20); h(0x0800); h(0); h(zeit); h(tag); w(c); w(b.length); w(b.length); h(n.length); h(0); if (mehr) { h(0); h(0); h(0); w(0); w(ort); } return new Uint8Array(v.buffer); }; aus.push(kopf(0x04034b50), n, b); ende.push(kopf(0x02014b50, true), n); ort += 30 + n.length + b.length; }
  const g = ende.reduce((a, b) => a + b.length, 0), v = new DataView(new ArrayBuffer(22)); v.setUint32(0, 0x06054b50, true); v.setUint16(8, dateien.length, true); v.setUint16(10, dateien.length, true); v.setUint32(12, g, true); v.setUint32(16, ort, true); return new Blob([...aus, ...ende, v.buffer], { type: 'application/zip' });
}
