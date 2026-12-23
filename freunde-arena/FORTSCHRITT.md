# Fortschritt

## Stand

**Etappe 3 (Stilprobe mit Aron) ist fertig und wartet auf das Okay des Nutzers (23.12.2026).** Etappe 1 und 2 sind abgenommen, die Vorschläge für Aron, Adi Hü und Robin sind freigegeben.

Geprüft mit 144 Regel- und Klangtests und 58 Prüfungen im Browser (Chromium), darunter zwölf ganze Kämpfe bis zum Ergebnis.

- Aron, „Magier auf Pump“: eigene Figur mit Kappe, Bart, Karojacke, Bierkrug, Zigarette und Kart. Eigene Bewegungen für Laufen, Fahren, Pause, Treffer, Sieg und Niederlage.
- Fähigkeiten: Erst mal Pause (passiv), Vokabelkarte (Q), Schnorren (W), Rote Laterne (E), ¡Solo español! (R). Dazu eigene Effekte, Symbole, Vokabeln und Sprüche über der Figur.
- Ton: 38 Klänge, alle vom Programm berechnet, mit Entfernung und Seite. Lautstärke in den Einstellungen, M schaltet stumm. Gehört hat sie noch niemand, geprüft sind nur Messwerte.
- Championseite in der Auswahl mit Titel, Geschichte, Stärke und Schwäche. Nur für fertige Champions.
- Menü und Einstellungen passen jetzt auch in kleine Fenster (geprüft bis 1000 × 600).
- Behoben: Beim Championwechsel blieben Texturen im Grafikspeicher liegen.

Noch nicht dabei: Musik (Etappe 6), Zusatzzauber auf D und F, Items, Runden (Etappe 4).

## Offen

- [ ] Okay für Etappe 3: Aussehen, Fähigkeiten und Ton von Aron
- [ ] Rückfrage zu Adi Hüs Aussehen, Einzelheiten in `Freunde.md`
- [ ] Danach Adi Hü und Robin in derselben Qualität, beide vor Etappe 5
- [ ] Okay für `main`: Der Nutzer hat am 23.12.2026 „noch nicht“ gesagt. Das Spiel liegt nur auf dem Arbeitszweig
- [ ] Feinabgleich gehört in Etappe 6. Computer gewinnen mit den Testklassen Magier 47 %, Kämpfer 56 %, Schütze 40 %, Tank 57 %. Spielt Aron statt des Testmagiers: Aron 44 %, Kämpfer 46 %, Schütze 58 %, Tank 52 %
- [ ] Arons Figur hat rund 51.000 Dreiecke samt Umriss und Kart, eine Testfigur 15.000. In Etappe 6 mit acht Figuren messen
- [ ] Edge und Firefox sind nicht getestet, nur Chromium (Grundlage von Chrome und Edge)
- [ ] Fünfte Etappe: 13 Freunde auf sechs Klassen, eine Klasse bekommt also drei
- [ ] Partnerinnen als Gaststars kommen erst später (Nutzer, 23.12.2026)

Geklärt: Angriffsbewegung bleibt A mit Linksklick. Adi Hü wird Assassine. Die Bilder kamen im Chat und dienen nur als Vorlage.

## Etappen

1. Grundlage: abgenommen
2. Kampf mit vier Testklassen, 2 gegen 2: abgenommen
3. Stilprobe: Aron in Endqualität: wartet auf Okay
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
| Kampfgegner | drei zufällige Freunde mit den drei anderen Klassen | jeder Testkampf zeigt alle vier Klassen |
| Langsame Rechner | Auflösung sinkt von selbst bis auf 60 %, wenn die Bildrate unter 52 bleibt | Ziel sind 60 Bilder pro Sekunde |

| Ton | im Programm berechnet statt Tondateien | keine fremden Lizenzen, die Spieldatei bleibt klein |
| Arons Stimme | spanisch klingendes Gebrabbel aus Lauten | keine Sprachaufnahme nötig, klingt auf jedem Rechner gleich |
| Arons normaler Angriff | weggeschnippte Kippe | der Vorschlag nannte keinen, passt zu Arons Pausen |

## Startwerte

| Klasse | Leben | Laufen (m/s) | Angriff | Rüstung | Magieschutz | Reichweite (m) |
|---|---|---|---|---|---|---|
| Magier | 1340 | 4,1 | 50 (Zaubermacht 90) | 24 | 32 | 5,5 |
| Kämpfer | 1680 | 4,3 | 74 | 42 | 36 | 1,8 |
| Schütze | 1440 | 4,2 | 78 | 24 | 28 | 6,2 |
| Tank | 1920 | 4,15 | 60 | 58 | 44 | 1,9 |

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

### Allgemein

- Laufgeschwindigkeit vorher für alle 4,2
- Kampfdauer zwischen Computern: meist 23 bis 35 Sekunden, ohne Zeitlimit (das kommt mit der Feuerzone in Etappe 4)
- Wiederbelebt mit 45 % Leben, Radius 1,7 m
- Fähigkeiten dürfen bis 0,4 s vor Ablauf der Abklingzeit gedrückt werden
- Figurenradius: 0,55 m
- Karte: 37 × 29 m, einmal quer laufen dauert knapp 9 Sekunden
- Kamera: Neigung 56°, Abstand 11 bis 26 m, Start bei 19 m
