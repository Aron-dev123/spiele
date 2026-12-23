# Fortschritt

## Stand

**Robin ist fertig gebaut und wartet auf das Okay des Nutzers.** Etappe 1 bis 3 sind abgenommen, ebenso Aron und Adi Hü. Nach Robin kommt Etappe 4.

Geprüft mit 221 Regel- und Klangtests und 81 Prüfungen im Browser (Chromium), darunter dreizehn ganze Kämpfe bis zum Ergebnis.

- Robin, „Kämpfer auf deine Rechnung“, Kämpfer. Schwarze Cap mit weißer 1 und kleiner Zielflagge, weites weißes T-Shirt, helle weite Jeans, silberne Uhr links, Kettchen rechts (Wunsch vom 23.12.2026, ersetzt den Rennanzug mit Schnapsglas-Gürtel und Klemmbrett).
- Seine Waffe ist ein volles Bierglas. Bei jedem Schlag schwappt etwas heraus, nach zweieinhalb Sekunden ohne Schlag ist es wieder voll. Im Kart und in der Ultimate ist es weg. Beim Sieg trinkt er daraus.
- Fähigkeiten: In Gesellschaft (passiv), Die Runde geht auf dich (Q), Pivot-Tabelle (W), Vollgas (E), Auf den Arm genommen (R, zweiter Druck wirft).
- Neue Bausteine für alle künftigen Champions: Schaden mit Verspätung, Verwirrung, Hochheben und Werfen, Sprung bis genau zum Mauszeiger, Heilung nach Zahl der Umstehenden.
- Ton: jetzt 62 Klänge, alle vom Programm berechnet. Geprüft sind nur Messwerte, die elf neuen hat noch niemand gehört.

Noch nicht dabei: Musik (Etappe 6), Zusatzzauber auf D und F, Items, Runden (Etappe 4).

## Offen

- [x] Adis Alltagsoutfit geändert (Wunsch vom 23.12.2026): keine Krawatte, schwarzer Rollkragenpullover, helle Jeans, Schokoriegel in der Hand als Waffe
- [x] Okay für Adi Hü mit neuem Outfit, steht so auch auf der Webseite
- [ ] Okay für Robin, danach fragen, ob der Stand auf die Webseite soll
- [ ] Etappe 4 nach dem Okay für Robin
- [x] Okay für `main`: Das Spiel steht seit dem 23.12.2026 auf Wunsch des Nutzers auf der Webseite, mit Passwort und als BETA gekennzeichnet
- [ ] Feinabgleich gehört in Etappe 6. Siegquoten der Computer stehen unten
- [ ] Figuren in Etappe 6 mit acht Champions messen. Gezeichnete Dreiecke samt Umriss: Aron 26.000, Adi 50.000 (Ultimate 38.000), Robin 50.000, Testfigur 16.000
- [ ] Edge und Firefox sind nicht getestet, nur Chromium (Grundlage von Chrome und Edge)
- [ ] Fünfte Etappe: 13 Freunde auf sechs Klassen, eine Klasse bekommt also drei
- [ ] Partnerinnen als Gaststars kommen erst später (Nutzer, 23.12.2026)

Geklärt: Angriffsbewegung bleibt A mit Linksklick. Die Bilder kamen im Chat und dienen nur als Vorlage.

## Etappen

1. Grundlage: abgenommen
2. Kampf mit vier Testklassen, 2 gegen 2: abgenommen
3. Stilprobe: Aron in Endqualität: abgenommen. Dazu vorgezogen: Adi Hü (abgenommen), Robin (fertig, Okay offen)
4. Ganzes Match
5. Alle 13 Freunde, dazu `NEUER_CHAMPION.md`
6. Feinschliff
7. Online-Test (erst auf Ansage)
8. Online für Freunde (erst auf Ansage, vorher an das Einverständnis aller Freunde erinnern)

## Entscheidungen

| Thema | Entscheidung | Grund |
|---|---|---|
| Ort | eigener Ordner `freunde-arena/` | `arena.html` im Hauptordner ist ein anderes Projekt |
| Technik | TypeScript, Vite, Three.js, Vitest, Playwright wie vorgeschlagen | passt, kein Grund für Abweichung |
| Auslieferung | alles in einer HTML-Datei | Start per Doppelklick ohne Installation |
| Zugang | einfache Passwortabfrage bis zur Fertigstellung | Wunsch des Nutzers. Hält nur zufällige Besucher ab, weil der Quelltext öffentlich ist |
| Takt | 60 Rechenschritte pro Sekunde | Klicks wirken schon im nächsten Rechenschritt |
| Wegfindung | Ecke zu Ecke statt Raster | wirklich kürzeste Wege, kein Zickzack |
| Anzahl Freunde | 13 statt 12 | Liste des Nutzers |
| Mauerhöhe | 1,6 m, dazu Silhouette hinter Mauern | bei 2,1 m verschwanden Figuren dahinter |
| Fähigkeiten | aus Bausteinen in Datendateien zusammengesetzt | neue Champions brauchen meist keinen neuen Spielcode, Computer und Anzeige verstehen sie sofort |
| Teamfarben | eigene Figur gelbgrün, Partner blau, Gegner orangerot, Gegnerflächen gestreift | auch bei Rot-Grün-Schwäche zu unterscheiden |
| Kampfgegner | drei zufällige Freunde, jede Klasse höchstens einmal | jeder Testkampf zeigt vier verschiedene Klassen |
| Langsame Rechner | Auflösung sinkt von selbst bis auf 60 %, wenn die Bildrate unter 52 bleibt | Ziel sind 60 Bilder pro Sekunde |
| Ton | im Programm berechnet statt Tondateien | keine fremden Lizenzen, die Spieldatei bleibt klein |
| Arons Stimme | spanisch klingendes Gebrabbel aus Lauten | keine Sprachaufnahme nötig, klingt auf jedem Rechner gleich |
| Arons normaler Angriff | weggeschnippte Kippe | der Vorschlag nannte keinen, passt zu Arons Pausen |
| Adis Puls | Anzeige in Schlägen pro Minute von 60 bis 180, intern 0 bis 100 | sofort verständlich, ein Strich zeigt die Hälfte |
| Tanzfläche und Stroboskop | weiche Farbwechsel und ein einzelner Lichtimpuls, kein Flackern | Flackerlicht kann Anfälle auslösen |
| Adis Riegel | erfundene Verpackung ohne Aufschrift | keine Marken im Spiel, nur die gewünschten Farben |
| Robins Bierglas | Form, Goldrand und blaues Etikett wie auf dem Bild, darauf eine goldene 1 | keine Marken im Spiel, passt zur Cap |
| Robins Tabelle | heißt im Spiel nur „Pivot-Tabelle“ | kein Programmname, die Formelfehler versteht trotzdem jeder |
| Verwirrte Gegner | laufen genau von dem Punkt weg, zu dem sie eigentlich wollen, und können nichts tun | man merkt sofort, dass die eigene Steuerung verkehrt herum läuft |

## Startwerte

| Klasse | Leben | Laufen (m/s) | Angriff | Rüstung | Magieschutz | Reichweite (m) |
|---|---|---|---|---|---|---|
| Magier | 1420 | 4,1 | 52 (Zaubermacht 90) | 24 | 32 | 5,5 |
| Kämpfer | 1570 | 4,3 | 74 | 42 | 36 | 1,8 |
| Schütze | 1440 | 4,2 | 78 | 24 | 28 | 6,2 |
| Tank | 1840 | 4,15 | 58 | 58 | 44 | 1,9 |

Am 23.12.2026 geändert, weil die neue Regel zum Wiederbeleben Nahkämpfer bevorzugt (Kämpfer gewannen 70 %, Magier 37 %): Leben Kämpfer 1680 auf 1570, Tank 1920 auf 1840, Magier 1340 auf 1420. Angriff Tank 60 auf 58, Magier 50 auf 52. Heilung des Kämpfers 50 auf 40.

### Siegquoten der Computer

Je 300 bis 400 Kämpfe pro Paarung. Ideal wären überall 50 %.

| Aufstellung | Magier | Kämpfer | Schütze | Tank | mittlere Dauer |
|---|---|---|---|---|---|
| nur Testklassen | 47 % | 60 % | 42 % | 51 % | 33 s |
| Aron als Magier | 52 % | 41 % | 54 % | 53 % | 37 s |
| Adi statt des Magiers | **57 %** | 59 % | 51 % | 33 % | 32 s |
| Adi statt des Kämpfers | 46 % | **54 %** | 43 % | 56 % | 29 s |
| Adi statt des Schützen | 62 % | 46 % | **51 %** | 40 % | 28 s |
| Adi statt des Tanks | 54 % | 61 % | 34 % | **51 %** | 24 s |
| Aron als Magier, Adi statt des Kämpfers | 51 % | **43 %** | 50 % | 57 % | 31 s |
| Robin als Kämpfer | 47 % | **58 %** | 44 % | 51 % | 31 s |
| Robin statt des Magiers | **53 %** | 63 % | 51 % | 33 % | 37 s |
| Robin statt des Schützen | 58 % | 60 % | **59 %** | 24 % | 30 s |
| Robin statt des Tanks | 44 % | 54 % | 38 % | **64 %** | 24 s |
| Aron und Robin | 52 % | **43 %** | 51 % | 55 % | 35 s |
| Aron und Robin, Adi statt des Schützen | 53 % | **60 %** | 55 % | 33 % | 31 s |

### Aron

Leben 1340, Mana 420, Laufen 4,0 m/s, Angriff 52, Zaubermacht 90, Rüstung 24, Magieschutz 32, Reichweite 5,5 m.

| Fähigkeit | Wirkung | Abklingzeit | Mana |
|---|---|---|---|
| Erst mal Pause | nach 3 s Stillstand 45 Mana pro Sekunde zusätzlich | keine | 0 |
| Vokabelkarte (Q) | 135 Schaden, ein Wort je Treffer, höchstens 5 | 3,6 s | 40 |
| Schnorren (W) | 100 Schaden, klaut 60 Mana, Schild 220 | 9 s | 40 |
| Rote Laterne (E) | 3 s Kart, Spur verlangsamt um 60 % | 14 s | 50 |
| ¡Solo español! (R) | 5 Wellen je 60 Schaden, 50 % langsamer, am Ende 1 s betäubt und 0,2 s je Wort | 45 s | 90 |

Nach den ersten Testkämpfen angehoben, weil Aron nur 19 % gewann: Schaden, Schild und Abklingzeiten.

### Adi Hü

Leben 1450, Laufen 4,5 m/s, Angriff 74, Rüstung 34, Magieschutz 34, Reichweite 1,75 m. Puls von 60 bis 180 statt Mana.

| Fähigkeit | Wirkung | Abklingzeit | Puls |
|---|---|---|---|
| Auf hundertachtzig | ab Puls 120 je Schlag 28 Schaden mehr. Bei 180 rastet er 4 s aus: 60 % schneller schlagen, trifft alle in 2,4 m, keine Fähigkeiten | keine | steigt auch durch Treffer |
| 20 ab (Q) | 87 Schaden, jede dritte Karte 214. Geht die daneben, rastet er aus | 3 s | +17 |
| Kostprobe (W) | 100 Schaden, hält 1,3 s fest | 11 s | +22 |
| Raucherpause (E) | 2 s unsichtbar, 40 % schneller | 13 s | −54 |
| Freitagabend (R) | Sprung, 8 s Tanzfläche mit 9 Wellen je 39 Schaden, schlägt 35 % schneller | 50 s | 0 |
| Stroboskop (W in der Ultimate) | 90 Schaden, 2 s lang gehen Angriffe daneben | 6 s | +12 |
| Tanzschritt (E in der Ultimate) | 93 Schaden, 4,2 m durch Gegner hindurch | 2,2 s | +7 |

### Robin

Leben 1540, Laufen 4,4 m/s, Angriff 74, Rüstung 40, Magieschutz 36, Reichweite 1,8 m. Kein Mana.

| Fähigkeit | Wirkung | Abklingzeit |
|---|---|---|
| In Gesellschaft | jeder Treffer heilt um 5 % des Schadens je Person im Umkreis von 4,2 m, höchstens sieben | keine |
| Die Runde geht auf dich (Q) | 61 Schaden im Bogen vor ihm, nach 1,4 s kommt die Rechnung mit 108 | 5,5 s |
| Pivot-Tabelle (W) | 80 Schaden, 1,25 s verwirrt | 13 s |
| Vollgas (E) | bis 10 m im Kart, 93 Schaden, schleudert zur Seite, danach 1,4 s um 30 % langsamer | 12 s |
| Auf den Arm genommen (R) | trägt bis 2,5 s, Wurf bis 7 m mit 127 Schaden, bei der Landung 144 für alle in 2,4 m und 0,8 s betäubt | 45 s, daneben 5 s |

Nach den ersten Testkämpfen gesenkt, weil Robin deutlich über 60 % gewann.

### Allgemein

- Laufgeschwindigkeit vorher für alle 4,2
- Kampfdauer zwischen Computern: meist 23 bis 35 Sekunden, ohne Zeitlimit (das kommt mit der Feuerzone in Etappe 4)
- Wiederbelebt mit 45 % Leben nach 3 s im Kreis, Radius 1,7 m, einmal je Champion und Runde. Treffer unterbrechen nicht
- Fähigkeiten dürfen bis 0,4 s vor Ablauf der Abklingzeit gedrückt werden
- Figurenradius: 0,55 m
- Karte: 37 × 29 m, einmal quer laufen dauert knapp 9 Sekunden
- Kamera: Neigung 56°, Abstand 11 bis 26 m, Start bei 19 m
