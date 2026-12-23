# Fortschritt

## Stand

**Etappe 2 (Kampf) ist fertig und wartet auf das Okay des Nutzers (23.12.2026).** Etappe 1 ist abgenommen.

Geprüft mit 63 Regeltests und 44 Prüfungen im Browser (Chromium), darunter zwölf ganze Kämpfe bis zum Ergebnis.

- 2 gegen 2: du und ein Computerpartner gegen zwei Computergegner. Jede der vier Testklassen (Magier, Kämpfer, Schütze, Tank) ist genau einmal dabei, die drei anderen Freunde werden ausgelost.
- Normale Angriffe mit Ausholen, dazu Q, W, E, R und eine passive Fähigkeit je Klasse. Leben, Mana, Abklingzeiten.
- Drei Auslösearten: beim Loslassen mit Zielanzeige (Standard), sofort, mit Linksklick.
- Betäubt, festgehalten, verlangsamt, Schild, Stoß und Heranziehen, Sprünge, unaufhaltsam.
- Gebüsch versteckt. Wer daraus angreift, ist eine Sekunde lang zu sehen.
- Wiederbeleben: drei Sekunden ungestört im Kreis des Partners stehen, jedes weitere Mal 1,5 Sekunden länger.
- Lebensbalken, Schadenszahlen, Fähigkeitenleiste mit Hinweistexten, Countdown und Ergebnis mit Statistik.
- Startet weiter per Doppelklick aus einer Datei.

Noch nicht dabei: Ton (Etappe 3), Zusatzzauber auf D und F, Items, Runden (Etappe 4).

## Offen

- [ ] Okay für Etappe 2
- [ ] Freigabe der Vorschläge für Aron, Adi Hü und Robin, vor Etappe 3
- [ ] Okay für `main`: Erst danach ist das Spiel auf der Webseite zu sehen. Bis dahin liegt es auf dem Arbeitszweig
- [ ] Feinabgleich der Klassen gehört in Etappe 6. Stand jetzt gewinnen Computer mit Magier 48 %, Kämpfer 57 %, Schütze 38 %, Tank 57 % ihrer Kämpfe
- [ ] Edge und Firefox sind nicht getestet, nur Chromium (Grundlage von Chrome und Edge)
- [ ] Fünfte Etappe: 13 Freunde auf sechs Klassen, eine Klasse bekommt also drei

Geklärt: Angriffsbewegung bleibt A mit Linksklick. Fotos werden nicht hochgeladen, Beschreibungen reichen. Reihenfolge der ersten drei: Aron, Adi Hü, Robin, alle drei vor Etappe 5.

## Etappen

1. Grundlage: abgenommen
2. Kampf mit vier Testklassen, 2 gegen 2: wartet auf Okay
3. Stilprobe: Aron in Endqualität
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

## Startwerte

| Klasse | Leben | Laufen (m/s) | Angriff | Rüstung | Magieschutz | Reichweite (m) |
|---|---|---|---|---|---|---|
| Magier | 1340 | 4,1 | 50 (Zaubermacht 90) | 24 | 32 | 5,5 |
| Kämpfer | 1680 | 4,3 | 74 | 42 | 36 | 1,8 |
| Schütze | 1440 | 4,2 | 78 | 24 | 28 | 6,2 |
| Tank | 1920 | 4,15 | 60 | 58 | 44 | 1,9 |

- Laufgeschwindigkeit vorher für alle 4,2
- Kampfdauer zwischen Computern: meist 23 bis 35 Sekunden, ohne Zeitlimit (das kommt mit der Feuerzone in Etappe 4)
- Wiederbelebt mit 45 % Leben, Radius 1,7 m
- Fähigkeiten dürfen bis 0,4 s vor Ablauf der Abklingzeit gedrückt werden
- Figurenradius: 0,55 m
- Karte: 37 × 29 m, einmal quer laufen dauert knapp 9 Sekunden
- Kamera: Neigung 56°, Abstand 11 bis 26 m, Start bei 19 m
