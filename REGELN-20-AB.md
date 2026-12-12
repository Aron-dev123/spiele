# 20 Ab – Spielregeln (Referenz für die Umsetzung)

Dieses Dokument beschreibt das Kartenspiel **„20 Ab“** so, wie unsere Runde es spielt und wie es in
`20ab.html` umgesetzt ist. Ziel: Ein Entwickler ohne Vorwissen soll das Spiel exakt nachbauen können.

Es steht hier nur, was wir tatsächlich besprochen haben bzw. was so im Code steckt. Alles, was unklar,
widersprüchlich oder nie festgelegt wurde, steht gesammelt unter **[Offene Fragen](#16-offene-fragen)**.

---

## ⚠️ 0. Zuerst lesen: Die echten Spielstände sind tabu

**Gilt für jeden, der an diesem Projekt arbeitet – ausdrücklich auch für jeden neuen Claude-Chat.**

In der Firebase-Datenbank stehen die **echten Spielstände unserer Runde**: alle Spieler, alle Spiele,
alle Runden, alle Kontostände, Auszeichnungen und Statistiken. Diese Daten dürfen **auf keinen Fall
verändert, gelöscht, zurückgesetzt oder überschrieben** werden – auch nicht „nur kurz zum Testen“,
auch nicht „nur ein Eintrag“, auch nicht als Nebeneffekt eines Aufräumskripts.

Ausnahme ist **nur**, wenn Aron es **ausdrücklich** für genau diese eine Aktion verlangt. Auch dann vorher
genau beschreiben, was passiert, und auf ein klares Ja warten.

Konkret heißt das:

- **Keine schreibenden Zugriffe** (`set`, `update`, `remove`, `transaction`, `push`) auf die echten Knoten
  `20ab/registry`, `20ab/activeSessions`, `20ab/liveGames`, `20ab/cardStates`, `20ab/lastSessionMovement`.
  Lesen ist in Ordnung.
- **Nie mit echten Spielern testen** (Adi, Rob, Kusi, …). Für Tests eigene Testspieler anlegen und hinterher
  wieder löschen, damit keine Statistik verfälscht wird.
- **Bewährter Testweg:** eine Wegwerf-Kopie der App anlegen, die auf einen eigenen Unterzweig zeigt,
  und nur dort arbeiten:
  1. `20ab.html` nach `20ab_ctest.html` kopieren und darin `"20ab/` durch `"20ab/ctest/` ersetzen.
     (Ein Geschwisterknoten wie `20ab_ctest/` geht nicht – die Firebase-Regeln erlauben nur den
     `20ab`-Teilbaum.)
  2. Nur über `20ab_ctest.html` testen, dort eigene Testspieler (z. B. T1–T5) anlegen.
  3. Aufräumen in dieser Reihenfolge: erst `20ab_ctest.html` löschen und den Tab von der Testseite
     wegnavigieren, **dann** `20ab/ctest` entfernen. Andersherum legt die noch offene Testseite den
     Knoten sofort wieder an.
  4. Zur Absicherung vorher und nachher einen SHA-256 über die echten Knoten bilden und vergleichen.
- Firebase hat **keine Versionierung und kein Undo**. Was dort gelöscht ist, ist weg – außer es gibt ein
  Backup (siehe [Abschnitt 15](#15-backups-der-spielstände)).

---

## 1. Spielziel

Jeder Spieler startet mit **20 Punkten**. Ziel ist es, als Erster auf **0 Punkte oder weniger** zu kommen –
also „20 ab“ zu spielen. Wer Stiche macht, baut Punkte ab; wer leer ausgeht oder als Ansager seine Ansage
verfehlt, läuft nach oben.

## 2. Kartensatz

- Doppeltes **Gaigel-/Binokel-Blatt** (württembergische Variante).
- 4 Farben: **Eichel, Herz, Bollen, Blatt**.
- 5 Werte je Farbe, absteigend: **Ass > 10 > König > Ober > Unter**. (Die 7 wird nicht gespielt.)
- Jede Karte gibt es **zweimal** → 4 × 5 × 2 = **40 Karten**.

| Rang | Kürzel | Wert für den Stichvergleich |
|---|---|---|
| Ass | A | 5 |
| 10 | 10 | 4 |
| König | K | 3 |
| Ober | O | 2 |
| Unter | U | 1 |

Kartenwerte als Augen spielen **keine** Rolle – es zählt nur die **Anzahl der Stiche**.

## 3. Spieleranzahl

- **2 bis 5 Spieler** pro Spiel.
- Bei **genau 5 Spielern** setzt in jeder Runde der Geber aus (siehe [Abschnitt 9](#9-geber-und-aussetzen)).
  Ausnahme: Herz Blind.

## 4. Austeilen

- Jeder Spieler bekommt **6 Karten**, reihum in **2er-Paketen**.
- Die restlichen Karten bilden den **Talon** (Stapel zum Tauschen).
- Talon-Größe = 40 − 6 × (Anzahl Spieler, die Karten bekommen): bei 2 Spielern 28, bei 3 → 22,
  bei 4 → 16, bei 5 → 16 (der Geber bekommt keine Karten, siehe nächster Punkt).
- **Bei 5 Spielern bekommt der aussetzende Geber keine Karten** (festgelegt von Aron, 11.12.2026).
  Damit reicht der Talon (16 Karten) immer für alle Tausche. Wird Herz Blind angesagt, wird neu
  gemischt und an **alle 5** ausgeteilt.

## 5. Ablauf einer Runde

Die Reihenfolge, wie sie im Kartenlos-Modus umgesetzt ist:

1. **Austeilen** (6 Karten pro Spieler, Rest = Talon).
2. **Herz-Blind-Angebot** – nur wenn in der Vorrunde jemand die 50 Punkte von unten überschritten hat
   (siehe [Abschnitt 8](#8-sonderansage-herz-blind)). Wird Herz Blind angesagt, entfallen die Schritte 3–6.
3. **Reizen** – bestimmt Ansager und Ansage (siehe [Abschnitt 7](#7-ansager-und-reizen)).
4. **Trumpf wählen** – der Ansager wählt Eichel, Herz, Bollen oder Blatt.
5. **Wer geht mit?** – nachdem Ansage und Trumpf verkündet sind, wird jeder gefragt und muss sich für
   „Mit“ oder „Raus“ entscheiden, sofern er nicht zum Mitgehen gezwungen ist (siehe 5.1). Haben sich alle
   entschieden, steht das fest – ein späterer Wechsel (z. B. nach dem Tauschen) ist **nicht** erlaubt
   (geklärt mit Aron, 12.12.2026).
6. **Tauschen** – erst danach darf jeder Spieler, der mitgeht, einmal Karten tauschen (siehe 5.2).
7. **6 Stiche spielen** (siehe [Abschnitt 6](#6-stichregeln)).
8. **Wertung** (siehe [Abschnitt 10](#10-punktezählung)).
9. Hat jemand ≤ 0 Punkte → **Spielende** ([Abschnitt 11](#11-spielende)). Sonst wandert der Geber einen
   Platz weiter und die nächste Runde beginnt.

Im **manuellen Modus** (Karten liegen echt auf dem Tisch, die App zählt nur) trägt man pro Runde ein:
Trumpf → Ansager und Ansage (0–6) → Mit/Raus → Stiche je Spieler. Die eingetragenen Stiche müssen sich
**exakt auf 6** summieren.

### 5.1 Pflicht zum Mitgehen

Ein Spieler darf **nicht raus**, wenn mindestens einer dieser Gründe zutrifft
(geprüft mit dem Punktestand **vor** der Runde):

| Grund | Bedingung |
|---|---|
| Eichel-Runde | Trumpf ist Eichel → **alle** müssen mit |
| Herz Blind | **alle** müssen mit, zu fünft auch der Geber – in **jeder** Version der App, auch im manuellen Modus (geklärt mit Aron, 12.12.2026) |
| Ansager | Der Ansager muss immer mit (gilt nicht bei Herz Blind, da gibt es keinen Ansager) |
| Wenig Punkte | Punktestand **≤ 6** |
| Raus-Serie | Schon **2 Runden hintereinander raus** → beim 3. Mal muss er mit |

Außerdem: In einer Runde mit Ansager müssen **mindestens 2 Spieler** mitgehen (Ansager + mindestens
einer). Ohne Ansager muss mindestens **1** mitgehen.

**Raus-Serie im Detail:** Raus → Serie +1. Mit → Serie zurück auf 0. Aussetzen als Geber (5 Spieler)
→ Serie bleibt **unverändert** (zählt weder als raus noch setzt sie zurück).

### 5.2 Tauschen

- Nur Spieler, die **mitgehen**, dürfen tauschen, und zwar **einmal pro Runde**.
- Man gibt bis zu N Karten ab und zieht dieselbe Anzahl vom Talon. „Kein Tausch“ ist erlaubt.
- Maximale Anzahl N hängt von der **Spielerzahl im Spiel** ab:

| Spieler | max. Karten tauschen |
|---|---|
| 2 | 6 |
| 3 | 5 |
| 4 oder 5 | 4 |

- Bei einem Punktestand von **≤ 3** darf **nicht mehr getauscht** werden.
- Erst wenn **alle** Mitspieler getauscht oder „Kein Tausch“ gewählt haben, beginnt der erste Stich.
- Bei Herz Blind wird nicht getauscht.

## 6. Stichregeln

- Es werden **6 Stiche** gespielt (jeder hat 6 Karten).
- Am Stich nehmen nur Spieler teil, die **mitgehen**. Raus-Spieler und der aussetzende Geber legen nichts.
- **Wer spielt an?** Den 1. Stich spielt der **Ansager** an (bei Herz Blind der, der Herz Blind angesagt
  hat). Jeden weiteren Stich spielt der **Gewinner des vorigen Stichs** an.
- **Reihenfolge:** ab dem Anspieler reihum in der Sitzordnung, Raus-Spieler werden übersprungen.
- Die erste Karte eines Stichs legt die **angespielte Farbe** fest.

**Farbzwang und Stichzwang** – welche Karte darf gelegt werden:

1. Hat man die **angespielte Farbe**, muss man sie bedienen.
2. Hat man sie nicht, aber **Trumpf**, muss man Trumpf legen (stechen).
3. Hat man beides nicht, darf man jede Karte legen.

Es gibt **keinen** Zwang, höher zu bedienen oder überzustechen.

**Wer gewinnt den Stich:**

1. Liegt mindestens ein **Trumpf**, gewinnt der **höchste Trumpf**.
2. Sonst gewinnt die **höchste Karte der angespielten Farbe**. Andere Farben können nie gewinnen.
3. Liegen **zwei gleiche Karten** (Doppelblatt), gewinnt die **zuerst gelegte**.

```
gewinner(stich):
  trumpfKarten = Karten im Stich mit Farbe == Trumpf
  pool = trumpfKarten falls nicht leer, sonst Karten mit Farbe == angespielte Farbe
  nimm aus pool die Karte mit höchstem Rang; bei Gleichstand die früher gelegte
```

## 7. Ansager und Reizen

Der **Ansager** sagt an, wie viele Stiche er mindestens macht (die **Ansage**), und bestimmt den Trumpf.
Er muss immer mitgehen. Verfehlt er seine Ansage, wird es teuer (siehe [Abschnitt 10](#10-punktezählung)).

### Reizen (so wird auch am echten Tisch gereizt – geklärt mit Aron, 12.12.2026)

- Reihenfolge: beginnend **rechts vom Geber** (in der App: der nächste Spieler in der Sitzordnung),
  der Geber kommt zuletzt. Ein aussetzender Geber (5 Spieler) reizt nicht mit.
- Wer dran ist, **bietet eine höhere Zahl** als das aktuelle Gebot (1–6) oder sagt **„gut“** (passt).
- **„Gut“ ist nicht endgültig:** Bietet danach jemand höher, ist jeder, der vorher „gut“ gesagt hat,
  in der nächsten Runde des Reizens wieder gefragt.
- Das Reizen endet, wenn es einmal reihum zurück beim Höchstbietenden ist, ohne dass jemand erhöht hat.
  Der Höchstbietende wird Ansager, sein Gebot ist die Ansage.
- **Bietet niemand** (alle sagen „gut“): Die Ansage ist **0** (gibt es auch am echten Tisch, im manuellen Modus eintragbar), Ansager wird der **erste Spieler der
  Reiz-Reihenfolge**. Er wählt trotzdem den Trumpf und muss mit. Mit Ansage 0 kann er nicht „verfehlen“
  – er wird wie ein normaler Mitspieler gewertet.

Anschließend wählt der Ansager den Trumpf (Eichel, Herz, Bollen oder Blatt – Herz Blind ist kein
wählbarer Trumpf beim Reizen).

## 8. Sonderansage Herz Blind

### Wer darf

- Wer mit einer Runde die **50 Punkte von unten überschreitet** (Punktestand vorher **< 50**, nachher
  **≥ 50** – genau 50 reicht, geklärt mit Aron, 12.12.2026), darf **vor dem Reizen der nächsten Runde** Herz Blind ansagen.
- Das geht **bei jedem Überschreiten** – fällt man wieder unter 50 und steigt erneut darüber, darf man
  wieder.
- Überschreiten **mehrere gleichzeitig**, werden sie **der Reihe nach** gefragt: höchste Punktzahl zuerst,
  bei **Gleichstand** entscheidet das **Los** (geklärt mit Aron, 12.12.2026).
- **Lehnt** jemand ab, wird noch in **derselben Runde** der Nächste gefragt.
- **Nimmt** jemand an, bekommen alle, die **noch nicht gefragt** wurden, in der **nächsten Runde** ihre
  Chance – in derselben Reihenfolge, und zwar **vor** neuen Überschreitern dieser Runde. Wer schon gefragt
  wurde und abgelehnt hat, bekommt keine mehr.
- Wer wartet, aber in der Zwischenzeit wieder **unter 50** gefallen ist, verliert seine Chance – ansagen
  kann man nur mit 50 oder mehr Punkten (geklärt mit Aron, 12.12.2026).
- Sagt niemand zu, läuft die Runde normal mit Reizen weiter.

### Was dann gilt

| Regel | bei Herz Blind |
|---|---|
| Trumpf | Herz |
| Multiplikator | **×4** |
| Ansager / Ansage | keiner – es gibt also auch keine Verfehlt-Strafe |
| Mitgehen | **alle** müssen mit, kein Raus |
| Aussetzen bei 5 Spielern | **niemand** setzt aus, alle 5 spielen |
| Tauschen | entfällt |
| Karten sehen | **niemand** sieht seine Karten, man legt einfach eine nach der anderen ab; sichtbar ist eine Karte erst, wenn sie liegt. In der App liegen die eigenen Karten verdeckt vor einem. |
| Farbzwang / Stichzwang | entfallen (man kann nicht bewusst bedienen) – bestätigt von Aron, 12.12.2026 |
| 1. Stich | spielt an, wer Herz Blind angesagt hat; danach wie immer der Stichgewinner |
| Stichgewinner | normale Regel aus Abschnitt 6 mit Herz als Trumpf |

Im **manuellen Modus** kann Herz Blind jederzeit als Trumpf eingetragen werden – die App prüft dort
nicht, ob jemand berechtigt ist. Auch dort müssen alle mit (Raus ist gesperrt), zu fünft auch der Geber.

## 9. Geber und Aussetzen

- Die Geber-Rolle wandert **nach jeder Runde einen Platz weiter** in der Sitzordnung.
- **Erstes Spiel einer Session:** Geber in Runde 1 ist der erste Spieler der Liste.
- **Jedes weitere Spiel:** Geber in Runde 1 ist der **Sieger des vorigen Spiels** – er fängt also nicht an,
  sondern gibt zuerst. Haben mehrere gleichzeitig gewonnen, wird **einer ausgelost**, und zwar einmalig
  beim Spielende (damit alle Geräte denselben sehen). Gilt bei **jeder Spielerzahl**.
- **5 Spieler:** Der Geber **setzt die ganze Runde aus** – keine Punktänderung, keine Auswirkung auf seine
  Raus-Serie. Damit setzt der Sieger des letzten Spiels im neuen Spiel als Erster aus.
- **Ausnahme Herz Blind:** Da setzt niemand aus, auch nicht der Geber.

## 10. Punktezählung

Multiplikator nach Trumpf:

| Trumpf | Multiplikator |
|---|---|
| Eichel | ×1 |
| Bollen | ×1 |
| Blatt | ×1 |
| Herz | ×2 |
| Herz Blind | ×4 |

Wertung pro Spieler nach der Runde:

| Situation | Punktänderung |
|---|---|
| Raus gegangen | 0 (Raus-Serie +1) |
| Ausgesetzt (Geber bei 5 Spielern) | 0 (Raus-Serie unverändert) |
| Mit, **Ansager**, Stiche **< Ansage** | **+ (6 + Ansage) × Multiplikator** – egal wie viele Stiche er trotzdem gemacht hat |
| Mit, mindestens 1 Stich (auch Ansager, der seine Ansage erreicht oder übertroffen hat) | **− Stiche × Multiplikator** |
| Mit, 0 Stiche (kein Ansager, oder Ansager mit Ansage 0) | **+ 6 × Multiplikator** |

```
für jeden Spieler p in der Runde:
  wenn p setzt aus:                    nichts ändern, Raus-Serie unverändert
  wenn p muss mit (Pflicht, 5.1):      status = "mit"
  wenn status == "raus":               raus[p] += 1; weiter
  raus[p] = 0
  wenn p ist Ansager (nicht Herz Blind) und stiche < ansage:
      punkte[p] += (6 + ansage) * mult
  sonst wenn stiche > 0:
      punkte[p] -= stiche * mult
  sonst:
      punkte[p] += 6 * mult
```

Es gibt **keine Obergrenze** nach oben. Negative Werte werden in der Anzeige als 0 dargestellt.

## 11. Spielende

- Nach **jeder Runde** wird geprüft: Hat mindestens ein Spieler **≤ 0 Punkte**, ist das Spiel vorbei.
- **Alle** Spieler mit ≤ 0 sind gemeinsam Sieger.
- Endstände unter 0 werden auf **0** gekappt.

**Geld (fiktiv, wird nicht wirklich ausgezahlt):**

- Jeder **Verlierer** zahlt **Endpunkte × 0,10 €** in den Topf.
- Der Topf wird **gleichmäßig auf alle Sieger** verteilt (auf Cent gerundet).

Beispiel: Endstände A −2, B 0, C 7, D 15 → Sieger A und B (beide auf 0 gekappt).
C zahlt 0,70 €, D zahlt 1,50 € → Topf 2,20 € → A und B bekommen je +1,10 €.

## 12. Sessions

- Eine **Session** ist ein Spieleabend: eine feste Spielergruppe spielt **mehrere Spiele** nacheinander.
- Max. **5 Spieler** pro Session, min. 2. Ein Spieler kann nur in **einer** laufenden Session gleichzeitig sein.
- Die Geldbeträge aller Spiele werden pro Spieler aufsummiert.
- **Spieler ändern** geht nur **zwischen** zwei Spielen, nicht während eines laufenden Spiels.
  Im Kartenlos-Modus muss ein neu hinzugefügter Spieler erst auf seinem Gerät **beitreten**; ausgeteilt
  wird erst, wenn alle beigetreten sind.
- **Session beenden:** Die App zeigt die Bilanz und eine Liste „Wer zahlt wem?“ mit möglichst wenigen
  Zahlungen (der größte Schuldner zahlt jeweils an den größten Gläubiger, bis alles ausgeglichen ist).
  Wird eine Session beendet, während ein Spiel noch läuft, zählt dieses unfertige Spiel **nicht** mit.
- Spieler sind entweder **Stammspieler** oder **Gäste**. Eine Session mit Stammspielern zu starten ist in
  der App per Passwort geschützt (App-Funktion, keine Spielregel).

## 13. Pyramide

Gibt es in 20 Ab **nicht** – die Pyramide stammt aus einem anderen Spiel (geklärt mit Aron, 11.12.2026).

## 14. Sonderfälle

| Fall | Regel |
|---|---|
| Mehrere fallen gleichzeitig auf ≤ 0 | Alle sind Sieger und teilen den Topf (Abschnitt 11) |
| Zwei gleiche Karten im selben Stich | Die zuerst gelegte gewinnt (Abschnitt 6) |
| Niemand bietet beim Reizen | Ansage 0, Ansager ist der Erste der Reiz-Reihenfolge (Abschnitt 7) |
| Ansager mit Ansage 0 macht 0 Stiche | Normale Regel: +6 × Multiplikator (er kann Ansage 0 nicht verfehlen) |
| Ansager übertrifft seine Ansage | Normale Regel: − Stiche × Multiplikator |
| Eichel ist Trumpf | Alle müssen mit (Abschnitt 5.1) |
| 5 Spieler | Geber setzt aus, außer bei Herz Blind (Abschnitt 9) |
| Spieler ≤ 3 Punkte | Darf nicht mehr tauschen (Abschnitt 5.2) |

**Korrekturen in der App** (keine Spielregeln, beeinflussen aber die Rechnung):

- **Runde nachträglich bearbeiten:** Trumpf, Ansager, Ansage, Mit/Raus und Stiche einer früheren Runde
  lassen sich ändern. Alle **folgenden** Runden werden danach automatisch neu durchgerechnet. Wechselt
  der Trumpf von/zu Herz Blind, kommt der Aussetzer (5 Spieler) entsprechend dazu bzw. setzt wieder aus.
- **Punktestand manuell setzen:** Die Stände aller Spieler werden **absolut** auf die eingegebenen Werte
  gesetzt, **alle Raus-Serien gehen auf 0**, danach wird normal weitergerechnet. Landet dabei jemand auf
  ≤ 0, endet das Spiel wie nach einer normalen Runde. Diese Einträge zählen in der Statistik nicht als
  gespielte Runde.
- **Letzte Runde zurücknehmen / wiederherstellen:** Entfernt die letzte Runde (Punkte und Geber rollen
  zurück) bzw. hängt sie unverändert wieder an. Nur während ein Spiel läuft.

## 15. Backups der Spielstände

Firebase hat kein Undo. Deshalb gibt es Sicherungen als Textdateien im Repo.

- **Wann:** Auf Zuruf – Aron sagt „mach ein Backup“, dann wird eins erstellt. Es läuft **nicht** automatisch.
- **Wie:** Das Skript `tools/20ab-snapshot.ps1` ausführen:

  ```
  powershell -ExecutionPolicy Bypass -File "C:\Users\aron\Documents\spiele\tools\20ab-snapshot.ps1"
  ```

  Danach die neue Datei aus `spielstaende/` committen und pushen. Wenn das Skript dabei einen alten
  Snapshot gelöscht hat, diese Löschung mit committen (`git add -A spielstaende`).
- **Das Skript ist rein lesend:** Es macht genau einen HTTP-GET auf die Datenbank und schreibt nur eine
  lokale Datei. Es kann die Spielstände nicht verändern.
- **Ablage:** `spielstaende/20ab-stand_<datum>_<uhrzeit>.txt`. Es bleiben die **letzten 5** Snapshots, ältere
  löscht das Skript automatisch.
- **Aufbau einer Snapshot-Datei:**
  - oben eine lesbare Übersicht (Bestenliste mit Kontoständen, Spiele/Siege/Runden je Spieler,
    Spieler-IDs, Liste aller Spiele),
  - unten unter der Zeile `ROHDATEN` der **vollständige Datenbankinhalt als JSON**. **Nur** dieser Block
    erlaubt ein echtes Wiederherstellen.
- **Nach dem Erstellen prüfen:** Der JSON-Block muss sich fehlerfrei einlesen lassen, und Spieler- und
  Spielanzahl sollten mit dem vorigen Snapshot zusammenpassen (es sollten keine Spieler verschwinden).
- **Wiederherstellen:** Es gibt bewusst **kein** Restore-Skript. Zurückspielen überschreibt den aktuellen
  Stand und darf nur nach ausdrücklicher Absprache mit Aron passieren. Ablauf steht in
  `tools/README-backup.md`.
- Daneben gibt es `tools/20ab-backup.ps1` (JSON nach `backups/`, nicht im Repo). Das läuft nicht
  automatisch und wird im Alltag nicht genutzt.

## 16. Offene Fragen

Diese Punkte sind nie eindeutig festgelegt worden oder widersprechen sich. Bitte vor einer
Neu-Implementierung klären.

1. ~~**Pyramide**~~ – geklärt: gehört zu einem anderen Spiel (Abschnitt 13).
2. ~~**Herz Blind bei Gleichstand**~~ – geklärt (12.12.2026): der Reihe nach fragen; wer bei einer Zusage noch
   nicht gefragt wurde, ist in der nächsten Runde dran (Abschnitt 8).
3. ~~**Herz Blind – niedrigere Punktzahl**~~ – geklärt: gleiche Regel wie Punkt 2.
4. ~~**Herz Blind – genau 50**~~ – geklärt: genau 50 reicht.
5. ~~**Herz Blind – Farbzwang und Tauschen**~~ – bestätigt: entfallen, man sieht seine Karten ja nicht.
6. ~~**Herz Blind im manuellen Modus**~~ – geklärt: niemand darf raus, auch der Geber zu fünft nicht.
7. ~~**Reizen am echten Tisch**~~ – geklärt: wird genauso gereizt.
8. ~~**Ansage 0**~~ – geklärt: gibt es, ist jetzt auch im manuellen Modus eintragbar.
9. ~~**Regeltext zum Reizen**~~ – erledigt: Der Regeln-Screen der App sagt jetzt, dass „gut“ nicht endgültig ist.
10. ~~**Talon reicht nicht**~~ – geklärt durch Punkt 11.
11. ~~**Aussetzender Geber und Karten**~~ – geklärt: Der Geber bekommt bei 5 Spielern **keine** Karten; bei
    Herz Blind wird neu an alle 5 ausgeteilt (Abschnitt 4).
12. ~~**Raus nach dem Tauschen**~~ – geklärt: nicht erlaubt. Erst entscheiden alle Mit/Raus, dann wird getauscht.
13. ~~**„Rechts vom Geber“**~~ – geklärt: Der Nächste in der Liste sitzt rechts, also gegen den Uhrzeigersinn
    (so auch in der Tischansicht).
14. ~~**Herz Blind – Wartende und neue Überschreiter**~~ – geklärt: zuerst die Wartenden, dann die neuen.
15. ~~**Herz Blind – Wartender wieder unter 50**~~ – geklärt: die Chance verfällt.

Zurzeit sind keine Fragen offen.

## 17. Beispielrunden zum Nachrechnen

4 Spieler in Sitzordnung **A, B, C, D**. Alle starten mit 20 Punkten, Raus-Serie 0.
Erstes Spiel der Session → Geber in Runde 1 ist A. Das Tauschen ändert die Wertung nicht und ist
weggelassen.

### Runde 1 – Ansager verfehlt bei Herz (×2)

- **Geber:** A. **Reiz-Reihenfolge:** B, C, D, A.
- **Reizen:**
  B bietet 2 → C sagt gut → D bietet 3 (damit sind alle „gut“ wieder offen) → A sagt gut →
  B sagt gut → C ist **erneut** dran und sagt gut → es wäre wieder D dran, der Höchstbietende → Ende.
  **Ansager D, Ansage 3.**
- **Trumpf:** D wählt **Herz** (×2).
- **Wer geht mit:** D muss (Ansager). A mit, **B raus**, C mit.
- **Stiche:** A 3, C 1, D 2 (Summe 6).

| Spieler | Rechnung | Neu | Raus-Serie |
|---|---|---|---|
| A | 3 Stiche: −3 × 2 = −6 | **14** | 0 |
| B | raus | **20** | 1 |
| C | 1 Stich: −1 × 2 = −2 | **18** | 0 |
| D | Ansager, 2 < 3: +(6 + 3) × 2 = +18 | **38** | 0 |

### Runde 2 – Eichel, alle müssen mit, zweimal 0 Stiche

- **Geber:** B. **Reiz-Reihenfolge:** C, D, A, B.
- **Reizen:** C bietet 2 → D gut → A gut → B gut → zurück bei C → Ende. **Ansager C, Ansage 2.**
- **Trumpf:** C wählt **Eichel** (×1) → **alle** müssen mit.
- **Stiche:** A 0, B 4, C 2, D 0.

| Spieler | Rechnung | Neu | Raus-Serie |
|---|---|---|---|
| A | 0 Stiche: +6 × 1 | **20** | 0 |
| B | 4 Stiche: −4 | **16** | 0 (zurückgesetzt) |
| C | Ansager, 2 ≥ 2 → normal: −2 | **16** | 0 |
| D | 0 Stiche: +6 | **44** | 0 |

### Runde 3 – D überschreitet die 50

- **Geber:** C. **Reiz-Reihenfolge:** D, A, B, C.
- **Reizen:** D sagt gut → A bietet 1 → B gut → C gut → D gut → zurück bei A → Ende.
  **Ansager A, Ansage 1.**
- **Trumpf:** A wählt **Blatt** (×1).
- **Wer geht mit:** A muss (Ansager). **B raus**, C mit, D mit.
- **Stiche:** A 1, C 5, D 0.

| Spieler | Rechnung | Neu | Raus-Serie |
|---|---|---|---|
| A | Ansager, 1 ≥ 1 → normal: −1 | **19** | 0 |
| B | raus | **16** | 1 |
| C | 5 Stiche: −5 | **11** | 0 |
| D | 0 Stiche: +6 | **50** | 0 |

**Stand nach Runde 3:** A 19 · B 16 · C 11 · D 50

**Folgen für Runde 4:**

- Geber ist **D**.
- D ging von **44 (< 50) auf 50 (≥ 50)** → D hat die 50 von unten überschritten und bekommt vor dem
  Reizen das **Herz-Blind-Angebot**. Er ist der einzige Überschreiter, also gibt es keine Auslosung.
- B hat Raus-Serie 1 und dürfte in Runde 4 noch einmal raus. Danach (Serie 2) müsste er in Runde 5 mit.
- Niemand hat ≤ 0 Punkte → das Spiel geht weiter. Niemand hat ≤ 6 → keiner muss wegen Punkten mit.
