# Stuggi Kart

Kartrennen gegen die Freunde auf drei Strecken: Wernau, Fellbach und Gärtringen. Ein Spieler, sieben Gegner vom Computer, 3, 5, 10 oder 20 Runden, drei Stufen. Läuft im Browser am Handy und am PC, ohne Server und ohne Datenbank.

## Freunde, Fotos und Skills ändern

Alles steht in `config.js` bei `FAHRER`. Eine Zeile pro Person:

- `skill` von 1 bis 10. Er zählt nur, wenn der Computer fährt. Selbst gefahren sind alle Karts gleich schnell.
- `bild: "fahrer/basti.jpg"` ersetzt den gezeichneten Kopf durch ein Foto. Fehlt die Datei, bleibt die Zeichnung.
- `ausschnitt: [x, y, größe]` verschiebt den Bildausschnitt, falls das Gesicht nicht mittig ist.
- `kopfAusschnitt` geht genauso und gilt nur für den 3D-Kopf im Kart.
- `kopf.haut` und `kopf.haar` färben die Teile des Kopfes, die das Foto nicht abdeckt.
- `immerDabei: true` setzt jemanden in jedes Rennen. Bei mehr als acht Freunden werden die übrigen Plätze ausgelost.
- `schlusslicht: true` hält jemanden auf dem letzten Platz. Aron schafft 69 % der Strecke des Führenden (`schlusslichtTempo`) und wird in 20 Runden mindestens fünfmal überrundet.

Fotos erscheinen nur über einen Webserver, also auf GitHub Pages oder lokal mit `python3 -m http.server`. Bei einem Doppelklick auf `index.html` zeigt das Spiel die gezeichneten Köpfe.

## Dateien

| Datei | Inhalt |
| --- | --- |
| `config.js` | Fahrer, Stufen, Regeln, Gadgets |
| `strecken.js` | Streckenverlauf, Höhen, Kisten, Hindernisse |
| `rennen.js` | Rennlogik ohne Grafik, läuft auch in Node |
| `figuren.js` | Karts, Köpfe, Gadgets als 3D-Modelle |
| `welt.js` | Landschaft, Straße, Curbs |
| `ansicht.js` | Kamera, Effekte, Siegerpodest |
| `ton.js` | Motor, Geräusche und Musik, alles im Browser erzeugt |
| `spiel.js` | Menüs, Eingabe, Anzeige, Ablauf |

## Tests

```
node tools/stuggi-kart.test.js
```

Prüft unter anderem Arons Überrundungen, die Platzierungen von Robin und Kusi, Touch- und Tastatursteuerung und ob alle Knöpfe in sechs Bildschirmgrößen ins Bild passen. Die Browsertests brauchen Playwright mit Chromium.

## Fremde Bestandteile

- `lib/three.min.js`: Three.js 0.188 (MIT), mit esbuild auf die benutzten Teile gekürzt und als `THREE` bereitgestellt
- `lib/*.woff2`: Schrift Barlow Condensed (SIL Open Font License, siehe `lib/LIZENZ-Barlow.txt`)
