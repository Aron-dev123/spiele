# Quellen und Lizenzen

## Modelle und Animationen

Alle Modelle stammen von Kay Lousberg (KayKit, https://kaylousberg.com) und stehen unter CC0 1.0. Sie dürfen ohne Bedingungen benutzt, verändert und weitergegeben werden. Die Lizenzdatei jedes Pakets wurde vor der Übernahme geprüft.

| Datei in `src/modelle/` | Original | Paket |
|---|---|---|
| `figur-ritter.glb` | Knight.glb | [Adventurers 1.0](https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0) |
| `figur-barbar.glb` | Barbarian.glb | Adventurers 1.0 |
| `figur-magier.glb` | Mage.glb | Adventurers 1.0 |
| `figur-schurke.glb` | Rogue.glb | Adventurers 1.0 |
| `figur-kapuze.glb` | Rogue_Hooded.glb | Adventurers 1.0 |
| `animationen.glb` | 34 Animationen aus Knight.glb | Adventurers 1.0 |
| `kulisse.glb`: Mauern, Brüstung, Säulen, Felsen, Fackeln, Banner, Fässer, Kisten | gleichnamige Teile | [Dungeon Remastered 1.0](https://github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0) |
| `kulisse.glb`: Herbstbäume, toter Baum, Laterne | gleichnamige Teile | [Halloween Bits 1.0](https://github.com/KayKit-Game-Assets/KayKit-Halloween-Bits-1.0) |
| `kulisse.glb`: grüne Bäume, graue Steine | gleichnamige Teile | [Medieval Hexagon Pack 1.0](https://github.com/KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack-1.0) |

Welche Teile genau verwendet werden, steht in `werkzeuge/modelle-bauen.mjs`. Änderungen: nicht benutzte Animationen entfernt, Teile zusammengefasst, Farben im Spiel angepasst.

## Gemalte Porträts

Die 14 Bilder in `src/bilder/portraets/` hat ein Bildmodell auf dem eigenen Rechner gemalt. Vorlage war jeweils ein Foto der 3D-Figur aus dem Spiel, dazu eine Beschreibung aus `werkzeuge/portraets/beschreibungen.json`. Fotos der Freunde wurden nicht benutzt, kein Bild ging an einen fremden Dienst.

| Was | Urheber | Lizenz |
|---|---|---|
| [Z-Image Turbo](https://huggingface.co/Tongyi-MAI/Z-Image-Turbo), das Bildmodell | Tongyi-MAI | Apache 2.0 |
| [Qwen3-4B](https://huggingface.co/Qwen/Qwen3-4B-Instruct-2507), versteht die Beschreibung | Qwen | Apache 2.0 |
| Bildkodierer aus [FLUX.1-schnell](https://huggingface.co/black-forest-labs/FLUX.1-schnell) | Black Forest Labs | Apache 2.0 |
| [stable-diffusion.cpp](https://github.com/leejet/stable-diffusion.cpp), rechnet die Bilder | leejet | MIT |
| [Open Generative AI](https://github.com/Anil-matcha/Open-Generative-AI), das Studio, das diese Teile zusammenstellt | Anil-matcha | MIT |

Modelle und Programme liegen nicht im Spiel, nur die fertigen Bilder.

## Schriften

| Schrift | Urheber | Lizenz |
|---|---|---|
| Grenze Gotisch | The Grenze Gotisch Project Authors, https://github.com/Omnibus-Type/Grenze-Gotisch | SIL Open Font License 1.1 |
| Alegreya Sans | The Alegreya Sans Project Authors, https://github.com/huertatipografica/Alegreya-Sans | SIL Open Font License 1.1 |

## Programmbibliotheken

Three.js, © three.js authors, https://threejs.org, MIT-Lizenz.

meshoptimizer, © 2016–2026 Arseny Kapoulkine, https://github.com/zeux/meshoptimizer, MIT-Lizenz. Liegt Three.js bei und vereinfacht die Figuren für den Kampf.

Firebase JavaScript SDK, © Google LLC, https://github.com/firebase/firebase-js-sdk, Apache-Lizenz 2.0. Nur für Raumliste und Verbindungsaufbau beim Spielen mit Freunden.

idb, © 2016 Jake Archibald, https://github.com/jakearchibald/idb, ISC-Lizenz. Liegt Firebase bei.

Die vollständigen Lizenztexte der Schriften und der Bibliotheken hängt `npm run build` an die fertige Spieldatei an.

## Markennamen

Nike, Adidas, Autry, Puma, New Balance, Timberland, Birkenstock und Crocs sind Marken ihrer jeweiligen Inhaber. Im Spiel kommen nur die Namen als Text vor. Die Schuhe sind selbst gezeichnet und zeigen keine Logos. Zwischen dem Spiel und den Firmen besteht keine Verbindung.

## Selbst gemacht

Boden, Gebüsch, Laub, Effekte, Mauszeiger und Symbole sind im Programm selbst erzeugt, ebenso Eiswände, Schneemänner, Palmen, Kakteen, Sandstein, Basalt, Lava, Teiche, Laternen, Portale und das Festzelt der Karten nach dem Herbsthof. Die Bilder der Items, Augments, Zauber und Fähigkeiten (`src/bilder/`) sind Fotos eigener kleiner 3D-Modelle, die in `werkzeuge/bilder/` aus Grundformen gebaut sind. Die Schuhe tragen keine Logos, Streifen oder anderen Markenzeichen. Auch alle Töne sind selbst erzeugt: Sie werden beim Start berechnet (`src/spiel/ton/`), es gibt keine Tondateien. Die vier Musikstücke sind ebenfalls für dieses Spiel geschrieben. Ihre Noten stehen in `src/spiel/ton/musik.ts`, die Instrumente rechnet der Browser.

Arons Haare, Bart, Stirnband, Karate-Anzug, Gürtel, Sandalen, Jonglierbälle, Bücher, Kart, Gelbschein, Hand, Münzen und Leitkegel sind ebenfalls im Programm gebaut oder gezeichnet. Gesicht, Hände und Fußform stammen aus `Knight.glb` und `Barbarian.glb`. Stern und Muster auf Stirnband und Rücken sind erfunden. Der Gelbschein ist kein Nachbau des echten Formulars: Er hat nur leere Kästchen und einen erfundenen roten Stempel, keine Kasse, keinen Arzt und kein Logo.

Bei Kusi sind Haare, Schnauzer, Sonnenbrille, Schmuck, Halstuch, Shirt, Weste, Shorts, Tattoos, Uhr, Mopp, Laptop, Handy und Klimmzugstange im Programm gebaut oder gezeichnet. Gesicht, Hände und Schuhe stammen aus `Knight.glb` und `Barbarian.glb`. Schriftzüge und Marken kommen nicht vor.

Bei Janik sind Glatze, Brauen, Bart, Laufshirt, Startnummer, Hose, Beine, Socken, Laufschuhe, Uhr, Schweißband, Wettkarte und Zielbogen im Programm gebaut oder gezeichnet. Gesicht, Nacken und Hände stammen aus `Knight.glb` und `Barbarian.glb`. Die Laufschuhe sind erfunden, Marken und Veranstalter kommen nicht vor.

Bei Janko sind Locken, Brauen, Bart, Nase, Nasenring, Ohrringe, Karoshirt, Strickjacke, Hose, Handy, Blumenkranz, Bilderrahmen und die drei Reaktionen (Herz, Daumen, Lachgesicht) im Programm gebaut oder gezeichnet. Gesicht, Hände und Schuhe stammen aus `Knight.glb` und `Barbarian.glb`. Das Handy ist erfunden, App-Namen und Logos kommen nicht vor.

Bei Bastü sind Haare, Brauen, Schnauzer, Bart, Stirnband, Ketten, Streifenhemd, Shirt, Jeans-Shorts, Uhr, Kugelschreiber, Taschenrechner, Stempel, Belege, Büroklammern, Radierer, Schweißtropfen, Pfütze und Kontenblatt im Programm gebaut oder gezeichnet. Gesicht, Hände und Schuhe stammen aus `Knight.glb` und `Barbarian.glb`. Marken kommen nicht vor.

Bei Cedi sind Haare, Brauen, Schnauzer, Bartschatten, Schal, Trikot, Shorts, Socken, Tennisschläger, Tennisbälle, Teller mit Spaghetti, Gabel und Strohballen im Programm gebaut oder gezeichnet. Gesicht, Hände und Schuhe stammen aus `Knight.glb` und `Barbarian.glb`. Trikot, Schal und Schläger sind erfunden, Wappen, Vereine und Marken kommen nicht vor.

Bei Julian sind Haare, Brauen, Dreitagebart, Mund, Sonnenbrille, Hemdjacke, Shirt, Hose, Squash-Schläger, Squashball, Spielkarten, Stühle und Flipchart im Programm gebaut oder gezeichnet. Gesicht, Hände und Schuhe stammen aus `Knight.glb` und `Barbarian.glb`. Die Kartenzeichen sind selbst gezeichnet, Marken kommen nicht vor.

Bei Chiggi sind Haare, Brauen, Schnauzer, Bartstoppeln, Krone, Blaumann, Werkzeuggürtel, Schuhe, Uhr, Fahne, Geldscheine, Leiter und Bauzaun im Programm gebaut oder gezeichnet. Gesicht und Hände stammen aus `Knight.glb` und `Barbarian.glb`. Seine Mitarbeiter sind umgefärbte Figuren aus `Barbarian.glb` und `Rogue.glb` mit eigenem Helm und Werkzeug. Die Fahne (rotes Rund auf Blau mit goldenem Saum) und die Geldscheine sind erfunden und zeigen weder Schrift noch Zeichen.

Bei Heiko sind Haare, Brauen, Vollbart, Ohrschmuck, Sonnenbrille, Streifenhemd, Tanktop, Arme, Tattoos, Kette, Uhr, Armband, Turnhose, Schläppchen, Bierglas, Ringe, Reck und Turnmatte im Programm gebaut oder gezeichnet. Gesicht und Hände stammen aus `Knight.glb` und `Barbarian.glb`. Die Tattoos sind erfundene Muster, auf Glas, Brille und Uhr stehen weder Marken noch Zeichen.

Bei Kev sind Haare, Brauen, Lider, Schnauzer, Bartstoppeln, T-Shirt, Schlafanzughose, Hausschuhe, Kissen, Schlafblase und der Umhang im Programm gebaut oder gezeichnet. Der Umhang zeigt die Flagge der USA, sie ist gemeinfrei. Gesicht und Hände stammen aus `Knight.glb` und `Barbarian.glb`.

Bei Joel sind Haare, Brauen, Schnauzer, Bart, Münder, Nasenring, Kette, Schnürhemd, Gürtel, Tasche, Hose, Sandalen, Uhr, Computermaus mit Mauspad, Sprechblase, Hantel, Küchenboden und die Beintattoos im Programm gebaut oder gezeichnet. Die Tattoos sind erfundene Motive, die Maus ist erfunden, Marken und Zeichen kommen nicht vor. Gesicht und Hände stammen aus `Knight.glb` und `Barbarian.glb`. Seine drei Jugendlichen sind umgefärbte Figuren aus `Rogue.glb` mit eigener Kapuze, Cap, Mütze, Kopfhörern, Handy und Skateboard. Die Palme ist dieselbe selbst gebaute wie auf der Karte Palmenoase.

Bei Tim München Master sind Locken, Brauen, Schnauzer, Bartstoppeln, Mund, Helm, Shirt, Gurt, Umhängetasche, Karohemd, Shorts, Socken, Armbänder, Kette, Koffer, Kleidungsstücke, Kussmund, Herz, Stempel und die Ziffern auf dem Boden im Programm gebaut oder gezeichnet. Gesicht, Hände und Schuhe stammen aus `Knight.glb` und `Barbarian.glb`. Aufkleber und Aufnäher sind einfarbige Flächen ohne Flaggen, Marken und Logos.

Bei Adi Hü sind Rumpf, Arme, Haare, Schnurrbart, Brille, Kleidung, Tattoo, Riegel und Spielkarten im Programm gebaut oder gezeichnet. Gesicht, Hände und Beine stammen aus `Knight.glb` und `Barbarian.glb`, die Verpackung der Riegel ist erfunden.

Die zwanzig Gaststars sind erfundene Personen. Körper und Köpfe stammen aus `Knight.glb`, `Mage.glb`, `Barbarian.glb`, `Rogue.glb` und `Rogue_Hooded.glb`, umgefärbt. Frisur, Mützen, Brillen, Schürze, Laubbläser, Block, Kopfhörer und Schallplatte sind im Programm gebaut, ebenso Pflanzen, Knödel, Klohäuschen und alle Symbole für Items, Augments und Fähigkeiten.

Bei Robin sind Cap, Haare, Bart, Shirt, Jeans, Arme, Uhr, Bierglas, Pokal, Tabelle, Kassenbon, Kart und die drei Verkehrshütchen im Programm gebaut oder gezeichnet. Gesicht, Hände und Schuhe stammen aus `Knight.glb` und `Barbarian.glb`. Etikett, Kartlackierung und die Form des Pokals sind erfunden, die olympischen Ringe kommen nicht vor.
