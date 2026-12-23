"use strict";
/* ════════════════════════════════════════════════════════════════════════════
   STUGGI KART – alles zum Selberändern steht in dieser Datei.

   FAHRER   – wer mitfährt, wie gut, welches Foto
   STUFEN   – Leicht, Mittel, Schwer
   GADGETS  – Namen und Wirkung
   REGELN   – Tempo, Feldgröße, Rundenzahlen

   ── Neuen Freund eintragen ──────────────────────────────────────────────────
   1. Foto in den Ordner fahrer/ legen, z. B. fahrer/basti.jpg
      (Gesicht von vorn, möglichst mittig; Hochformat und Querformat gehen beide)
   2. Unten eine Zeile bei FAHRER ergänzen und bild: "fahrer/basti.jpg" setzen.
      Sitzt das Gesicht nicht mittig, hilft ausschnitt: [x, y, größe], jeweils
      0 bis 1, z. B. [0.5, 0.35, 0.4] = Mitte oben, 40 % der kurzen Bildseite.
      kopfAusschnitt geht genauso und gilt nur für den 3D-Kopf im Kart.
   3. skill von 1 bis 10 vergeben. Der Skill gilt NUR, wenn der Computer fährt.
      Selbst gefahren sind alle Karts gleich schnell.

   10 = gewinnt meistens · 9 = fährt vorne mit · 4–7 = Mittelfeld · 1–3 = hinten
   schlusslicht: true = immer mit Abstand Letzter (siehe REGELN.schlusslichtTempo)
   ════════════════════════════════════════════════════════════════════════════ */
const FAHRER = [
  { id: "robin", name: "Robin", skill: 10, immerDabei: true, farbe: "#e5322d", farbe2: "#fff3dc", bild: "fahrer/robin.webp", ausschnitt: [0.5, 0.5, 0.9], kopfAusschnitt: [0.49, 0.57, 0.78],
    kopf: { haut: "#d99a80", haar: "#3b2c22", frisur: "kurz", bart: "stoppel" } },
  { id: "kusi", name: "Kusi", skill: 9, immerDabei: true, farbe: "#1f6fe0", farbe2: "#ffd23f", bild: "",
    kopf: { haut: "#dba57c", haar: "#1d1512", frisur: "locken", bart: "voll" } },
  { id: "aron", name: "Aron", skill: 1, immerDabei: true, schlusslicht: true, farbe: "#ff9d1c", farbe2: "#3a2a1c", bild: "fahrer/aron.webp", ausschnitt: [0.5, 0.5, 1], kopfAusschnitt: [0.54, 0.55, 0.78],
    kopf: { haut: "#cf8662", haar: "#7a5230", frisur: "seite", bart: "", brille: false } },
  // ── Platzhalter, bis Namen und Fotos da sind ──
  { id: "freund4", name: "Freund 4", skill: 7, farbe: "#17a05d", farbe2: "#eafff2", bild: "",
    kopf: { haut: "#e9b991", haar: "#2a1c14", frisur: "kappe", bart: "" } },
  { id: "freund5", name: "Freund 5", skill: 6, farbe: "#8b3fd1", farbe2: "#ffe0f6", bild: "",
    kopf: { haut: "#f3cfae", haar: "#d9a441", frisur: "kurz", bart: "schnauzer" } },
  { id: "freund6", name: "Freund 6", skill: 5, farbe: "#12b5c9", farbe2: "#08343b", bild: "",
    kopf: { haut: "#c98d62", haar: "#120d0b", frisur: "glatze", bart: "voll" } },
  { id: "freund7", name: "Freund 7", skill: 4, farbe: "#f2d024", farbe2: "#28303f", bild: "",
    kopf: { haut: "#efc19b", haar: "#9b3d1c", frisur: "seite", bart: "", brille: true } },
  { id: "freund8", name: "Freund 8", skill: 3, farbe: "#e85a9b", farbe2: "#fff0f6", bild: "",
    kopf: { haut: "#e3ad84", haar: "#3a2a20", frisur: "muetze", bart: "stoppel" } },
];

const STUFEN = {
  // tempo:  wie schnell ein Fahrer mit Skill 10 ist (1 = Höchsttempo ohne Turbo)
  // bremse: wie stark der Computer wartet, wenn er weit vor dir liegt
  // sog:    wie stark er aufholt, wenn er weit hinter dir liegt
  // geduld: Sekunden, die der Computer im Schnitt wartet, bis er ein Gadget einsetzt
  leicht: { name: "Leicht", tempo: 0.90, bremse: 0.07, sog: 0.01, geduld: 7 },
  mittel: { name: "Mittel", tempo: 0.985, bremse: 0.035, sog: 0.02, geduld: 4.5 },
  schwer: { name: "Schwer", tempo: 1.045, bremse: 0.01, sog: 0.03, geduld: 3 },
};

const REGELN = {
  feldgroesse: 8,              // so viele Karts starten
  rundenAuswahl: [3, 5, 10, 20],
  rundenVoreinstellung: 3,
  stufeVoreinstellung: "mittel",
  hoechsttempo: 33,            // Einheiten pro Sekunde
  skillSchritt: 0.014,         // so viel langsamer ist jeder Skillpunkt unter 10
  schlusslichtTempo: 0.69,     // Aron schafft 69 % der Strecke des Führenden:
                               // bei 20 Runden also rund 6 Überrundungen, mindestens 5
  maxTraeger: { kehrwoche: 25, stau: 22 },   // Mindestabstand in Sekunden
};

/* gewicht(r): Wahrscheinlichkeit je nach Platz, r = 0 (Erster) bis 1 (Letzter) */
const GADGETS = {
  viertele:   { name: "Viertele",   text: "Ein kurzer Turbo",                         anzahl: 1, gewicht: (r) => 3 },
  bierkiste:  { name: "Bierkiste",  text: "Drei Flaschen, drei Turbos",               anzahl: 3, gewicht: (r) => 5 * r },
  maultasche: { name: "Maultasche", text: "Liegt hinter dir und ist rutschig",        anzahl: 1, gewicht: (r) => 5.5 * (1 - r) + 0.8 },
  brezel:     { name: "Brezel",     text: "Fliegt dem Nächsten vor dir hinterher",    anzahl: 1, gewicht: (r) => (r === 0 ? 0 : 3.2) },
  spaetzle:   { name: "Spätzle",    text: "Klatschen allen vor dir auf die Scheibe",  anzahl: 1, gewicht: (r) => (r < 0.2 ? 0 : 1.7) },
  haeusle:    { name: "Häusle",     text: "Sieben Sekunden unverwundbar",             anzahl: 1, gewicht: (r) => 0.9 + r },
  stau:       { name: "Stau",       text: "Alle anderen fahren drei Sekunden Schritt", anzahl: 1, gewicht: (r) => (r < 0.5 ? 0 : 1.3 * r) },
  kehrwoche:  { name: "Kehrwoche",  text: "Der Besen fegt den Führenden weg",         anzahl: 1, gewicht: (r) => (r < 0.28 ? 0 : 1.6 * r) },
};

if (typeof module !== "undefined") module.exports = { FAHRER, STUFEN, REGELN, GADGETS };
