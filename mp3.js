/* Schreibt MP3 neben der Bedienung her, damit nichts stockt und mehrere Stimmen gleichzeitig fertig werden */
importScripts('fremd/lame.min.js');
onmessage = ({ data: { l, r, kbit } }) => {
  const e = new lamejs.Mp3Encoder(r ? 2 : 1, 44100, kbit), aus = [], n = 1152 * 8; for (let i = 0; i < l.length; i += n) { const b = r ? e.encodeBuffer(l.subarray(i, i + n), r.subarray(i, i + n)) : e.encodeBuffer(l.subarray(i, i + n)); if (b.length) aus.push(new Uint8Array(b)); if (i % (n * 40) === 0) postMessage({ stand: i / l.length }); }
  const s = e.flush(); if (s.length) aus.push(new Uint8Array(s)); postMessage({ fertig: new Blob(aus, { type: 'audio/mpeg' }) });
};
