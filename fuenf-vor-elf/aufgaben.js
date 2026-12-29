// Anleitungen, Challenges, Joker und Zielaufgaben von „Fünf vor elf“.
// Hier steht nichts Geheimes. Begriffe und Fragen liegen in inhalte.js.
(function (w, f) { const m = f(); if (typeof module === "object" && module.exports) module.exports = m; else w.FVE_AUFGABEN = m; })(typeof self !== "undefined" ? self : this, () => {
  "use strict";

  // ---------- Feldarten ----------
  const FELDER = {
    erklaeren: {
      name: "Erklären", kurz: "Beschreibe den Begriff mit Worten, ohne die verbotenen Wörter.",
      so: ["Eine Person sieht den Begriff und darunter vier verbotene Wörter.",
        "Sie beschreibt ihn mit Worten, das eigene Team rät. Raten darf man so oft man will.",
        "Verboten sind der Begriff selbst, Teile davon und die vier Wörter auf der Karte. Auch Übersetzungen, Buchstabieren, „reimt sich auf“ und Gesten sind nicht erlaubt.",
        "Jemand aus dem anderen Team schaut mit aufs Handy und passt auf. Rutscht ein verbotenes Wort heraus, ist der Zug vorbei."],
      geschafft: "Das Team sagt den Begriff, bevor die Zeit um ist.",
    },
    zeichnen: {
      name: "Zeichnen", kurz: "Zeichne den Begriff auf Papier, ohne Buchstaben und Zahlen.",
      so: ["Eine Person sieht den Begriff und legt das Handy verdeckt weg.",
        "Sie zeichnet auf Papier, das eigene Team rät laut mit.",
        "Buchstaben, Zahlen, Reden und Gesten sind verboten. Pfeile und einkreisen ist erlaubt.",
        "Zusammengesetzte Wörter darf man in Teilen zeichnen. Nicken ist erlaubt, wenn ein Teil stimmt."],
      geschafft: "Das Team sagt den Begriff, bevor die Zeit um ist.",
    },
    pantomime: {
      name: "Pantomime", kurz: "Spiele den Begriff vor, ohne einen Ton.",
      so: ["Eine Person sieht den Begriff und legt das Handy verdeckt weg.",
        "Sie spielt ihn mit Händen, Gesicht und Körper vor, das eigene Team rät laut mit.",
        "Reden, Geräusche und auf Gegenstände im Raum zeigen ist verboten.",
        "Nicken und Kopfschütteln sind erlaubt."],
      geschafft: "Das Team sagt den Begriff. Eine sehr ähnliche Umschreibung zählt auch, das andere Team entscheidet.",
    },
    wissen: {
      name: "Wissen", kurz: "Beantwortet zusammen eine Frage zu Essen, Alltag oder Allgemeinwissen.",
      so: ["Jemand aus dem anderen Team nimmt das Handy und liest die Frage laut vor.",
        "Euer Team darf sich beraten und gibt eine gemeinsame Antwort. Die erste endgültige Antwort zählt.",
        "Bei „Leicht“ gibt es vier Antworten zur Auswahl. Bei „Mittel“ und „Knifflig“ müsst ihr selbst darauf kommen.",
        "Nachschauen im Internet ist verboten."],
      geschafft: "Die Antwort stimmt. Bei kleinen Abweichungen entscheidet das andere Team.",
    },
    datum: {
      name: "Wann war das?", kurz: "Alle Teams tippen, an welchem Tag 2026 etwas passiert ist.",
      so: ["Lest die Frage laut vor. Es geht immer um einen Tag im Jahr 2026.",
        "Das Team, das am Zug ist, stellt sein Datum auf dem Zeitstrahl ein. Dann wird der Tipp verdeckt und das Handy weitergegeben.",
        "Haben alle getippt, zeigt das Handy die Lösung."],
      geschafft: "Das Team, das näher dran ist, zieht 3 Felder vor. Sind beide gleich nah, ziehen beide.",
    },
    alle: {
      name: "Alle raten", kurz: "Eine Person macht es vor, alle Teams raten gleichzeitig.",
      so: ["Das Handy wählt, ob erklärt, gezeichnet oder vorgespielt wird. Es gelten die Regeln dieser Aufgabe.",
        "Eine Person aus dem Team am Zug macht es vor. Alle anderen raten durcheinander, auch die Gegner.",
        "Wer den Begriff zuerst sagt, holt die Felder für das eigene Team."],
      geschafft: "Das schnellste Team zieht vor. Errät ihn niemand, bleiben alle stehen.",
    },
  };

  // ---------- Joker ----------
  // Jedes Team hat jeden Joker einmal pro Spiel.
  const JOKER = {
    tausch: { name: "Neuer Begriff", kurz: "Tauscht den Begriff oder die Wissensfrage gegen eine neue.", wann: "Bevor die Zeit läuft. Der neue Begriff ist gleich schwer und muss gespielt werden." },
    zeit: { name: "Mehr Zeit", kurz: "Gibt 30 Sekunden dazu.", wann: "Solange die Zeit läuft." },
    feld: { name: "Andere Aufgabe", kurz: "Ihr sucht euch aus, ob ihr erklärt, zeichnet, vorspielt oder eine Wissensfrage nehmt.", wann: "Vor dem Zug, wenn euch das Feld nicht passt." },
  };

  // ---------- Was braucht ihr? ----------
  const MATERIAL = {
    wuerfel: "Würfel", uno: "Uno-Karten", karten: "Kartenspiel", becher: "Becher", flasche: "Plastikflasche",
    muenze: "Münzen", ballon: "Luftballons", klopapier: "Klopapier", kekse: "Kekse", kueche: "Blindprobe aus der Küche",
  };

  // ---------- Challenges ----------
  // extra: Hilfe auf dem Handy (buchstabe, kategorie, blind, lied, zungenbrecher, schaetzen, merken, zeitgefuehl, reaktion), zeit: Stoppuhr in Sekunden
  const C = (id, name, wer, braucht, so, sieg, mehr) => Object.assign({ id, name, wer, braucht, so, sieg, material: [] }, mehr);
  const CHALLENGES = [
    C("papierkugel", "Papierkugel in den Becher", "Alle, abwechselnd", "Einen Becher und Papier", ["Knüllt aus Papier eine kleine Kugel und stellt den Becher zwei große Schritte weit weg.", "Die Teams werfen abwechselnd, im Team wechselt ihr euch ab.", "Jedes Team hat sechs Würfe."], "Wer öfter trifft. Bei Gleichstand wirft jedes Team noch einmal, bis eins vorn liegt.", { material: ["becher"] }),
    C("stadt-land", "Stadt, Land, Fluss", "Alle, jedes Team schreibt zusammen", "Papier und Stifte", ["Jedes Team schreibt die Spalten Stadt, Land, Fluss, Essen und Tier auf ein Blatt.", "Tippt auf „Buchstabe“. Alles muss mit diesem Buchstaben beginnen.", "Wer alle fünf Spalten voll hat, ruft „Stopp“. Dann legen alle den Stift weg."], "Jedes richtige Wort zählt einen Punkt, ein Wort, das nur ein Team hat, zwei. Die meisten Punkte gewinnen.", { extra: "buchstabe" }),
    C("blind", "Blind zeichnen", "Eine Person zeichnet, der Rest rät", "Papier und Stifte", ["Aus jedem Team schaut eine Person auf das Handy und merkt sich den Begriff.", "Beide schließen die Augen und zeichnen gleichzeitig los. Schummeln verboten.", "Die anderen raten beim Zuschauen, aber nur bei der Zeichnung des eigenen Teams."], "Das Team, das den Begriff zuerst errät.", { extra: "blind" }),
    C("drei-sechser", "Drei Sechser", "Eine Person je Team", "Würfel, am besten einen je Team", ["Beide würfeln gleichzeitig, so schnell sie können.", "Jede Sechs zählt. Ruft laut mit.", "Habt ihr nur einen Würfel, würfelt ihr abwechselnd."], "Wer zuerst drei Sechser gewürfelt hat.", { material: ["wuerfel"] }),
    C("blitz-uno", "Blitz-Uno", "Alle", "Uno-Karten", ["Jede Person bekommt nur drei Karten. Sonst gelten die normalen Uno-Regeln.", "Setzt euch so hin, dass die Teams abwechselnd dran sind.", "Bei der letzten Karte „Uno“ rufen nicht vergessen."], "Das Team, aus dem jemand zuerst alle Karten los ist.", { material: ["uno"] }),
    C("nah-an-21", "Nah an 21", "Eine Person je Team", "Einen Würfel", ["Ihr würfelt nacheinander und zählt eure Augen zusammen.", "Nach jedem Wurf entscheidet ihr: weiter oder aufhören?", "Wer über 21 kommt, ist raus."], "Wer am nächsten an 21 liegt. Bei Gleichstand noch einmal.", { material: ["wuerfel"] }),
    C("hoeher-tiefer", "Höher oder tiefer", "Alle, Team gegen Team", "Ein Kartenspiel", ["Mischt und deckt eine Karte auf. Ein Team sagt, ob die nächste höher oder tiefer ist.", "Stimmt es, sagt es weiter an. Ist es falsch oder die Karte gleich hoch, ist das andere Team dran.", "Jedes Team hat drei Versuche."], "Das Team mit der längsten Serie richtiger Ansagen.", { material: ["karten"] }),
    C("flasche", "Flasche werfen", "Eine Person je Team", "Eine Plastikflasche, zu einem Drittel voll", ["Werft die Flasche so, dass sie sich in der Luft einmal dreht und wieder auf dem Boden steht.", "Ihr werft abwechselnd.", "Der Deckel muss zu sein."], "Wer die Flasche zuerst zum Stehen bringt. Das andere Team darf nachziehen, wenn es einen Wurf weniger hatte.", { material: ["flasche"] }),
    C("schnick", "Schere, Stein, Papier", "Eine Person je Team", "Nichts", ["Zählt zusammen „Schere, Stein, Papier“ und zeigt gleichzeitig.", "Stein schlägt Schere, Schere schlägt Papier, Papier schlägt Stein.", "Gleichstand zählt nicht."], "Wer zuerst drei Runden gewonnen hat."),
    C("summen", "Lied summen", "Eine Person summt, der Rest rät", "Nichts", ["Ein Team nimmt das Handy. Eine Person summt das Lied, das eigene Team rät. Text ist verboten.", "Erraten? Dann tippt auf „Nächstes Lied“. Kennt ihr ein Lied nicht, tippt auch weiter.", "Jedes Team hat 45 Sekunden."], "Das Team mit den meisten erratenen Liedern.", { extra: "lied", zeit: 45 }),
    C("nennen", "Reihum nennen", "Alle, die Teams abwechselnd", "Nichts", ["Das Handy gibt ein Thema vor.", "Die Teams nennen abwechselnd etwas, das dazu passt. Nichts darf doppelt vorkommen.", "Wer länger als fünf Sekunden überlegt, verliert die Runde."], "Das Team, dem zuletzt noch etwas einfällt.", { extra: "kategorie" }),
    // Weitere Vorschläge
    C("reaktion", "Schnelle Finger", "Eine Person je Team", "Nur dieses Handy", ["Legt das Handy zwischen euch. Jedes Team hat seine eigene Hälfte.", "Wartet, bis der Bildschirm grün wird, und tippt dann sofort auf eure Hälfte.", "Wer zu früh tippt, verliert die Runde."], "Wer zuerst drei Runden gewonnen hat. Das Handy zählt mit.", { extra: "reaktion" }),
    C("zeitgefuehl", "Zwanzig Sekunden", "Eine Person je Team", "Nur dieses Handy", ["Nacheinander: Tippt auf „Start“ und schätzt, wann genau 20 Sekunden um sind. Dann tippt auf „Stopp“.", "Die Uhr ist dabei nicht zu sehen. Die anderen dürfen ablenken, aber nicht anfassen.", "Mitzählen ist erlaubt, auf eine Uhr schauen nicht."], "Wer näher an 20 Sekunden ist. Das Handy zeigt am Ende beide Zeiten.", { extra: "zeitgefuehl" }),
    C("schaetzen", "Schätzduell", "Alle", "Papier und Stifte", ["Lest die Frage laut vor. Die Antwort ist immer eine Zahl.", "Jedes Team schreibt eine Zahl auf und deckt sie gleichzeitig auf.", "Danach tippt ihr auf „Antwort zeigen“."], "Das Team, dessen Zahl näher dran ist.", { extra: "schaetzen" }),
    C("merken", "Alles gemerkt?", "Alle", "Papier und Stifte", ["Tippt auf „Los“. Das Handy zeigt 20 Sekunden lang zwölf Wörter, alle schauen hin.", "Danach schreibt jedes Team eine Minute lang auf, was es noch weiß.", "Mitschreiben, solange die Wörter zu sehen sind, ist verboten."], "Das Team mit den meisten richtigen Wörtern.", { extra: "merken", zeit: 60 }),
    C("zungenbrecher", "Zungenbrecher", "Eine Person je Team", "Nichts", ["Das Handy zeigt einen Zungenbrecher. Beide dürfen ihn einmal leise lesen.", "Sagt ihn nacheinander dreimal schnell hintereinander auf.", "Die anderen achten auf Fehler."], "Wer weniger Fehler macht. Bei Gleichstand gewinnt, wer schneller war.", { extra: "zungenbrecher" }),
    C("blinzeln", "Blinzelduell", "Eine Person je Team", "Nichts", ["Setzt euch gegenüber und schaut euch in die Augen.", "Auf „Los“ darf niemand mehr blinzeln.", "Die anderen beobachten genau. Anpusten ist verboten, Grimassen sind erlaubt."], "Wer später blinzelt. Zwei gewonnene Runden reichen."),
    C("nicht-lachen", "Wer lacht, verliert", "Eine Person je Team", "Nichts", ["Setzt euch gegenüber.", "Abwechselnd dürft ihr einen Witz erzählen, Grimassen schneiden oder Quatsch machen.", "Anfassen ist verboten."], "Wer zuletzt noch nicht gelacht oder gegrinst hat."),
    C("einbein", "Flamingo", "Eine Person je Team", "Etwas Platz", ["Stellt euch auf ein Bein und schließt die Augen.", "Hüpfen und Festhalten sind verboten.", "Wer den zweiten Fuß absetzt oder die Augen öffnet, ist raus."], "Wer länger steht."),
    C("daumen", "Daumenringen", "Eine Person je Team", "Nichts", ["Hakt die Finger der rechten Hände ineinander, die Daumen zeigen nach oben.", "Versucht, den Daumen der anderen Person nach unten zu drücken und dort drei Sekunden zu halten.", "Der Rest der Hand bleibt ruhig."], "Wer zuerst zwei Runden gewonnen hat."),
    C("puste", "Pustefußball", "Eine Person je Team", "Einen Tisch und eine kleine Papierkugel", ["Setzt euch gegenüber an den Tisch und legt die Papierkugel in die Mitte.", "Pustet sie über die Tischkante der anderen Seite. Hände bleiben unter dem Tisch.", "Nach jedem Tor kommt die Kugel wieder in die Mitte."], "Wer zuerst drei Tore hat."),
    C("tictactoe", "Tic-Tac-Toe", "Eine Person je Team", "Papier und Stifte", ["Zeichnet ein Gitter aus drei mal drei Feldern.", "Setzt abwechselnd Kreuz und Kreis. Drei in einer Reihe gewinnen.", "Wechselt nach jeder Runde, wer anfängt."], "Wer zuerst zwei Runden gewonnen hat. Nach fünf Unentschieden entscheidet Schere, Stein, Papier."),
    C("stirn", "Zettel auf der Stirn", "Eine Person je Team", "Papier und etwas Klebeband", ["Jedes Team schreibt für das andere eine bekannte Person oder Figur auf einen Zettel und klebt ihn auf die Stirn.", "Fragt abwechselnd Fragen, die man mit Ja oder Nein beantworten kann.", "Bei „Ja“ dürft ihr weiterfragen, bei „Nein“ ist die andere Person dran."], "Wer die eigene Figur zuerst errät. Nach vier Minuten endet es unentschieden.", { zeit: 240 }),
    C("koffer", "Kofferpacken", "Alle, die Teams abwechselnd", "Nichts", ["Die erste Person sagt: „Ich packe meinen Koffer und nehme mit …“ und nennt eine Sache.", "Die nächste wiederholt alles und hängt etwas Neues an.", "Vorsagen ist verboten."], "Wer als Erstes etwas vergisst, verliert für sein Team."),
    C("wortkette", "Wortkette", "Alle, die Teams abwechselnd", "Nichts", ["Beginnt mit einem zusammengesetzten Wort, zum Beispiel „Haustür“.", "Das nächste Wort beginnt mit dem letzten Teil: „Türschloss“, dann „Schlossgarten“ und so weiter.", "Länger als zehn Sekunden überlegen oder ein Wort doppelt nennen zählt als Fehler."], "Das Team, das zuletzt noch ein Wort findet."),
    C("boese-eins", "Böse Eins", "Eine Person je Team", "Einen Würfel", ["Wer dran ist, würfelt so oft er will und zählt die Augen zusammen.", "Wer aufhört, darf die Punkte behalten. Kommt eine Eins, ist alles aus dieser Runde weg.", "Jede Person ist dreimal dran."], "Wer am Ende mehr Punkte hat.", { material: ["wuerfel"] }),
    C("sortieren", "Karten sortieren", "Eine Person je Team", "Ein Kartenspiel", ["Mischt gut und gebt jedem Team die Hälfte der Karten.", "Auf „Los“ sortiert ihr eure Karten in vier Stapel: Kreuz, Pik, Herz und Karo.", "Wer fertig ist, ruft „Fertig“. Das andere Team schaut nach."], "Wer zuerst alles richtig sortiert hat.", { material: ["karten"] }),
    C("becher-dreh", "Becher drehen", "Alle, nacheinander", "Einen Kunststoffbecher je Team", ["Stellt den leeren Becher so auf den Tisch, dass er ein Stück über die Kante ragt.", "Schnippt ihn von unten an, sodass er sich dreht und auf dem Kopf stehen bleibt.", "Sobald es bei einer Person klappt, ist die nächste im Team dran."], "Das Team, bei dem es alle zuerst geschafft haben.", { material: ["becher"] }),
    C("kreisel", "Münzkreisel", "Eine Person je Team", "Zwei gleiche Münzen", ["Stellt die Münzen auf die Kante.", "Schnippt sie auf „Los“ gleichzeitig an, sodass sie sich drehen.", "Nicht mehr berühren und nicht pusten."], "Wessen Münze sich länger dreht. Zwei gewonnene Runden reichen.", { material: ["muenze"] }),
    C("ballon", "Ballon oben halten", "Alle", "Einen Luftballon je Team", ["Stellt euch auf. Auf „Los“ fliegt je Team ein Luftballon hoch.", "Haltet ihn in der Luft. Hände sind verboten, alles andere ist erlaubt.", "Niemand darf den Ballon zweimal hintereinander berühren."], "Das Team, dessen Ballon später den Boden berührt.", { material: ["ballon"] }),
    C("mumie", "Klopapier-Mumie", "Zwei Personen je Team", "Eine Rolle Klopapier je Team", ["Eine Person steht still, die andere wickelt sie ein.", "Ihr habt 60 Sekunden. Das Gesicht bleibt frei.", "Reißt das Papier, macht einfach weiter."], "Das Team, bei dem am Ende weniger Kleidung zu sehen ist. Seid ihr euch nicht einig, ist es unentschieden.", { material: ["klopapier"], zeit: 60 }),
    C("keks", "Keks von der Stirn", "Eine Person je Team", "Zwei Kekse", ["Legt den Kopf in den Nacken und den Keks auf die Stirn.", "Bewegt den Keks nur mit dem Gesicht bis in den Mund. Hände sind verboten.", "Fällt er herunter, fangt ihr wieder auf der Stirn an."], "Wer den Keks zuerst im Mund hat.", { material: ["kekse"] }),
    C("blindprobe", "Blindprobe", "Eine Person je Team", "Drei Kostproben je Team und Löffel", ["Fragt zuerst, ob jemand etwas nicht verträgt.", "Jedes Team bereitet in der Küche drei kleine Proben für das andere vor, zum Beispiel Obst, Aufstrich oder Soße.", "Eine Person je Team schließt die Augen und probiert. Eine Antwort je Probe."], "Wer mehr Proben erkennt. Bei Gleichstand ist es unentschieden.", { material: ["kueche"] }),
  ];

  // ---------- Zielaufgaben ----------
  // was: Vorrat, brauche: so viele Treffer, zeit in Sekunden
  const ZIEL = [
    { id: "dreier", name: "Drei auf einen Streich", was: "erklaeren", stufe: "leicht", brauche: 3, zeit: 90, so: ["Eine Person erklärt, das Team rät.", "Die verbotenen Wörter gelten. Kommt ihr nicht weiter, dürft ihr einen Begriff überspringen.", "Ihr braucht drei Begriffe in 90 Sekunden."] },
    { id: "ein-wort", name: "Nur ein Wort", was: "erklaeren", stufe: "leicht", brauche: 2, zeit: 90, so: ["Zu jedem Begriff darf immer nur ein einzelnes Wort gesagt werden, keine Sätze.", "Nach jedem Wort rät das Team einmal, dann kommt das nächste Wort.", "Ihr braucht zwei Begriffe in 90 Sekunden."] },
    { id: "stoersender", name: "Störsender", was: "erklaeren", stufe: "leicht", brauche: 2, zeit: 75, so: ["Eine Person erklärt vom anderen Ende des Raums.", "Das andere Team steht dazwischen und macht so viel Lärm, wie es will.", "Ihr braucht zwei Begriffe in 75 Sekunden."] },
    { id: "falsche-hand", name: "Falsche Hand", was: "zeichnen", stufe: "leicht", brauche: 2, zeit: 90, so: ["Zeichnet mit der Hand, mit der ihr sonst nicht schreibt.", "Buchstaben und Zahlen bleiben verboten.", "Ihr braucht zwei Begriffe in 90 Sekunden."] },
    { id: "ein-strich", name: "In einem Strich", was: "zeichnen", stufe: "leicht", brauche: 1, zeit: 75, so: ["Der Stift darf das Papier nicht verlassen, bis der Begriff erraten ist.", "Setzt ihr ab, fangt ihr auf einem neuen Blatt von vorn an.", "Ihr braucht einen Begriff in 75 Sekunden."] },
    { id: "ohne-haende", name: "Ohne Hände", was: "pantomime", stufe: "leicht", brauche: 1, zeit: 75, so: ["Eine Person spielt den Begriff vor, die Hände bleiben hinter dem Rücken.", "Töne sind verboten.", "Ihr braucht einen Begriff in 75 Sekunden."] },
    { id: "zeitlupe", name: "Zeitlupe", was: "pantomime", stufe: "leicht", brauche: 2, zeit: 90, so: ["Spielt alles in Zeitlupe vor. Wird es zu schnell, ruft das andere Team „Langsamer“.", "Töne sind verboten.", "Ihr braucht zwei Begriffe in 90 Sekunden."] },
    { id: "zwei-aus-drei", name: "Zwei aus drei", was: "wissen", stufe: "mittel", brauche: 2, von: 3, so: ["Das andere Team liest drei Wissensfragen vor.", "Ihr dürft euch beraten und gebt je eine Antwort.", "Zwei richtige Antworten reichen."] },
    { id: "monatstreffer", name: "Monatstreffer", was: "datum", brauche: 1, spanne: 30, so: ["Ihr bekommt eine Frage aus „Wann war das?“ und tippt allein.", "Beratet euch, so lange ihr wollt.", "Euer Tipp darf höchstens 30 Tage danebenliegen."] },
  ];

  const ABLAUF = [
    ["Worum geht es?", ["Das Spielfeld ist eine Uhr. Jedes Feld sind fünf Minuten, das Ziel ist 23 Uhr.", "Wer am Zug ist, sucht sich aus, wie schwer die Aufgabe sein soll: Leicht bringt 2 Felder, Mittel 3, Knifflig 4.", "Geschafft? Dann zieht ihr vor. Nicht geschafft? Dann bleibt ihr stehen und das nächste Team ist dran."]],
    ["Wer macht was?", ["Das Handy sagt vor jedem Zug, wer dran ist. Im Team wechselt ihr euch dabei ab.", "Den Begriff sieht nur die Person, die ihn erklärt, zeichnet oder vorspielt."]],
  ];
  const ZIEL_TEXT = ["Bei 23 Uhr bleibt ihr stehen, auch wenn ihr weiter ziehen könntet.", "In eurem nächsten Zug braucht ihr noch eine Zielaufgabe. Das Handy schlägt drei vor, das andere Team sucht eine aus.", "Geschafft? Dann habt ihr gewonnen. Sonst versucht ihr es im nächsten Zug noch einmal."];
  const CHALLENGE_TEXT = ["Nach jeder dritten Runde spielen alle Teams gegeneinander.", "Das Siegerteam zieht 3 Felder vor. Bei Unentschieden zieht jedes Team 1 Feld.", "Passt euch eine Challenge nicht, tippt auf „Andere Challenge“."];

  return { FELDER, JOKER, MATERIAL, CHALLENGES, ZIEL, ABLAUF, ZIEL_TEXT, CHALLENGE_TEXT };
});
