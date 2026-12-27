# Auftrag: Freunde-Arena (heißt seit dem 25.12.2026 „Arena 2.0“)

Baue mit mir ein 3D-Arena-Spiel für den Browser. Vorbild für Spielablauf, Kamera, Steuerung und Spielgefühl ist der Arena-Modus von League of Legends. Die Champions sind meine Freunde. Zuerst spiele ich allein gegen den Computer, später spielen wir online gegeneinander.

## So arbeitest du mit mir

- Ich kann nicht programmieren. Sprich Deutsch, erkläre Fachbegriffe kurz und gib mir Befehle immer einzeln zum Kopieren, mit dem Hinweis, was ich danach sehen sollte.
- Technische Entscheidungen triffst du selbst und nennst mir in ein bis zwei Sätzen den Grund. Frag mich nur bei Spielgefühl, Aussehen, Freunden, Kosten und Dingen, die sich schwer rückgängig machen lassen.
- Arbeite in den Etappen unten. Am Ende jeder Etappe startest du das Spiel, prüfst es selbst im Browser mit Screenshots, behebst Fehler und sagst mir dann, was ich ausprobieren soll. Danach wartest du auf mein Okay.
- Sag offen, wenn etwas nicht funktioniert oder schlechter aussieht als geplant. Melde nichts als fertig, was du nicht getestet hast.
- Lege eine `CLAUDE.md` mit Regeln, Befehlen und Aufbau an sowie eine `FORTSCHRITT.md` mit Stand, offenen Punkten und Entscheidungen. Halte beide aktuell, damit wir in einer neuen Sitzung weitermachen können.
- Sichere jeden funktionierenden Stand mit Git, nur lokal. Lade nichts ins Internet hoch, bevor ich zustimme.

**Beginne so:** Lies diesen Auftrag, die Datei `Freunde.md` und den Ordner `freunde-bilder/`, falls vorhanden. Prüfe, was auf meinem Computer installiert ist. Zeig mir dann einen kurzen Plan und höchstens fünf Fragen, die dich wirklich blockieren. Fehlen Angaben zu Freunden, nimm klar benannte Testfiguren und fang trotzdem an.

## Feste Entscheidungen

| Thema | Entscheidung |
|---|---|
| Plattform | Desktop-Browser (Chrome, Edge, Firefox), Maus und Tastatur |
| Match | 4 Teams mit je 2 Spielern, also 8 Champions |
| Auswahl | 12 Freunde zum Start, jeder pro Match nur einmal, keine Bans |
| Partner | vom Computer gesteuert, gleiche Stufe wie die Gegner |
| Schwierigkeit | Leicht, Mittel, Schwer |
| Dauer | 15 bis 20 Minuten für das Siegerteam |
| Aussehen | stilisierte 3D-Fantasy-Figuren mit erkennbaren Merkmalen der Freunde |
| Modelle | kostenlose Modelle und Animationen, angepasst |
| Humor | ernste Fantasy-Optik; Namen, Sprüche und Fähigkeiten enthalten Insider-Witze |
| Online später | privater Raum per Link, ohne Konto, freie Plätze füllt der Computer |

## Spielablauf

1. Hauptmenü: Spiel starten, Schwierigkeit, Champions ansehen, Einstellungen, Übungsmodus.
2. Championauswahl: Ich wähle meinen Champion und auf Wunsch den meines Partners. Der Rest wird zufällig verteilt, ohne Doppelte und ohne zwei gleiche Klassen im selben Team, soweit möglich.
3. Vorbereitungsphase: Gold erhalten, einkaufen, in bestimmten Runden ein Augment wählen.
4. Kampfphase: 2 gegen 2. Bei vier Teams laufen zwei Kämpfe gleichzeitig. Wer früher fertig ist, kann beim anderen Kampf zusehen.
5. Rundenergebnis mit Teamleben und nächster Paarung, dann wieder Schritt 3, bis ein Team übrig ist.
6. Endbildschirm: Platzierung, Schaden, erlittener Schaden, Heilung, Kills, gewählte Augments und Items.

### Teamleben und Runden

- Jedes Team startet mit 100 Teamleben. Das Verliererteam eines Kampfes verliert in Runde 1–4 je 15 Punkte, in Runde 5–7 je 20, in Runde 8–10 je 30 und ab Runde 11 je 35. Bei 0 oder weniger scheidet das Team aus.
- Eine Runde dauert im Schnitt etwa 90 Sekunden, davon rund 30 Sekunden Vorbereitung. Damit dauert ein Match meist 10 bis 13 Runden, also etwa 15 bis 20 Minuten. Weicht die gemessene Dauer ab, passe zuerst die Rundengrenzen und die Phasenlängen an, nicht die Punktwerte 100, 15, 20, 30 und 35.
- Paarungen: Vor einer Wiederholung trifft jedes Team auf jedes andere. Bei drei Teams hat reihum eines ein Freilos und verliert dabei kein Teamleben. Alle Teams erhalten gleich viel Rundengold.
- Fällt ein Champion, kann der Partner ihn wiederbeleben, indem er drei Sekunden in dessen Kreis stehen bleibt. Das geht einmal pro Champion und Runde. Treffer unterbrechen es nicht, der Partner kann dabei aber selbst fallen (geändert vom Nutzer am 23.12.2026). Der Kampf endet, wenn beide eines Teams am Boden liegen.
- Lebenspunkte, Mana und Grundfähigkeiten sind zu Beginn jeder Runde zurückgesetzt. Die Abklingzeit der Ultimate läuft über Runden weiter, die von Blitz gilt für eine volle Runde.
- Stufen steigen mit den Runden. Die Ultimate ist ab Runde 3 verfügbar, damit sie in jedem Match oft vorkommt.

### Schon in der ersten vollständigen Version enthalten

- **Augments** in Silber, Gold und Prismatisch. In den Runden 1, 4, 7 und 10 wähle ich eines von dreien und darf einmal neu würfeln. Alle Spieler bekommen in derselben Runde dieselbe Seltenheit. Starte mit 30 Stück, die Spielweisen verändern und nicht nur Werte erhöhen.
- **Shop** mit Gold und etwa 30 Items für alle Klassen, höchstens sechs pro Champion. Dazu zufällige Wertepakete und prismatische Zufallsitems. Jeder Champion hat Kaufempfehlungen, damit Einsteiger schnell fertig sind. In derselben Vorbereitungsphase lässt sich ein Kauf rückgängig machen.
- **Beschwörerzauber**: Alle starten mit einem Sprung über kurze Distanz (Vorbild: Blitz) und einem kurzen Tempoboost (Vorbild: Flucht). Einzelne Augments ersetzen den Tempoboost.
- **Kartenereignisse**: ein Ring, der gegen Kampfende schrumpft und außerhalb Schaden macht, Pflanzen mit Heilung und kürzeren Abklingzeiten sowie Gaststars. Vor dem Match werden zwei Gaststars gezogen, die in angekündigten Runden mit einer klar sichtbaren Regel eingreifen. Nimm zuerst erfundene Figuren; später können das Freunde oder Haustiere sein.
- **Zwei Karten** zum Start mit unterschiedlichen Mauern und Büschen.

Runen, Vasallen, Türme und Lanes gibt es nicht. Alle Zahlen sind Startwerte und dürfen nach Tests angepasst werden. Sag mir, wenn du eine änderst.

## Steuerung und Kamera

- Schräge Kamera von oben, Zoom mit dem Mausrad, Leertaste zentriert auf meinen Champion, feste oder freie Kamera einstellbar.
- Rechtsklick bewegt oder greift an. Q, W, E und R lösen Fähigkeiten aus, D und F die Beschwörerzauber, 1–6 aktive Items. A mit Linksklick ist Angriffsbewegung, S stoppt.
- Schnelles Auslösen und Auslösen mit Zielanzeige sind wählbar, alle Tasten änderbar.
- Eingaben fühlen sich sofort an: Klickmarkierung, vorgemerkte Fähigkeiten, saubere Wegfindung um Mauern. Das Browsermenü bei Rechtsklick ist im Spiel abgeschaltet.

## Champions

Jeder Champion hat eine Passive, Q, W, E und eine Ultimate auf R. Dazu kommen Name, Titel, Klasse, kurze Hintergrundgeschichte, einige Sprüche als Text, eine Stärke und eine klare Schwäche.

Für jeden Freund gehst du so vor:

1. Lies meine Angaben und sieh dir die Bilder an. Leite daraus Frisur, Haarfarbe, Bart, Brille, Statur und typische Kleidung ab.
2. Schlag Klasse, Fähigkeiten, Stärke und Schwäche vor. Zeig mir immer drei Freunde auf einmal in verständlicher Sprache, ohne Zahlenkolonnen.
3. Baue sie erst ein, wenn ich sie freigegeben habe. Beachte die Tabus in den Angaben. Bei Witzen über Körper, Gesundheit, Herkunft, Religion oder Beziehungen fragst du vorher nach, wenn die Angabe nicht ausdrücklich von mir kommt.

### Klassen

Ziel sind sechs Klassen mit je zwei Freunden. Passt die Verteilung nicht zu den Personen, schlag eine andere vor.

| Klasse | Stark gegen | Schwach gegen | Grund |
|---|---|---|---|
| Assassine | Magier, Schützen | Tanks, Unterstützer | schaltet weiche Ziele schnell aus, scheitert an Schilden und Kontrolle |
| Kämpfer | Tanks, Unterstützer | Schützen, Magier | gewinnt lange Nahkämpfe, wird auf Abstand zermürbt |
| Magier | Kämpfer, Unterstützer | Assassinen, Tanks | viel Flächenschaden, aber kaum Fluchtmöglichkeiten |
| Schütze | Kämpfer, Tanks | Assassinen, Unterstützer | hoher Dauerschaden auf Abstand, sehr verletzlich; Schilde und Verlangsamung bremsen ihn |
| Tank | Assassinen, Magier | Kämpfer, Schützen | hält viel aus und fängt Gegner ein, macht wenig Dauerschaden |
| Unterstützer | Assassinen, Schützen | Magier, Kämpfer | schützt und verstärkt den Partner, hält Flächenschaden und Dauerdruck schlecht aus |

- Diese Vorteile entstehen aus Reichweite, Mobilität, Kontrolle, Schilden und Abklingzeiten. Es gibt keinen versteckten Schadensbonus gegen Klassen.
- Ein Konter ist ein Vorteil und keine Vorentscheidung. Gutes Spiel, Items und Augments können ihn ausgleichen.
- Die beiden Champions einer Klasse spielen sich deutlich verschieden.

### Balance messen

Schreib ein Programm, das Kämpfe ohne Grafik im Schnelldurchlauf mit gleich starken Computergegnern austrägt, mit vielen Teamkombinationen, frühen und späten Runden und getauschten Seiten. Zielwerte:

- Jeder Champion gewinnt insgesamt 45–55 % seiner 2-gegen-2-Kämpfe.
- Im direkten Konter gewinnt die bevorzugte Klasse etwa 55–65 %.
- Matchdauer und Rundenzahl passen zu den Vorgaben oben.

Zeig mir das Ergebnis als kurze Tabelle mit deinen Änderungen. Computergegner spielen anders als Menschen, deshalb zählt am Ende auch mein Eindruck.

### Neue Champions später

Champions, Items, Augments und Gaststars stehen in getrennten, geprüften Datendateien. Fähigkeiten bestehen aus wiederverwendbaren Bausteinen wie Geschoss, Fläche, Sprung, Schild, Betäubung oder Markierung. Ein neuer Freund braucht dann eine Datendatei, ein Modell und höchstens einen neuen Baustein, ohne Umbau des Kerns. Schreib dafür eine Anleitung in `NEUER_CHAMPION.md`.

## Computergegner

Alle Stufen halten sich an dieselben Regeln wie ich, ohne Bonuswerte und ohne Wissen über Verstecktes. Sie unterscheiden sich so:

- **Leicht:** reagiert langsam, zielt ungenau, weicht selten aus, setzt die Ultimate oft schlecht ein.
- **Mittel:** nutzt einfache Kombinationen, weicht manchmal aus, zieht sich bei wenig Leben zurück, kauft sinnvoll ein.
- **Schwer:** zielt vorausschauend, stimmt sich mit dem Partner ab, wählt Ziele klug, spielt um Ring und Pflanzen und kauft passend zum Gegner. Eine menschenähnliche Reaktionszeit bleibt.

Mein Partner greift mit mir an, schützt mich, belebt mich wieder und läuft nicht allein in zwei Gegner. Er reagiert auf einfache Pings wie „Angriff“ und „Rückzug“.

## Grafik, Animation und Ton

- Handgemalt wirkender Fantasy-Stil: kräftige Farben, klare Silhouetten, weiches Licht, dezente Umrisse, leuchtende Effekte. Boden und Umgebung sind ruhiger als die Figuren, damit Kämpfe lesbar bleiben.
- Jede Figur hat Animationen für Stehen, Laufen, Angriff, Q, W, E, R, Betäubung, Tod, Wiederbelebung und Sieg. Übergänge sind weich, und Treffer passen genau zum Moment der Bewegung.
- Fähigkeiten haben Aufladen, Auslösen, Flugbahn und Einschlag. Ultimates sind auffälliger, etwa mit Bodenanzeige, Lichtblitz und leichtem Kamerawackeln. Gefährliche Flächen sind klar erkennbar, auch bei Farbenblindheit.
- Suche kostenlose Modelle, Animationen und Töne, deren Lizenz die Nutzung und Weitergabe in einem Browserspiel erlaubt. Prüfe zuerst KayKit und Quaternius. Trag Quelle und Lizenz jeder Datei in `CREDITS.md` ein. Lass alles weg, dessen Lizenz unklar ist.
- Kostenlose Figuren ähneln sich. Gleiche das mit eigener Frisur, Bart, Brille, Kleidung, Farben, Statur, Waffe und Effektfarbe pro Freund aus. Ich soll jeden ohne Namensschild erkennen.
- Porträts für Auswahl und Anzeige entstehen zunächst als Bild der 3D-Figur. Halte sie austauschbar, damit ich später gemalte Porträts einsetzen kann.
- Baue erst **einen** Champion in Endqualität und zeig ihn mir. Erst nach meiner Freigabe folgen die anderen.
- Zielwert: 60 Bilder pro Sekunde auf einem normalen Laptop, mit drei Grafikstufen.

Die Stilrichtung ist angelehnt, die Inhalte sind eigene. Verwende keine Namen, Figuren, Logos, Symbole, Texte, Töne, Karten oder Dateien von Riot Games. Items, Augments und Zauber bekommen eigene Namen. Nimm auch keine Fähigkeiten-Sets bestehender Champions eins zu eins.

## Technik

Vorschlag: TypeScript, Vite und Three.js für das Spiel, Vitest für Regeltests, Playwright für Browsertests, später Colyseus oder ein ähnlicher WebSocket-Server. Weiche ab, wenn du einen guten Grund hast, und nenne ihn mir.

Diese Punkte sind Pflicht, damit der Online-Modus später keinen Neubau braucht:

- Die Spielregeln laufen getrennt von Grafik, Ton und Browser in festen Zeitschritten. Dasselbe Modul läuft später unverändert auf dem Server.
- Mensch, Computer und später Mitspieler im Netz schicken dieselbe Art von Befehlen, etwa „bewege nach“ oder „setze Q auf“. Die Oberfläche ändert den Spielstand nie direkt.
- Der Zufall kommt aus einem gespeicherten Startwert, damit sich Fehler wiederholen lassen. Der Spielstand lässt sich speichern und übertragen.
- Jeder der acht Plätze kann von einem Menschen oder vom Computer gesteuert werden, auch mitten im Match.
- Schreib automatische Tests für Schaden, Abklingzeiten, Paarungen, Teamleben, Freilos, Wiederbelebung, Gold und Ausscheiden.

## Etappen

1. **Grundlage:** Projekt läuft im Browser, eine Karte, eine Testfigur, Kamera, Bewegung, Wegfindung.
2. **Kampf:** Vier Testfiguren verschiedener Klassen mit allen Fähigkeiten, 2 gegen 2 gegen einfache Computergegner. Hier entscheiden wir, ob es sich gut anfühlt.
3. **Stilprobe:** Ein Freund in Endqualität mit Animationen, Effekten und Ton.
4. **Ganzes Match:** Vier Teams, Runden, Teamleben, Shop, Augments, Beschwörerzauber, Kartenereignisse, Endbildschirm.
5. **Alle 12 Freunde:** in Dreiergruppen vorschlagen, freigeben lassen, einbauen.
6. **Feinschliff:** drei Schwierigkeitsstufen, Balance, zweite Karte, Übungsmodus, kurze Einführung, Leistung. Ab hier ist das Spiel gegen den Computer fertig.
7. **Online-Test:** Server lokal auf meinem Computer, zwei Browserfenster gegeneinander. Der Server entscheidet über alles, die eigene Bewegung wird im Browser vorausberechnet.
8. **Online für Freunde:** privater Raum per Link, 2 bis 8 Menschen, freie Plätze für den Computer, Teamwahl. Bei Verbindungsabbruch übernimmt der Computer, und man kann wieder einsteigen. Nenne mir vor dem Hosten zwei bis drei Anbieter mit aktuellen Kosten und warte auf meine Entscheidung.

Etappe 7 und 8 beginnst du erst auf meine Ansage.

**Geändert vom Nutzer am 27.12.2026:** Statt eines eigenen Servers ist ein Spieler der Host. Das Match läuft in seinem Browser, die anderen verbinden sich direkt mit ihm. Raumliste und Verbindungsaufbau laufen über Firebase, Kampfdaten nie. Die Verbindung bleibt vom Rest getrennt, damit später ein echter Server den Host ersetzen kann. Die Schritte stehen in `FORTSCHRITT.md` unter „Mit Freunden spielen“.

## Fotos und Privates

- Die Originalfotos sind nur Vorlage. Sie bleiben auf meinem Computer, kommen nicht ins fertige Spiel und stehen in `.gitignore`. Dasselbe gilt für `Freunde.md`.
- Lade Fotos zu keinem anderen Dienst hoch.
- Verwende im Spiel nur Spitznamen oder Championnamen, keine Nachnamen, Adressen oder Arbeitgeber.
- Erinnere mich vor Etappe 8 daran, dass alle Freunde mit ihrer Figur einverstanden sein müssen.

## Fertig für den Solo-Modus heißt

- Ich starte das Spiel mit einem Befehl oder Doppelklick und spiele ein komplettes Match ohne Absturz bis zum Endbildschirm.
- Alle 12 Freunde sind spielbar, erkennbar und von mir freigegeben.
- Die drei Stufen spielen sich spürbar unterschiedlich. Bei Schnelldurchläufen schlägt „Schwer“ die Stufe „Mittel“ und „Mittel“ die Stufe „Leicht“ jeweils in mindestens 65 % der Kämpfe.
- Balance, Matchdauer und Bildrate liegen in den Zielwerten, oder du nennst mir die Abweichung.
- Alle Tests laufen durch, und `CREDITS.md` ist vollständig.
