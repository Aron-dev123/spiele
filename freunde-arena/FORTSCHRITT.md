# Fortschritt

## Stand

**Etappe 1 (Grundlage) ist vom Nutzer abgenommen (23.12.2026).** Tempo, Kameraabstand und Blickwinkel passen, auf seinem Rechner läuft das Spiel mit 60 Bildern pro Sekunde.

Fertig und geprüft (28 Regeltests, 23 Prüfungen im Browser mit Chromium):

- Startet per Doppelklick aus einer einzigen Datei, `dist/Freunde-Arena.html`.
- Auswahl mit allen 13 Freunden. Alle sind Testfiguren: Aussehen und Farben sind Platzhalter ohne Bezug zur Person.
- Karte „Herbsthof“ mit Mauern, Säulen, Felsen und vier Gebüschen, für beide Seiten gleich.
- Laufen per Rechtsklick (auch gehalten), Stopp, Angriffsbewegung (läuft bisher nur, Gegner gibt es ab Etappe 2).
- Kürzeste Wege um Mauern. Klicks in eine Mauer führen an ihren Rand.
- Kamera fest oder frei, Zoom, Zentrieren.
- Pause, drei Grafikstufen, änderbare Tasten, gespeicherte Einstellungen.
- Passwortabfrage beim Start und eine Karte auf der Startseite `index.html` (Spiel 07, weil Nummer 06 auf dem Zweig `claude/stuggi-kart` vergeben ist).

## Offen

- [ ] Angriffsbewegung: Soll A allein sofort zum Mauszeiger loslaufen oder erst A mit Linksklick wie im Auftrag? Ab Etappe 2 wird unterwegs angegriffen
- [ ] Edge und Firefox sind nicht getestet, nur Chromium (Grundlage von Chrome und Edge)
- [ ] Okay für `main`: Erst danach ist das Spiel auf der Webseite zu sehen. Bis dahin liegt es auf dem Arbeitszweig
- [ ] Fotos: hochladen oder nur beschreiben?
- [ ] Angaben zu den Freunden (`Freunde.md` ist noch leer)
- [ ] Fünfte Etappe: 13 Freunde auf sechs Klassen, eine Klasse bekommt also drei

## Etappen

1. Grundlage: abgenommen
2. Kampf mit vier Testklassen, 2 gegen 2
3. Stilprobe: ein Freund in Endqualität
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
| Langsame Rechner | Auflösung sinkt von selbst bis auf 60 %, wenn die Bildrate unter 52 bleibt | Ziel sind 60 Bilder pro Sekunde |

## Startwerte

- Laufgeschwindigkeit aller Testfiguren: 4,2 m pro Sekunde
- Figurenradius: 0,55 m
- Karte: 37 × 29 m, einmal quer laufen dauert knapp 9 Sekunden
- Kamera: Neigung 56°, Abstand 11 bis 26 m, Start bei 19 m
