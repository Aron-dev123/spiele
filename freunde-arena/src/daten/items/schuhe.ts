import type { ItemDaten } from '../ausruestung';

/**
 * Schuhe geben immer Lauftempo und dazu eine zweite Eigenschaft. Jeder trägt höchstens ein Paar, und im
 * Shop stehen sie nur unter „Schuhe“. Die Markennamen hat der Nutzer am 23.12.2026 gewünscht: nur als Text,
 * keine Logos und keine Markenzeichen in den Zeichnungen.
 */
export const SCHUHE: ItemDaten[] = [
  { id: 'nike', name: 'Nike', symbol: 'nike', gruppe: 'schuhe', preis: 500, text: '', werte: { tempo: 0.08, angriffstempo: 0.16 }, klassen: ['schuetze', 'kaempfer', 'assassine'] },
  { id: 'adidas', name: 'Adidas', symbol: 'adidas', gruppe: 'schuhe', preis: 500, text: '', werte: { tempo: 0.08, eile: 0.12 } },
  { id: 'autry', name: 'Autry', symbol: 'autry', gruppe: 'schuhe', preis: 500, text: '', werte: { tempo: 0.08, macht: 18 }, klassen: ['magier', 'unterstuetzer'] },
  { id: 'puma', name: 'Puma', symbol: 'puma', gruppe: 'schuhe', preis: 500, text: '', werte: { tempo: 0.15 } },
  { id: 'new-balance', name: 'New Balance', symbol: 'new-balance', gruppe: 'schuhe', preis: 500, text: '', werte: { tempo: 0.08, widerstand: 12, zaehigkeit: 0.16 } },
  { id: 'timberland', name: 'Timberland', symbol: 'timberland', gruppe: 'schuhe', preis: 500, text: '', werte: { tempo: 0.08, ruestung: 16 } },
  { id: 'birkenstock', name: 'Birkenstock', symbol: 'birkenstock', gruppe: 'schuhe', preis: 500, text: '', werte: { tempo: 0.08, heilkraft: 0.2 }, klassen: ['unterstuetzer', 'tank', 'magier'] },
  { id: 'crocs', name: 'Crocs', symbol: 'crocs', gruppe: 'schuhe', preis: 500, text: '', werte: { tempo: 0.08, leben: 170 } },
];
