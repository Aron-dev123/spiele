import type { Baustein, Faehigkeit, FlaechenDaten, Wirkung, Zustandsart } from '../../daten/faehigkeiten';
import { STUFE } from '../../regeln/ausruestung';

/** Womit gerechnet wird: im Kampf die echten Werte samt Items, im Menü die von Stufe 1. */
export interface Rechenwerte { angriff: number; macht: number; leben: number; stufe: number }

const sekunden = (n: number) => `${String(Math.round(n * 100) / 100).replace('.', ',')} s`;
const NAMEN: Partial<Record<Zustandsart, string>> = {
  betaeubt: 'Betäubt', verwurzelt: 'Hält fest', heimwaerts: 'Schickt nach Hause', betoert: 'Betört', verwirrt: 'Verwirrt', geblendet: 'Blendet', stumm: 'Verstummt',
};

/** Schaden, Betäubung und Bremse einer Fähigkeit in Zahlen, etwa „Schaden 183 + 218 · Betäubt 1,5 s“. */
export function wirkungszeile(f: Faehigkeit, w: Rechenwerte): string {
  const stufe = 1 + STUFE.faehigkeit * (w.stufe - 1);
  const schaden: string[] = [];
  const zustaende = new Map<string, string>();
  const helfen = new Set<string>();
  const merken = (liste: readonly Wirkung[] | undefined, mal = 1): void => {
    for (const x of liste ?? []) {
      if (x.art === 'schaden') {
        const menge = Math.round(x.grund * stufe + (x.angriff ?? 0) * w.angriff + (x.macht ?? 0) * w.macht + (x.leben ?? 0) * w.leben);
        schaden.push(`${mal > 1 ? `${mal} × ` : ''}${menge}${x.zielleben ? ` und ${String(Math.round(x.zielleben * 1000) / 10).replace('.', ',')} % vom Leben des Ziels` : ''}`);
      } else if (x.art === 'heilung') helfen.add(`Heilt ${Math.round(x.menge * stufe + (x.macht ?? 0) * w.macht + (x.anteil ?? 0) * w.leben)}`);
      else if (x.art === 'spaeter') merken(x.wirkungen);
      else if (x.art === 'zustand') {
        if (x.zustand === 'verlangsamt') zustaende.set('verlangsamt', `Verlangsamt ${Math.round((x.staerke ?? 0) * 100)} %`);
        else if (x.zustand === 'schild') helfen.add(`Schild ${Math.round((x.staerke ?? 0) * stufe + (x.macht ?? 0) * w.macht + (x.anteil ?? 0) * w.leben)}`);
        else if (NAMEN[x.zustand]) zustaende.set(x.zustand, `${NAMEN[x.zustand]} ${x.jeVorrat ? 'ab ' : ''}${mal > 1 ? 'im Bereich' : sekunden(x.dauer)}`);
      }
    }
  };
  const flaeche = (d: FlaechenDaten): void => {
    merken(d.einmal);
    merken(d.treffer, d.wellen ?? 1);
    merken(d.zuletzt);
  };
  const baustein = (b: Baustein): void => {
    switch (b.art) {
      case 'geschoss':
        merken(b.treffer, b.anzahl ?? 1);
        if (b.platzt) flaeche(b.platzt);
        merken(b.alleAufEinen);
        merken(b.jeTreffer);
        break;
      case 'flaeche': flaeche(b); break;
      case 'sprung':
        merken(b.treffer);
        if (b.landung) flaeche(b.landung);
        break;
      case 'packen': merken(b.wurf.treffer); flaeche(b.wurf.landung); break;
      case 'huetchen': merken(b.treffer); merken(b.selbst); break;
      case 'gruppe': merken(b.treffer); merken(b.sprung.treffer); break;
      case 'spur': case 'huepfer': flaeche(b.flaeche); break;
      case 'runde': merken(b.treffer); flaeche(b.ziel); break;
      case 'abschluss': merken(b.heilung); flaeche(b.ziel); break;
      case 'schlag': merken(b.bonus); break;
      case 'selbst': case 'partner': merken(b.wirkungen.filter((x) => x.art === 'heilung' || (x.art === 'zustand' && x.zustand === 'schild'))); break;
    }
  };
  f.bausteine.forEach(baustein);
  return [schaden.length ? `Schaden ${schaden.join(' + ')}` : '', ...zustaende.values(), ...helfen].filter(Boolean).join(' · ');
}
