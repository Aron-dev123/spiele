# Einen neuen Champion einbauen

Anleitung für alle, die am Programm arbeiten. Vorlagen sind `aron.ts` (Magier), `adi-hue.ts` (Puls und Verwandlung), `robin.ts` (Packen und Werfen), `meggl.ts` (Doppelgänger, jeder vierte Schlag) `j.ts` (Janik: gelaufene Meter, Wette, Schlussrunde), `janko.ts` (Support: hilft dem Partner, spürt Versteckte auf), `bastue.ts` (Support: übernimmt Schaden, sammelt Schaden für eine Abrechnung), `cedi.ts` (Schütze: zählt Treffer je Gegner, Ball mit mehreren Aufprallen), `julian.ts` (Magier: abprallendes Geschoss, jede vierte Fähigkeit stärker), `tim.ts` (Schütze: Stempel je Gegner, platzendes Geschoss, Fläche mit Countdown), `chiggi.ts` (Tank: Helfer, die zuschlagen, Fahne zum Heranziehen, Zaun), `heiko.ts` (Kämpfer: zwei Seiten im Wechsel, verstärkter nächster Schlag, Turnen mit dem ganzen Körper) und `kev.ts` (Tank: wehrt die erste Betäubung ab, schläft drei Sekunden und wacht mit einem Knall auf). `joel.ts` (Assassine: Kombo aus verschiedenen Treffern, Helfer mit eigenen Figuren, hebt hoch und setzt hinter sich ab, sitzt unangreifbar oben und springt dann).

Ein neuer Freund braucht eine Datendatei, eine Figur und höchstens einen neuen Baustein. Der Kern der Regeln bleibt, wie er ist.

## 1. Vorschlag und Freigabe

1. Angaben in `Freunde.md` und die Bilder ansehen. Beides ist privat und kommt nie ins Repository. Wer auf welchem Bild ist, sagt der Nutzer. Personen nie nach dem Gesicht zuordnen.
2. Klasse, Passive, Q, W, E, R, Stärke, Schwäche und Aussehen vorschlagen. Immer drei Freunde auf einmal, in verständlicher Sprache und ohne Zahlenkolonnen. Der Vorschlag steht in `Vorschlaege-Freunde.md`, ebenfalls privat.
3. Bei Witzen über Körper, Gesundheit, Herkunft, Religion oder Beziehungen vorher fragen, wenn die Angabe nicht vom Nutzer kommt. Tabus beachten.
4. Erst nach der Freigabe einbauen.

Nicht ins Spiel gehören Nachnamen, Adressen, Arbeitgeber, Marken und Namen weiterer Personen. Kein Fähigkeiten-Set eines bekannten Champions nachbauen.

## 2. Daten: `src/daten/champions/<id>.ts`

Alle 14 Freunde sind eingebaut. Für einen weiteren eine neue Datei mit einem vollständigen `ChampionDaten`-Objekt anlegen und in `src/daten/champions/index.ts` eintragen. Die `id` danach nicht mehr ändern, Einstellungen und Tests verlassen sich darauf. Was sonst an der Zahl der Freunde hängt, steht in `CLAUDE.md` unter „Fallstricke“.

| Feld | Inhalt |
|---|---|
| `status` | `vorschlag`, nach der Abnahme `freigegeben` |
| `titel`, `geschichte`, `staerke`, `schwaeche` | Texte für die Championseite |
| `sprueche` | mindestens drei |
| `ausrufe` | Sprüche im Kampf je Anlass, höchstens 48 Zeichen. Die Anlässe stehen in `champions/typen.ts` |
| `kampf.klasse`, `kampf.werte` | Startwerte aus `src/daten/testklassen/` übernehmen und davon abweichen |
| `kampf.lebenJeStufe` | Leben je Runde dazu, mit 150 anfangen. Mehr macht spät stark, weniger früh |
| `kampf.angriffsbewegungen` | Bewegungen beim normalen Schlag. Ab 3 m Reichweite dazu `angriffsbild` |
| `kampf.passive` | eine der Arten aus `Passive` in `faehigkeiten.ts` |
| `kampf.faehigkeiten` | Q, W, E, R als Listen aus Bausteinen |
| `figur` | Grundfigur und Farbton. Der Farbton färbt auch den Hintergrund, solange es kein gemaltes Porträt gibt |

Die Bausteine stehen mit Erklärung in `src/daten/faehigkeiten.ts`: `geschoss`, `flaeche`, `sprung`, `packen`, `huetchen`, `spur`, `versetzen`, `attrappe`, `runde`, `wittern`, `abschluss`, `huepfer`, `erstattung`, `schlag`, `selbst` und `partner`. Ihre Wirkungen sind Schaden, Zustand, Brand, Zerlegen, Sammeln, Manaraub, Heilung, Abkühlen, Reinigen, Puls, Stoß, Später, Wette und Opfern. Flächen können auch dem eigenen Team helfen (`freunde`), als Haltepunkt dienen (`anker`, dazu `zug` beim Geschoss) oder einen Zaun hinterlassen (`zaun`).

`computer` nicht vergessen: `zweck` und `weite` sagen dem Computer, wann er die Fähigkeit benutzt.

Reicht das nicht, kommt genau ein neuer Baustein dazu: Typ und Prüfung in `faehigkeiten.ts`, Rechnung in `src/regeln/kampf.ts`, Zielwahl in `src/regeln/computer.ts` und ein eigener Test.

## 3. Einkauf: `src/daten/items/index.ts`

Passt der Einkaufszettel der Klasse nicht, einen eigenen mit genau sechs Items in `EIGENE_ZETTEL` eintragen. Alle sechs müssen zur Klasse passen, sonst schlägt der Ausrüstungstest an. Für andere Schuhe gibt es `EIGENE_SCHUHTIPPS`.

## 4. Bilder und Töne

Der Datentest nennt alles, was fehlt.

| Was | Wo |
|---|---|
| Symbole für Passive, Q, W, E, R | je ein kleines Modell in `werkzeuge/bilder/skills-c.js` (Köpfe, Figuren und Hände stehen fertig in `leute.js`), dann `npm run bilder` |
| gemaltes Porträt | Eintrag in `werkzeuge/portraets/beschreibungen.json`, dann `npm run portraets -- <id>`. Was dafür auf dem Rechner liegen muss, steht oben in `werkzeuge/portraets.mjs` |
| Geschosse (`bild`, `angriffsbild`) | `STILE` in `src/spiel/kampf/geschosse.ts`, Gegenstände in `kampf/requisiten.ts` |
| Flächen (`bild`) | `FLAECHENBILDER` und Zeichnung in `src/spiel/kampf/effekte.ts` |
| Klänge | Rezept in `REZEPTE`, Zuordnung in `GESCHOSSTON` und `FLAECHENTON` (`src/spiel/ton/klaenge.ts`) |
| neue Bewegung | Typ `Bewegung` in `faehigkeiten.ts`, Clip und Trefferzeitpunkt in `BEWEGUNGEN` (`src/spiel/figur.ts`) |
| neuer Anlass für Sprüche | `ANLAESSE` in `champions/typen.ts`, Häufigkeit in `src/spiel/kampf/ausrufe.ts` |

Kein schnelles Flackern: höchstens drei helle Blitze in der Sekunde.

## 5. Figur: `src/spiel/aussehen/<id>.ts`

Liefert ein `Aussehen` mit `bauen` und `animationen` und wird in `aussehen/index.ts` unter `EIGENE` eingetragen. Ohne Eintrag erscheint die umgefärbte Grundfigur.

- Alles hängt am Skelett der KayKit-Figur, damit die Animationen passen. `koerper.ts` baut Rumpf, Arme und Beine, `kopf.ts` Haaransatz und Cap, `form.ts` Haare und Bart, `zeichnen.ts` hilft bei Stoffen und Tattoos.
- Formen und Texturen nur einmal anlegen, mit `einmal()` oder als Konstante. Das gilt auch für zugeschnittene Teile wie das Gesicht ohne Brauen, dafür gibt es `gesichtOhneBrauen` in `kopf.ts`. Figuren werden in jeder Runde neu aufgestellt. Eine Form, die sich in jedem Bild ändert, gehört nur einer Figur und kommt in `formen`, dann wird sie mit ihr weggeräumt.
- Wer keine Haare oder Mütze hat, braucht eine eigene Kuppel wie Janik (`kuppel` und `gesichtsform` in `janik.ts`). Am Rand müssen beide Teile dieselbe Lichtrichtung haben, sonst sieht man die Naht.
- Das Grundgesicht hat eigene Brauen, Augen und eine kleine Nase. Wer andere bekommt, nimmt die alten weg oder glättet sie wie `gesicht` in `janko.ts`, sonst schauen sie hervor.
- Kurze Hosen und nackte Beine gibt es fertig in `beine.ts`.
- Bewegungen, die es bei KayKit nicht gibt, lassen sich als Folge von Schlüsselbildern bauen: `haltung.ts`, Beispiele mit `ABLAUF` in `cedi.ts`, `julian.ts`, `tim.ts` und `chiggi.ts`, für den linken Arm in `robin.ts`. Wie sich der ganze Körper dreht, etwa beim Salto, zeigt `drehenUm` in `heiko.ts`. Stoff, der seine Form ändert (hängt, weht, wird zur Decke), steht als `umhangForm` in `kev.ts`. Eine Bewegung endet mit ihrem Clip nach etwa einer Sekunde. Haltungen, die länger dauern, brauchen ein Feld in `Lage`.
- Teile, die nur zeitweise zu sehen sind, kommen in `wechselteile`.
- Erkennbar wird jemand aus der Spielkamera über Frisur, Bart, Kopfbedeckung, Farben und den Gegenstand in der Hand. Kleine Einzelheiten sieht man dort nicht.
- Von allen Seiten ansehen, auch in hoher Auflösung, beim Laufen, Schlagen, Fallen und Jubeln.

## 6. Prüfen

1. Tests nach dem Muster von `tests/robin.test.ts`: jede Fähigkeit, die Passive, und ob der Computer die Fähigkeiten benutzt. Als Gegner die Testchampions nehmen (`test-magier`, `test-kaempfer`, `test-schuetze`, `test-tank`, jeweils auch mit `-2`), nie einen Freund. Dessen Fähigkeiten ändern sich noch.
2. `npm run check` und `npm test`. `tests/durcheinander.test.ts` nimmt jeden freigegebenen Champion von selbst auf und spielt mit ihm ein ganzes Match voller Zufallsbefehle.
3. Eigene Gruppe im Browsertest, nach dem Muster der Gruppe „Robin“. Danach den Browsertest ganz laufen lassen.
4. `npm run balance -- 400 <id>` vergleicht mit den Testklassen, `npm run matches -- 120 <id>` misst ganze Matches. Ziel sind 45 bis 55 % gewonnene Kämpfe.

## 7. Eintragen

- `CREDITS.md`: was selbst gebaut ist und was von KayKit stammt
- `FORTSCHRITT.md`: Zahlen aller Fähigkeiten, Siegquoten, Abnahme
- `CLAUDE.md`: neue Bausteine und Fallstricke
- `npm run veroeffentlichen` legt die gebaute Datei in den Hauptordner. Auf die Webseite kommt sie nur nach dem Okay des Nutzers.
