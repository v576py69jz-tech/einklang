# Einklang

Notenblatt fotografieren, abspielen und einzelne Stimmen üben, direkt im Browser. Kein Server, kein Konto.

- **Lesen:** Foto oder PDF mit copista (offenes Modell, wird einmal von Hugging Face geladen), dazu MusicXML und MXL
- **Spielen:** 32 Klänge, Tempo, Tonhöhe, Schleife, Metronom, Swing
- **Üben:** eine Stimme nach vorn, die anderen leise
- **Sichern:** MP3, WAV, MIDI, MusicXML

Aufbau: `app.js` Oberfläche, `noten.js` Stück, `satz.js` Notensatz, `klang.js` Klang, `lesen.js` und `lesemodell/` Notenlesen. Fremde Bestandteile: `LIZENZEN.txt`.
