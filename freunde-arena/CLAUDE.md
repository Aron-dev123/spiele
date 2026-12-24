# Freunde-Arena

3D-Arena-Spiel für den Browser. Der vollständige Auftrag steht in `AUFTRAG.md`, der aktuelle Stand in `FORTSCHRITT.md`. Beide zuerst lesen.

## Regeln für die Zusammenarbeit

- Der Nutzer kann nicht programmieren. Deutsch sprechen, Fachbegriffe kurz erklären, Befehle einzeln zum Kopieren geben und dazu sagen, was danach zu sehen sein sollte.
- In Etappen arbeiten. Am Ende jeder Etappe selbst im Browser prüfen, sagen, was der Nutzer ausprobieren soll, und auf sein Okay warten. Etappe 7 und 8 erst auf Ansage.
- Technische Entscheidungen selbst treffen und kurz begründen. Nachfragen nur bei Spielgefühl, Aussehen, Freunden, Kosten und Dingen, die sich schwer rückgängig machen lassen.
- **Hochladen:** Der Nutzer hat am 23.12.2026 zugestimmt, dass das Spiel mit Passwortabfrage auf einen eigenen Arbeitszweig kommt. Nach `main`, also auf die Webseite, nur nach ausdrücklichem Okay. Das gab es am 23.12.2026 für den Stand mit Aron, Adi Hü und Robin, am selben Tag für Etappe 4 mit dem ganzen Match, für den Stand mit Kusi, dem neuen Aron und Janik, für den Stand mit Janko und Bastü und für den Stand mit Cedi, am 24.12.2026 für den Stand mit Julian, Robins Pokal und Tim München Master und am selben Tag für den Stand mit Chiggi und Heiko, für den mit Kev, Joel und den neuen Geldregeln und für den Stand nach Etappe 6 (nach Fehlersuche und Angleichung der Champions), immer als BETA gekennzeichnet und mit Passwort. Für jeden neuen Stand wieder fragen. Das Repository ist öffentlich: Vor jedem Push prüfen, dass nichts Privates dabei ist.
- Das Passwort steht absichtlich nirgends im Klartext. Wer es braucht, fragt den Nutzer.
- `Freunde.md` und `freunde-bilder/` sind privat und stehen in `.gitignore`. Fotos nie an andere Dienste schicken, nie ins Spiel übernehmen.
- Im Spiel nur Spitznamen, keine Arbeitgeber, Marken oder Namen weiterer Personen ohne deren Okay. Einzige Ausnahme bei den Marken sind die acht Schuhe im Shop, das hat der Nutzer am 23.12.2026 so entschieden: nur der Name als Text, nie Logos, Streifen oder andere Markenzeichen. Championkonzepte immer in Dreiergruppen vorschlagen und erst nach Freigabe einbauen. Tabus beachten.
- Keine Namen, Figuren, Symbole, Texte, Töne oder Dateien von Riot Games, keine Fähigkeiten-Sets eins zu eins.
- Neue Modelle, Töne und Schriften nur mit klarer Lizenz und Eintrag in `CREDITS.md`.
- Geänderte Startwerte dem Nutzer nennen und in `FORTSCHRITT.md` eintragen.

## Befehle (im Ordner `freunde-arena`)

| Befehl | Zweck |
|---|---|
| `npm install` | einmalig nach dem Herunterladen |
| `npm start` | Spiel im Browser starten (Adresse http://localhost:5180) |
| `npm test` | Regeltests, etwa 40 Sekunden |
| `npm run balance -- 400` | lässt Computer gegeneinander kämpfen (hier 400 Kämpfe je Paarung) und zeigt Siegquoten je Klasse. Mit `-- 400 aron` kämpft Aron anstelle seiner Testklasse, mit `-- 400 adi-hue=tank` Adi anstelle des Tanks. Beides lässt sich kombinieren |
| `npm run matches -- 60` | spielt 60 ganze Matches zwischen Computern und zeigt Dauer, Runden und Siegquoten je Klasse, Champion, Augment und Item. Mit `-- 60 robin` ist Robin in jedem Match dabei |
| `npm run fehlersuche -- 45 5000` | spielt 45 Matches mit wahllosen Befehlen (ab Startwert 5000), prüft nach jedem Takt auf Unmögliches, speichert und lädt mittendrin und meldet, was nie benutzt wurde |
| `npm run klicktest -- joel,kev 7 12` | bedient die gebaute Datei wahllos mit Tasten, Klicks und wechselnden Fenstergrößen (Freunde oder `alle`, Startwert, bis Runde). `joel:4` spielt das Match nach, das Joel an fünfter Stelle der Liste hätte. Von jedem Fund liegt ein Bild in `testbilder/`. Braucht `ARENA_PASSWORT` |
| `npm run messen -- 200 schwer` | misst Kämpfe 2 gegen 2 unter gleichen Bedingungen (hier 200 Durchgänge zu 28 Kämpfen) und zeigt Siegquoten je Champion, Abschnitt des Matchs und Klasse. Mit `schwer,mittel` spielen zwei Stufen gegeneinander, mit `--rein` nur Teams aus einer Klasse, mit `--ab 5000` andere Startwerte. Zahlen lassen sich zum Ausprobieren verstellen, ohne Dateien zu ändern: `robin.werte.leben*1.1`, `cedi.faehigkeiten.q.abklingzeit=7`, `schwer.rueckzug=0` |
| `npm run check` | Typprüfung, auch dass die Regeln ohne Browser auskommen |
| `npm run build` | baut `dist/Freunde-Arena.html`, läuft per Doppelklick |
| `npm run browsertest` | spielt die gebaute Datei im Browser durch, etwa 12 Minuten, immer drei Browser gleichzeitig. Mit `-- kamera` nur eine Gruppe, mit `-- robin,festzelt` mehrere. Braucht das Passwort in der Umgebungsvariable `ARENA_PASSWORT` |
| `npm run veroeffentlichen` | baut das Spiel und legt es als `freunde-arena.html` in den Hauptordner, von wo die Webseite es ausliefert. Lädt nichts hoch |
| `npm run passwort -- neuespasswort` | rechnet den Prüfwert für `src/spiel/zugang.ts` aus |
| `npm run modelle -- <ordner>` | baut `src/modelle/*.glb` aus den KayKit-Originalen neu |

## Aufbau

- `src/regeln/`: Spielregeln in festen Zeitschritten (60 pro Sekunde). Kein Browser, keine Grafik, kein `Math.random`; ein Test und eine eigene `tsconfig.json` wachen darüber. Läuft später unverändert auf dem Server.
  - `typen.ts`: `Befehl` (einziger Weg, das Spiel zu beeinflussen), `Spielstand` (reines JSON), `Ereignis` (Meldungen an Grafik und Ton)
  - `simulation.ts`: `schritt(befehle)` rechnet einen Takt
  - `kampf.ts`: Schaden, Zustände, Geschosse, Flächen, Sprünge, Sichtbarkeit, Wiederbelebung
  - `match.ts`: ganzes Match um die Kämpfe herum (Phasen `wahl`, `vorbereitung`, `kampf`, `ergebnis`, `ende`, dazu Paarungen, Teamleben, Gold, Käufe, Angebote mit Würfen). `Match.schritt(befehle)` rechnet beide Kämpfe einer Runde. `GELDRUNDEN` und `AUGMENTRUNDEN` sind der Rundenplan, `kopfgeldZahlen` zahlt für den ersten Kill eines Teams je Runde. 
  - `ausruestung.ts`: rechnet Stufe, Items, Augments und Pakete in Werte um und löst ihre Wirkungen aus
  - `kartenereignisse.ts`: Ring, Pflanzen, Portale, Gaststars
  - `computer.ts`: Computerspieler. Er sieht nur, was sein Team sieht, und schickt dieselben Befehle wie ein Mensch. Die Tabelle `STUFEN` sagt, worin sich Leicht, Mittel und Schwer unterscheiden (Reaktion, Zielen, Ausweichen, Zielwahl), Werte bekommt niemand geschenkt. `einkauf.ts` kauft je nach Stufe planlos, nach Zettel oder passend zum Gegner
  - `navigation.ts`: Wegfindung von Mauerecke zu Mauerecke mit A*-Suche
  - `karte.ts`, `geometrie.ts`, `zufall.ts`
- `src/daten/`: Champions (je eine Datei) und Karten, mit Prüfung in `typen.ts`. `faehigkeiten.ts` beschreibt die Bausteine (Geschoss, Fläche, Sprung, Spur, Selbst, Partner), aus denen jede Fähigkeit zusammengesetzt ist, `testklassen/` die vier geliehenen Klassen. `aron.ts` ist die Vorlage für einen fertigen Champion, mit `ausrufe` (Sprüche im Kampf) und `woerter`. `adi-hue.ts` zeigt Puls statt Mana, Trumpf und `verwandelt` (andere Fähigkeiten während der Ultimate, dazu `angriffsbewegungenVerwandelt` für andere Schläge). `meggl.ts` (heißt im Spiel Kusi) zeigt `attrappe` (Doppelgänger, der Treffer abfängt), `reinigen` (nimmt Bremsen und Feuer weg), den Zustand `heimwaerts` (läuft zum Startplatz), die Passive `jederNte` mit eigener `bewegung`, `sprung` mit `hoch` und `ragtHeraus` (im Gebüsch sichtbar). `robin.ts` zeigt `packen` (hochheben, zweiter Druck wirft), `spaeter` (Wirkung mit Verspätung), den Zustand `verwirrt`, ein Geschoss mit Folgen (Pokal, dann Rechnung), `sprung` mit `bisZiel` und die Passive `gesellschaft`. `j.ts` (heißt im Spiel Janik) zeigt die Passive `laufen` (gelaufene Meter), die Wirkung `wette` (Gewinn oder Verlust, liegt wie `spaeter` in `stand.spaeter`), den Baustein `runde` (Schlussrunde mit Überrunden und Zielfläche) und `abkuehlen` mit `nur`. `janko.ts` zeigt die Passive `mitfilmen` (Treffer des Partners zählen), den Baustein `wittern` (Gegner aufspüren, dazu `e.faehrte`), `partner` mit `sonstSelbst` und `schildzeichen` (was über dem Kopf schwebt, solange sein Schild hält). `bastue.ts` zeigt die Passive `mitmachen` (Partner zaubert, die nächste eigene Fähigkeit wirkt stärker), `einmal` bei einer Fläche (Wirkung nur beim ersten Betreten), `stoss` mit `richtung: 'weiter'`, `opfern` (kostet eigenes Leben), die Zustände `fleissig` (Abklingzeiten laufen schneller) und `umgebucht` (ein Teil des Schadens geht auf den Partner), den Baustein `abschluss` (Schaden sammeln, dazu `jeVorrat` bei Heilung und Schaden) und `betaeubungszeichen`. `cedi.ts` zeigt die Passive `ballwechsel` (Treffer je Gegner mitzählen, der vierte ist stärker), den Baustein `huepfer` (Fläche, die mehrmals weiterspringt), `witztexte` (Antworten der Getroffenen) und `fesselzeichen` (was um die Füße Festgehaltener zu sehen ist). `julian.ts` zeigt die Passive `gezinkt` (jede n-te Fähigkeit stärker und kostenlos, der Faktor reist als `kraft` im Geschoss mit), `prallt` (springt von Mauern ab, `flugbahn` in `kampf.ts` rechnet den Weg auch für die Zielanzeige aus), `alleAufEinen` (Zusatz, wenn der ganze Fächer denselben trifft), den Baustein `erstattung`, den Zustand `stumm` (keine Fähigkeiten) und `stummtexte`. `tim.ts` (heißt im Spiel Tim München Master) zeigt die Passive `stempel` (jeder Gegner zählt einmal je Kampf, dazu jeder Sieg, Liste in `e.stempel`), `platzt` bei einem Geschoss (Fläche am Ort des Aufpralls oder am Ende des Flugs), den Zustand `betoert` (läuft dem Verursacher entgegen) mit `betoerttexte` und bei einer Fläche `zuletzt` (nur mit der letzten Welle) sowie `gebueschSchuetzt`. `chiggi.ts` zeigt die Passive `gehilfe` (nach jeder Fähigkeit wartet ein Helfer mehr in `e.passiv.zaehler`, sein Schlag liegt wie `spaeter` in `stand.spaeter`), bei einer Fläche `freunde` (wirkt auf das eigene Team), `anker` (dorthin kann er sich ziehen) und `zaun` (hinterlässt einen Zaun in `stand.zaeune`) und bei einem Geschoss `zug` (zieht ihn zum Anker). `heiko.ts` zeigt die Passive `extreme` (jede Taste gehört zu einer von zwei Seiten, der Wechsel verstärkt, `wechselt` in `kampf.ts` sagt, welche Taste gerade stärker wäre), den Baustein `schlag` (lädt den nächsten normalen Angriff auf, liegt in `e.ladung`, mit eigener `bewegung`) und `sprung` mit `dauer` und `weite: 0` (bleibt über dem Platz hängen). `kev.ts` zeigt die Passive `ruhe` (die erste Betäubung oder Bremse prallt ab, `inRuhe` in `kampf.ts`, dazu das Ereignis `bleibtRuhig`), bei einer Fläche `selbst` (wirkt mit jeder Welle auf ihn selbst, hier die Heilung im Schlaf), `sprung` mit `hoch: 0` (schläft am Fleck, die `landung` ist das Aufwachen) und `spritzer: 'daunen'`. `joel.ts` zeigt die Passive `kombo` (Treffer mit wechselnden Mitteln, `kombostand` in `kampf.ts`, zuletzt benutztes Mittel in `e.kombo`), den Baustein `gruppe` (Helfer rennen los, liegt mit dem Zeichen `JUGEND` in `stand.spaeter`, danach springt die Figur hinterher), `packen` mit `hinter` (setzt von selbst hinter sich ab, `setztAb` in `kampf.ts`), `sprung` mit `oben` (so viele Sekunden sitzt sie unangreifbar oben, dann erst springt sie), `rauchmelder` (R lädt schneller, wenn jemand mit `geraucht: true` in der Nähe raucht) sowie `ansagen` und `gruppentexte`. Status `testfigur`, `vorschlag` oder `freigegeben`. Schritt für Schritt steht alles in `NEUER_CHAMPION.md`. Tests und Messungen nehmen die Testchampions aus `testfigur.ts` (`test-tank`, `test-tank-2` und so weiter), nie einen Freund als Gegner. Sie sind nicht wählbar und haben kein Porträt.
  - `items/`, `augments/`, `zauber.ts`, `pflanzen.ts`, `gaeste/`: Match-Inhalte nach dem Muster in `ausruestung.ts` (`werte`, `ausloeser`, `eigen`, `aktiv`). Neues Item: Eintrag hier, Zeichnung in `symbole-neu.ts` oder `symbole-ausruestung.ts`, der Datentest sagt, was fehlt. `klassen` bestimmt, in welchen Regalen des Shops ein Item steht und wem es angeboten wird, `gruppe` nur die Farbe des Symbols. Ausnahme ist `items/schuhe.ts`: Schuhe stehen nur in ihrem eigenen Regal, jeder trägt ein Paar, die Empfehlung steht in `schuhtipp`. Ein Gaststar hat entweder `auftritt` (greift in den Kampf ein) oder `matchregel`
  - `karten/`: je Karte eine Datei mit Grundriss, Gebüsch, Beeten, Portalen und `stil`. `festzelt.ts` ist keine Kampfkarte, dort wird der Gaststar gewählt. Hindernisart `becken` sperrt den Weg, aber keine Geschosse
- `src/spiel/`: Darstellung und Bedienung mit Three.js. Liest den Spielstand und schickt Befehle, ändert ihn aber nie direkt.
  - `spiel.ts`: Ablauf je Bild, weiche Bewegung zwischen zwei Takten, übersetzt Ereignisse in Bilder
  - `kampf/`: alles, was man im Kampf sieht. `darsteller.ts` (eine Figur mit Ring, Schild, Sternen), `effekte.ts` (Flächen, Einschläge), `geschosse.ts`, `flaechen.ts` (Bodenzeichen, Zielanzeige), `funken.ts` (alle Partikel in einem Zeichenaufruf), `ueberkopf.ts` (Lebensbalken, Zahlen)
  - `kampf/attrappen.ts`: Doppelgänger. Ihre Id ist 100 plus Platz des Besitzers, Klicks und Befehle nehmen sie wie eine Figur an. `kampf/aufsteller.ts` stellt Gegenstände für kurze Zeit in die Welt, etwa Kusis Klimmzugstange, Janiks Zielbogen, den Rahmen von Jankos Gruppenbild und Heikos Reck, Ringe und Matte
  - `kampf/kartenbilder.ts`: Ring, Beete, Pflanzen und Gaststar samt Knödel, Schild und Lautsprecher. `kampf/portale.ts` die Portale, `kampf/husch.ts` der goldene Blitz, `kampf/saal.ts` Gäste, Felder und Scheinwerfer im Festzelt
  - `oberflaeche/kampfanzeige.ts` (Fähigkeitenleiste, Ergebnis), `oberflaeche/matchanzeige.ts` (Teamleben, Shop, Kartenwahl, Rundenergebnis, Endstand), `oberflaeche/wahlanzeige.ts` (Karten und Uhr im Festzelt), `oberflaeche/grundwerte.ts` (Grundwerte, Kills), `oberflaeche/symbole.ts` und `symbole-ausruestung.ts` (gezeichnete Symbole)
  - `figur.ts`: Umfärben, Bewegungen mit gemessenem Trefferzeitpunkt, Umriss, Silhouette hinter Mauern, Animationen
  - `welt/stile.ts`: Farben, Licht, Nebel, Boden und Kulisse je Karte. `welt/natur.ts` selbst gebaute Landschaft (Eiswand, Palme, Basalt, Laterne), `welt/becken.ts` Wasser, Eis und Lava
  - `welt/boden.ts`: Boden wird beim Zeigen einer Karte einmal auf der Grafikkarte gemalt
  - `welt/kulisse.ts`, `welt/gebuesch.ts`, `welt/stimmung.ts`, `effekte.ts`, `kamera.ts`, `eingabe.ts`, `oberflaeche/`
  - `aussehen/`: eigene Figuren. `index.ts` sucht je Champion die passende heraus (Liste `EIGENE`), bisher `aron.ts`, `adi-hue.ts`, `robin.ts`, `kusi.ts`, `janik.ts`, `janko.ts`, `bastue.ts`, `cedi.ts`, `julian.ts`, `tim.ts`, `chiggi.ts`, `heiko.ts`, `kev.ts` und `joel.ts` (gezeichnete Texturen jeweils in `…-stoffe.ts`). `gaeste.ts` baut die Gaststars, Chiggis Mitarbeiter und Joels Jugendliche aus umgefärbten KayKit-Figuren. `koerper.ts` baut Rumpf, Arme, Beine und Hemdkragen (`umlegekragen`), `vereinfachen.ts` rechnet jede Form einmal leichter (Bibliothek meshoptimizer aus Three.js), im Kampf und auf den Porträts sieht man diese Fassung, im Menü die feine (`FigurAnsicht(…, true)`). `haltung.ts` stellt Arme und den Gegenstand in der Hand nach Schlüsselbildern, `beine.ts` nackte Beine mit kurzer Hose (Janik, Bastü, Tim), `kopf.ts` Gesicht, Haaransatz und Cap, `zeichnen.ts` hilft bei Stofftexturen, `form.ts`, `teile.ts` und `bauteile.ts` bei allem anderen, `stoffe.ts` bei Farben, Mustern und der Durchsicht beim Tarnen. Alles hängt am KayKit-Skelett, damit die Animationen passen
  - `kampf/requisiten.ts` (Karten, Riegel, Hand, Münzen, Leitkegel, Schriftkreis, Tabelle, Kassenbon, Pokal), `kampf/tanzflaeche.ts` (Tanzboden, Papierfetzen), `kampf/buero.ts` (Bastüs Pfützen und das Kontenblatt), `kampf/tennis.ts` (Cedis Matchball), `kampf/workshop.ts` (Julians Stuhlkreis mit Flipchart), `kampf/reise.ts` (Kleider aus Tims Koffer und die Zahlen auf dem Boden), `kampf/baustelle.ts` (Chiggis Leiter, Fahne, Bauzaun, Geldregen und die Mitarbeiter, die in den Regeln nur eine Zahl sind), `kampf/kueche.ts` (Joels Küchenboden mit Qualm und die Palme, `aufDerPalme` rechnet die Höhe), `kampf/jugend.ts` (Joels Jugendgruppe), `kampf/ausrufe.ts` (wer wann etwas sagt)
  - `ton/`: `bausteine.ts` (Klangerzeugung samt Stimme), `klaenge.ts` (Rezepte und Zuordnung zu Geschossen und Flächen), `ton.ts` (Abspielen im Raum). Test-Hilfe: `window.arena.ton.gespielt`. `musik.ts` enthält vier eigene Stücke als Noten und spielt sie je nach Abschnitt, im Ring mit mehr Instrumenten
  - `uebung.ts` (Aufbau des Übungsmodus, Schritte der Einführung) und `oberflaeche/uebungstafel.ts` (Tafel links, Erklärung zum Match). In den Regeln heißt das `stand.uebung`: kein Ende, Gefallene stehen auf, Steuerung `puppe` tut nichts
  - `kampf/pings.ts`: Zeichen an den Partner („Angriff“, „Rückzug“). Der Befehl `ping` gilt ein paar Sekunden, sichtbar nur fürs eigene Team, Computerpartner richten sich danach
  - `programme.ts`: hält übersetzte Grafikprogramme im Speicher, sonst stockt jeder Rundenbeginn
  - `zugang.ts`: Passwortabfrage beim Start, im Entwicklungsmodus (`npm start`) abgeschaltet
- `werkzeuge/`: Modelle verkleinern, Browsertest, Bauhilfe.

Bezeichner und Kommentare sind deutsch. Maße in Metern, x nach rechts, z zur Kamera hin, Winkel in Grad gegen den Uhrzeigersinn.

## Fallstricke

- Wer Champions angleicht, misst immer auf Schwer und auf Mittel. Tanks sind gegen schwächere Computerspieler viel stärker, weil die sie zuerst angreifen.
- Champions sind auf das Match mit Items abgestimmt. Nach jeder Änderung an Werten mehrere Runden mit neuen Startwerten messen (`npm run messen -- 150 mittel --ab …`), eine Runde allein schwankt um etwa zwei Punkte. Schaden mit `zielleben` wächst mit dem Leben des Gegners, `grund` zählt vor allem früh, `angriff` und `macht` spät.
- Einkaufszettel der Computer stehen in `items/index.ts` je Klasse, einzelne Freunde (Heiko) haben dort einen eigenen.
- Playwright kann keine Umlaute drücken. Die Gruppe „Alle Tasten“ schickt sie deshalb selbst an die Seite.
- Zahlen in Texten von Fähigkeiten stehen als Wort im Text („45 Prozent“). Wer den Wert ändert, ändert den Text mit.
- Der Übungsmodus stellt bei jeder Änderung alles neu auf. Schalter leben im Spielstand und werden danach mit dem Befehl `ueben` wieder gesetzt.
- Figuren werden in jeder Runde neu aufgestellt. Formen und Texturen deshalb nur einmal anlegen (Konstante oder `einmal()`) und teilen, sonst wächst der Grafikspeicher. Der Browsertest „Ganzes Match“ merkt das.
- `kampfZeigen(sim)` nie zweimal ohne `aufraeumen()` dazwischen, sonst stehen alle Figuren doppelt da.
- Beim Hinüberschauen zum anderen Kampf nach `matchkampfZeigen` im selben Bild `spielbild` aufrufen. Sonst stehen alle vier Figuren ein Bild lang in der Kartenmitte.
- Fällt die Grafikkarte kurz aus (`webglcontextlost`, etwa beim Zuklappen des Laptops), pausiert das Spiel. Alles, was nur einmal auf der Grafikkarte gemalt wird, muss bei `webglcontextrestored` neu entstehen, bisher der Boden.
- `renderer.properties` und ähnliche Teile von Three.js nicht aufheben. Nach einem Grafikausfall sind es neue Objekte.
- `d.sichtbar` gilt je Takt, nicht je Bild. Ein Bild kann mehrere Takte enthalten, und wer aus dem Gebüsch heraus zaubert, ist ab genau diesem Takt zu sehen und zu hören.
- Zurückgeworfener Schaden kann jemanden mitten in der eigenen Aktion umwerfen. In `einheitSchritt` nach jedem Schritt, der Schaden machen kann, `lebt(e)` prüfen.
- In niedrigen Fenstern drängt die rechte Spalte der Vorbereitung (zwei Gaststars, viele Pakete) den Knopf „Bereit“ aus dem Bild. Neue Gaststar-Regeln höchstens so lang wie die von Frau Streng, die Gruppe „Match bedienen“ misst nach.
- Preise sind einheitlich wie im Vorbild: klein und Schuhe `KLEINES_ITEM`, groß `GROSSES_ITEM`, prismatisch `UEBERRASCHUNGSPREIS`. Ein neues Item bekommt genau einen davon, der Datentest achtet darauf. Seine Stärke regeln nur die Werte.
- `.match` wird in schmalen Fenstern verkleinert (`zoom`). Was außerhalb liegt und in der Vorbereitung zu sehen ist (Kills, Menüknopf), muss mitschrumpfen, sonst verdeckt es die Uhr.
- `spiel.match` ist im Einzelkampf `null`. Der Zuschauer sieht einen Kampf ohne eigene Figur: `blick.id` benutzen, nicht Platz 0 voraussetzen.
- Der Gaststar steht bei x −3,4 knapp hinter der oberen Mauer der jeweiligen Karte. In der Mitte würde ihn die Uhr verdecken.
- `starten()` lost jedes Mal eine andere Karte aus. Tests mit festen Orten brauchen `einstellungen.karte = 'herbsthof'` oder `starten('herbsthof')`.
- `e.verschiebung` gibt es auch ohne Taste, etwa beim Flug durchs Portal oder durch Knallerbsen. Vor `faehigkeit(e, v.taste)` prüfen, ob `v.taste` da ist.
- Im Festzelt ist die Kampfphase `frei`: laufen ja, kämpfen nein. `spiel.simulation` ist dann `match.saal`.
- Wer im Test Runden mit `match.schritt([])` überspringt, muss die Ansicht selbst nachziehen (`wahlZeigen()`), denn die Meldungen gehen dabei verloren.
- Neue Mauer- oder Säulenarten in den Namensfilter von `HINDERNISSE_VERGLEICHEN` im Browsertest aufnehmen, sonst gelten sie als unsichtbar.
- Leuchteffekte, die nur Licht dazuzählen, verblassen auf Eis und Sand. Soll eine Farbe erhalten bleiben, muss der Effekt teilweise decken wie in `husch.ts`.
- Geschosse mit `schein: 0` haben keinen Lichtschein. Das braucht jeder Gegenstand, dessen Farbe man erkennen soll. `prallt` lässt ihn nach dem Treffer abspringen, mehrere Namen in `form` wechseln sich ab.
- Flache Geschosse mit einer Vorderseite brauchen `zurKamera`, sonst sieht man von oben nur die Kante.
- Wer die Zahl der Freunde ändert: Spalten der `.riege` in `stil.css`, Felder im Mosaik (`boden.ts`) und die Listen im Browsertest hängen daran.
- Sprechblasen über `translate` setzen, nicht über `transform`. Sonst fliegen sie beim Aufploppen quer über den Bildschirm.
- `FigurAnsicht.entsorgen()` muss auch das Skelett freigeben, jedes hat eine eigene Textur.
- `freunde-arena.html` im Hauptordner ist eine gebaute Kopie. Nie von Hand ändern, sondern `npm run veroeffentlichen` laufen lassen.
- Die Passwortabfrage hält nur zufällige Besucher ab. Der Quelltext ist öffentlich, also gehört nichts Geheimes ins Spiel.
- Mauern: `teile` bestimmt nur das Aussehen und muss zusammen so lang sein wie `laenge`. Der Browsertest vergleicht sichtbare Mauern mit den Sperrflächen.
- Neue Bild- oder Symbolnamen in den Championdaten brauchen eine Zeichnung in `geschosse.ts` (`STILE`), `effekte.ts` (`FLAECHENBILDER`) oder `symbole.ts` und einen Klang in `ton/klaenge.ts`. Tests prüfen das.
- Durchsichtige Effekte erst in den Farbraum umrechnen, dann abblenden. Andersherum bekommen weiche Ränder helle Höfe.
- Versteckte und getarnte Gegner dürfen sich nirgends verraten: Balken, Staub, Rauch, Schritte, bewegte Blätter und Hinweise wie „Auf dem Baum!“ nur für sichtbare Figuren.
- Zeichenreihenfolge: Welt 0, Silhouette 1, Figur 2, Gebüsch 3. Wer sie ändert, sieht Figuren durch sich selbst hindurch. Feste Gegenstände, die vor einer Figur auftauchen können, brauchen `VOR_FIGUREN` (2), sonst hält die Silhouette sie für eine Mauer.
- Fähigkeiten immer über `faehigkeit(e, taste)` holen, nie direkt aus den Championdaten. Sonst fehlt die Verwandlung. Bei Ereignissen und Flächen das mitgelieferte `verwandelt` übergeben, die Form kann inzwischen gewechselt haben.
- `zeigen` bei den `wechselteile` einer Figur bekommt die laufende Bewegung und ob deren Treffer schon vorbei ist. So verschwindet Adis Riegel genau im Moment des Wurfs aus der Hand.
- `e.mana` ist bei Adi der Puls. Ob eine Fähigkeit bezahlbar ist, sagt `bezahlbar(e, f)`.
- `bewegen(dt, lage, handlung, fortschritt)` einer Figur läuft in jedem Bild, auch für ihren Doppelgänger. `lage.arbeitet` ist nur beim Doppelgänger wahr.
- Achsen der Hand `handslotr` in der Grundhaltung: x zeigt in Fingerrichtung, y nach vorn, z nach oben.
- Eine neue Gruppe mit Dingen aus dem Kampf muss in `spiel.ts` auch in die Szene gehängt werden. Fehlt das, laufen Balken und Töne, aber man sieht nichts.
- Ziele können Doppelgänger sein (Id ab 100, Konstante `ATTRAPPE`). `einheit(id)` liefert dann `undefined`, in `simulation.ts` findet `angreifbar(id)` beide.
- Eine Wette muss in der Trefferliste vor dem Schaden stehen. Sonst zählt sie nicht, wenn schon der Treffer den Gegner besiegt.
- Zusätzliche Knochendrehungen über die Klasse `Zusatz` in `koerper.ts`. Die Drehung des Unterarms zählt relativ zum Oberarm. Der Mischer schreibt stillstehende Knochen nicht neu, Drehungen würden sich sonst aufschaukeln.
- Texturen auf dem Rumpf liegen von vorn gesehen gespiegelt. Schrift und Zahlen dort seitenverkehrt zeichnen.
- Werden alle Figuren mit demselben Material entsorgt, wirft Three.js auch das Grafikprogramm weg und übersetzt es beim nächsten Mal neu. Im Spiel verhindert das `Programmhalter` in `programme.ts`, er muss nach jedem Bild `pruefen()`. Wer davor viele Figuren nacheinander zeichnet, räumt sie erst am Ende weg wie in `portraets.ts`.
- Die Arme reichen nicht bis zur Stirn, der Kopf ist zu groß. Wer sich ins Gesicht fassen soll, neigt den Kopf zur Hand wie Bastü beim Abwischen.
- `lage.rechnet` und `lage.ausgerutscht` sagen einer Figur, dass Bastü gerade zusammenzählt oder jemand in seiner Pfütze sitzt. Ausgerutscht ist im Spielstand eine normale Betäubung, das Zeichen über dem Kopf kommt aus `betaeubungszeichen` des Verursachers.
- `lage.ass`, `lage.moderiert` und `lage.qBereit` sagen einer Figur, dass Julians Ass bereit ist, sein Workshop noch läuft oder Q nicht abklingt. So trägt Robin den Pokal nur, wenn er ihn werfen kann. In `RUHE`, also im Menü, ist `qBereit` wahr. `lage.springt` heißt, dass sie selbst springt (Tims Helm), `lage.zaehlt` ist die Zahl, die Tim als Nächstes ruft, sonst 0.
- Ein Zuschlag aus der Passive (Ass, Überredung, Seitenwechsel) muss jeden Weg mitreisen: `kraft` steht im Geschoss, in der Fläche, in `e.ladung` und in `e.verschiebung`. Wer einen neuen Weg baut, auf dem eine Fähigkeit später trifft, gibt ihn dort auch weiter.
- `lage.sprungtaste`, `lage.sprungzeit` (0 bis 1), `lage.seite`, `lage.geladen` und `lage.wBereit` sagen einer Figur, welcher Sprung läuft, wie weit er ist, auf welcher Seite Heiko gerade steht und ob sein Schlag geladen ist.
- Heikos Hände müssen zu Reck und Ringen passen: `RECKSTANGE` und `RINGE` in `requisiten.ts` gehören zu `RECKHOEHE` und den Haltungen in `heiko.ts`.
- `lage.schnarcht` und `lage.zugedeckt` sagen Kev, dass seine Schallwellen laufen oder die Decke hält. Sein Umhang ist eine Form, die in jedem Bild neu gerechnet wird. Solche Formen gehören in `Koerper.formen`, `figur.ts` gibt sie mit der Figur frei. Alles, was unter der Haube herausschauen würde (Haarschopf), blendet er aus.
- `lage.oben` und `lage.wuetend` sagen Joel, dass er noch auf der Palme sitzt oder gerade härter zuschlägt. Beim Umsetzen drehen sich er und der Getragene mit `stemmblick` in `darsteller.ts` halb zur Kamera, sonst sähe man von der Seite nur das Ende der Stange.
- Der Text auf einer Sprechblase, die als Geschoss fliegt, kommt über `aufschriften` in `geschosse.ts`. Für jeden Kampf trägt `spiel.ts` die `ansagen` der Champions dort ein.
- Seit Joel fertig ist, haben nur noch Aron und Julian Mana. Prüfungen, die einen Gegner mit Mana brauchen, setzen Julian fest ein, statt so lange auszulosen, bis es passt.
- Kevs geschlossene Augen brauchen ein eigenes Netz für die Augäpfel, das dann ausgeblendet ist. Sonst stechen sie durch die Lider.
- Ein `faellig` kann eine Rechnung, eine Wette, ein Schlag von Chiggis Mitarbeitern oder die Ankunft von Joels Jugendgruppe sein. `zeichen` sagt, was es ist.
- Was dünn ist und an einer Figur weht oder hängt, sieht man von oben oft nur als Strich. Chiggis Fahne dreht sich deshalb selbst quer zur Kamera.
- Der Ton beim Abschuss hängt am Ereignis `abgefeuert` aus den Regeln, nicht am gezeichneten Geschoss. Aus nächster Nähe trifft es, bevor es je zu sehen war.
- Fähigkeiten, die nur stärken oder schützen, bekommen von selbst einen goldenen Kreis. Wer ein eigenes Bild zeigt, trägt die Bewegung in `EIGENES_ZEICHEN` in `spiel.ts` ein.
- Wer getragen wird, steht in den Regeln am Ort des Trägers. Versatz und Höhe rechnet nur `darsteller.ts`.
- Umrisse hängen als Kopie neben dem Netz. Wer Kleidung ein- und ausblendet, blendet die ganze Gruppe um.
- `requisitenstoff` zeigt nur die Vorderseite. Liegen die Dreiecke einer Form verkehrt herum, sieht man durch sie hindurch. Bei Figurstoffen fällt das nicht auf, die sind `beidseitig`.
- Endet ein Kampf mitten im Flug, setzt `simulation.ts` die Figur auf den nächsten freien Punkt. Wer dort neue Bewegungen abbricht, muss das genauso machen.
- Das Menü muss mit dem längsten Text auf 1024 × 600 passen. `einpassen` in `oberflaeche.ts` verkleinert nur den Text, den Rest regeln die Abschnitte `max-height` in `stil.css`. Der Browsertest „Menü und Laufen“ misst nach.
- Der Anlass `witz` bei den Ausrufen kommt immer, nicht nur manchmal. Ohne lesbaren Witz versteht niemand, warum die Gegner stehen bleiben.
- Kein schnelles Flackern: höchstens drei helle Blitze in der Sekunde.
- Läuft der ganze Browsertest, ist das Spiel in Zeitlupe. Prüfungen warten deshalb auf Spieltakte oder großzügig auf Zustände, nie knapp auf die Uhr. Was sich einblendet, erst mit `waitForSelector` abwarten.
- In der Cloud-Umgebung zeichnet der Prozessor statt einer Grafikkarte. Die Bildrate dort (5 bis 20) sagt nichts über echte Rechner aus.
- `?grafik=niedrig` in der Adresse erzwingt eine Stufe und schaltet die automatische Auflösung ab.
- Der Boden ist mit Absicht fein unterteilt. Als ein einziges großes Rechteck wird seine Tiefe in hoher Auflösung ungenau, und er schiebt sich vor flache Dinge wie das Wasser. Neue Karten deshalb auch mit doppelter Auflösung ansehen.
