# Einklang

Notenblatt fotografieren, abspielen und einzelne Stimmen üben, direkt im Browser. Kein Server, kein Konto.

- **Lesen:** Foto oder PDF mit copista (offenes Modell, liegt in `lesemodell/modelle/`, wird beim ersten Lesen einmal geladen), dazu MusicXML und MXL
- **Spielen:** 32 Klänge, Tempo, Tonhöhe, Schleife, Metronom, Swing
- **Üben:** eine Stimme nach vorn, die anderen leise
- **Sichern:** MP3, WAV, MIDI, MusicXML

Aufbau: `app.js` Oberfläche, `noten.js` Stück, `satz.js` Notensatz, `klang.js` Klang, `lesen.js` und `lesemodell/` Notenlesen. Fremde Bestandteile: `LIZENZEN.txt`.

## Version

Die Nummer steht als `VERSION` in `app.js` und wird in den Einstellungen angezeigt. Bei jedem Update, das veröffentlicht wird, hochzählen: 1.0, 1.1, 1.2 und so weiter, bei einem großen Umbau 2.0. Dazu `LAGER` in `sw.js` um eins erhöhen.
