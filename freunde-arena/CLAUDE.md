# Freunde-Arena

3D-Arena-Spiel für den Browser. Der vollständige Auftrag steht in `AUFTRAG.md`, der aktuelle Stand in `FORTSCHRITT.md`. Beide zuerst lesen.

## Regeln für die Zusammenarbeit

- Der Nutzer kann nicht programmieren. Deutsch sprechen, Fachbegriffe kurz erklären, Befehle einzeln zum Kopieren geben und dazu sagen, was danach zu sehen sein sollte.
- In Etappen arbeiten. Am Ende jeder Etappe selbst im Browser prüfen, sagen, was der Nutzer ausprobieren soll, und auf sein Okay warten. Etappe 7 und 8 erst auf Ansage.
- Technische Entscheidungen selbst treffen und kurz begründen. Nachfragen nur bei Spielgefühl, Aussehen, Freunden, Kosten und Dingen, die sich schwer rückgängig machen lassen.
- **Nichts hochladen ohne Zustimmung, auch kein `git push`.** Das Repository ist öffentlich und wird über GitHub Pages ausgeliefert. Bis zur Zustimmung nur lokal committen.
- `Freunde.md` und `freunde-bilder/` sind privat und stehen in `.gitignore`. Fotos nie an andere Dienste schicken, nie ins Spiel übernehmen.
- Im Spiel nur Spitznamen. Championkonzepte immer in Dreiergruppen vorschlagen und erst nach Freigabe einbauen. Tabus beachten.
- Keine Namen, Figuren, Symbole, Texte, Töne oder Dateien von Riot Games, keine Fähigkeiten-Sets eins zu eins.
- Neue Modelle, Töne und Schriften nur mit klarer Lizenz und Eintrag in `CREDITS.md`.
- Geänderte Startwerte dem Nutzer nennen und in `FORTSCHRITT.md` eintragen.

## Befehle (im Ordner `freunde-arena`)

| Befehl | Zweck |
|---|---|
| `npm install` | einmalig nach dem Herunterladen |
| `npm start` | Spiel im Browser starten (Adresse http://localhost:5180) |
| `npm test` | Regeltests, etwa 2 Sekunden |
| `npm run check` | Typprüfung, auch dass die Regeln ohne Browser auskommen |
| `npm run build` | baut `dist/Freunde-Arena.html`, läuft per Doppelklick |
| `npm run browsertest` | spielt die gebaute Datei im Browser durch, etwa 1 Minute. Mit `-- kamera` nur eine Gruppe |
| `npm run modelle -- <ordner>` | baut `src/modelle/*.glb` aus den KayKit-Originalen neu |

## Aufbau

- `src/regeln/`: Spielregeln in festen Zeitschritten (60 pro Sekunde). Kein Browser, keine Grafik, kein `Math.random`; ein Test und eine eigene `tsconfig.json` wachen darüber. Läuft später unverändert auf dem Server.
  - `typen.ts`: `Befehl` (einziger Weg, das Spiel zu beeinflussen), `Spielstand` (reines JSON), `Ereignis` (Meldungen an Grafik und Ton)
  - `simulation.ts`: `schritt(befehle)` rechnet einen Takt
  - `navigation.ts`: Wegfindung von Mauerecke zu Mauerecke mit A*-Suche
  - `karte.ts`, `geometrie.ts`, `zufall.ts`
- `src/daten/`: Champions (je eine Datei) und Karten, mit Prüfung in `typen.ts`. Status `testfigur`, `vorschlag` oder `freigegeben`.
- `src/spiel/`: Darstellung und Bedienung mit Three.js. Liest den Spielstand und schickt Befehle, ändert ihn aber nie direkt.
  - `spiel.ts`: Ablauf je Bild, weiche Bewegung zwischen zwei Takten
  - `figur.ts`: Umfärben, Umriss, Silhouette hinter Mauern, Animationen
  - `welt/boden.ts`: Boden wird beim Laden einmal auf der Grafikkarte gemalt
  - `welt/kulisse.ts`, `welt/gebuesch.ts`, `welt/stimmung.ts`, `effekte.ts`, `kamera.ts`, `eingabe.ts`, `oberflaeche/`
- `werkzeuge/`: Modelle verkleinern, Browsertest, Bauhilfe.

Bezeichner und Kommentare sind deutsch. Maße in Metern, x nach rechts, z zur Kamera hin, Winkel in Grad gegen den Uhrzeigersinn.

## Fallstricke

- Mauern: `teile` bestimmt nur das Aussehen und muss zusammen so lang sein wie `laenge`. Der Browsertest vergleicht sichtbare Mauern mit den Sperrflächen.
- Zeichenreihenfolge: Welt 0, Silhouette 1, Figur 2, Gebüsch 3. Wer sie ändert, sieht Figuren durch sich selbst hindurch.
- In der Cloud-Umgebung zeichnet der Prozessor statt einer Grafikkarte. Die Bildrate dort (5 bis 20) sagt nichts über echte Rechner aus.
- `?grafik=niedrig` in der Adresse erzwingt eine Stufe und schaltet die automatische Auflösung ab.
