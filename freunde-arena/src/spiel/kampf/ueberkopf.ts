import * as THREE from 'three';
import { championNach } from '../../daten/champions';
import type { Zustandsart } from '../../daten/faehigkeiten';
import { PFLANZEN } from '../../daten/pflanzen';
import { hat, lebt, pulsdaten, schild } from '../../regeln/kampf';
import { ATTRAPPE, type Einheit, type Spielstand } from '../../regeln/typen';
import { el } from '../oberflaeche/dom';
import type { Darsteller } from './darsteller';
import type { Seite } from './farben';
import { Kontrolluhr } from './kontrolle';
import { blickfeld } from './blickfeld';

/** Texte über der Figur, wenn sie einen Zustand bekommt. Betäubungen und Ähnliches zeigt der ablaufende Balken. */
const ZUSTANDSTEXT: Partial<Record<Zustandsart, string>> = {
  unaufhaltsam: 'Unaufhaltsam', abwehr: 'Abwehr',
};
/** Schildchen unter dem Lebensbalken, solange ein Zustand anhält. */
const DAUERZEICHEN: Partial<Record<Zustandsart, string>> = { brennt: 'Brennt', wund: 'Wund', zerlegt: 'Weich', abgeschirmt: 'Schutz', fleissig: 'Überstunden', umgebucht: 'Umgebucht' };
const LEBEN_JE_STRICH = 250;
/** Von Gelb über Orange nach Rot, je höher der Puls. */
export const pulsfarbe = (e: Einheit): string => `hsl(${Math.round(46 - 46 * Math.min(1, e.mana / e.werte.mana))} 96% 60%)`;

interface Balken {
  wurzel: HTMLElement;
  leben: HTMLElement;
  nachlauf: HTMLElement;
  schild: HTMLElement;
  mana: HTMLElement;
  zeichen: HTMLElement;
  /** Was beim Jahresabschluss schon zusammengekommen ist. */
  summe: HTMLElement;
  /** Wie es im Ballwechsel gegen Cedi steht. */
  punkte: HTMLElement;
  zeichenstand: string;
  /** Läuft ab, solange die Figur betäubt, festgehalten oder sonst nicht Herr ihrer selbst ist. */
  kontrolle: HTMLElement;
  kontrolltext: HTMLElement;
  kontrollrest: HTMLElement;
  uhr: Kontrolluhr;
}

interface Text {
  e: HTMLElement; x: number; y: number; z: number; alter: number; seite: number;
  /** Nur bei Schadenszahlen: Größe, 1 ist normal. Wörter haben 0. */
  mass: number;
}
/** Schnelle Treffer auf dasselbe Ziel laufen so lange in einer Zahl zusammen, in Sekunden: höchstens so weit auseinander, höchstens so lange. */
const SAMMELN = { pause: 0.32, laenge: 1.1 };
/** So viel Platz braucht ein Lebensbalken mit Namen, in Bildpunkten. Kontrollbalken und Schildchen kommen dazu. */
const BALKENPLATZ = { breite: 116, hoehe: 38, kontrolle: 22, zeichen: 18 };

/** Lebensbalken über den Figuren und aufsteigende Zahlen. */
export class Ueberkopf {
  readonly wurzel = el('div', { class: 'ueberkopf' });
  private readonly balken = new Map<number, Balken>();
  private readonly pflanzen = new Map<number, HTMLElement>();
  private readonly sprueche = new Map<number, { e: HTMLElement; d: Darsteller; rest: number }>();
  private readonly texte: Text[] = [];
  private geheilt: { wer: number; menge: number; text: Text } | null = null;
  /** Laufende Summen je Ziel und Schadensart. */
  private readonly summen = new Map<string, { menge: number; kraft: number; zuletzt: number; beginn: number; text: Text }>();
  /** Um wie viele Bildpunkte ein Balken einem anderen nach oben ausweicht. */
  private readonly ausgewichen = new Map<number, number>();
  private zeit = 0;
  private naechster = 0;
  private seite: (e: Einheit) => Seite = () => 'feind';
  private readonly v = new THREE.Vector3();

  constructor() {
    for (let i = 0; i < 70; i++) {
      const e = el('b', {});
      this.wurzel.append(e);
      this.texte.push({ e, x: 0, y: 0, z: 0, alter: 1, seite: 0, mass: 0 });
    }
  }

  aufbauen(einheiten: readonly Einheit[], seite: (e: Einheit) => Seite): void {
    this.leeren();
    this.seite = seite;
    for (const e of einheiten) this.balkenBauen(e.id, e, championNach(e.champion).name);
  }

  private balkenBauen(id: number, e: Einheit, name: string): Balken {
    const b: Balken = {
      leben: el('i', { class: 'leben' }), nachlauf: el('i', { class: 'nachlauf' }), schild: el('i', { class: 'schild' }),
      mana: el('i', { class: 'mana' }), zeichen: el('div', { class: 'dauerzeichen' }), zeichenstand: '', kontrolle: el('div', { class: 'kontrolle', hidden: true }), kontrolltext: el('b', {}), kontrollrest: el('i', {}), uhr: new Kontrolluhr(), summe: el('div', { class: 'summe', hidden: true }), punkte: el('div', { class: 'punkte', hidden: true }), wurzel: el('div', { class: `balkenkopf ${this.seite(e)}` }),
    };
    b.kontrolle.append(b.kontrollrest, b.kontrolltext);
    const striche = `--strich: ${(100 * LEBEN_JE_STRICH) / e.werte.leben}%`;
    b.wurzel.append(b.summe, el('span', {}, name),
      el('div', { class: 'lebensleiste', style: striche }, b.nachlauf, b.leben, b.schild, el('s', {})), b.punkte,
      ...(e.werte.mana ? [el('div', { class: `manaleiste${pulsdaten(e) ? ' puls' : ''}` }, b.mana)] : []), b.kontrolle, b.zeichen);
    this.wurzel.append(b.wurzel);
    this.balken.set(id, b);
    return b;
  }

  /** Balken über Doppelgängern. Gegner sehen den Namen des echten, das eigene Team liest, was dahintersteckt. */
  attrappenZeigen(stand: Spielstand, bild: (id: number) => { ort: THREE.Vector3 } | null, kamera: THREE.Camera): void {
    for (const [id, b] of this.balken) {
      if (id < ATTRAPPE || stand.attrappen.some((a) => a.id === id)) continue;
      b.wurzel.remove();
      this.balken.delete(id);
    }
    for (const a of stand.attrappen) {
      const e = stand.einheiten.find((u) => u.id === a.von)!;
      const ort = bild(a.id)?.ort;
      if (!ort) continue;
      const b = this.balken.get(a.id) ?? this.balkenBauen(a.id, e, this.seite(e) === 'feind' ? championNach(e.champion).name : 'Doppelgänger');
      b.leben.style.transform = b.nachlauf.style.transform = `scaleX(${Math.min(1, a.leben / e.werte.leben)})`;
      b.schild.style.transform = 'scaleX(0)';
      const p = this.aufBild(ort.x, 2.35 * e.groesse, ort.z, kamera);
      b.wurzel.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`;
    }
  }

  /** Ein dickes Feld je Leben über jeder Pflanze. Was abgeschlagen ist, platzt weg und bleibt als leeres Feld stehen. */
  pflanzenZeigen(stand: Spielstand, kamera: THREE.Camera, unterMaus: number | null): void {
    for (const [id, e] of this.pflanzen) {
      if (stand.pflanzen.some((p) => p.id === id)) continue;
      // Das letzte Leben darf noch zerplatzen
      this.pflanzen.delete(id);
      for (const i of e.children) i.classList.add('weg');
      e.classList.add('leer');
      window.setTimeout(() => e.remove(), 450);
    }
    for (const p of stand.pflanzen) {
      let e = this.pflanzen.get(p.id);
      if (!e) {
        e = el('div', { class: `pflanzenleben ${p.art}` }, ...Array.from({ length: PFLANZEN[p.art].leben }, () => el('i')));
        this.wurzel.prepend(e);
        this.pflanzen.set(p.id, e);
      }
      [...e.children].forEach((i, nr) => i.classList.toggle('weg', nr >= p.leben));
      e.classList.toggle('gemeint', unterMaus === p.id);
      const o = this.aufBild(p.x, p.art === 'brezelstrauch' ? 2.35 : 1.75, p.z, kamera);
      e.style.transform = `translate(${o.x.toFixed(1)}px, ${o.y.toFixed(1)}px) translate(-50%, -100%)`;
    }
  }

  leeren(): void {
    for (const b of this.balken.values()) b.wurzel.remove();
    this.balken.clear();
    for (const e of this.pflanzen.values()) e.remove();
    this.pflanzen.clear();
    for (const s of this.sprueche.values()) s.e.remove();
    this.sprueche.clear();
    this.summen.clear();
    this.ausgewichen.clear();
    for (const t of this.texte) {
      t.alter = 1;
      t.e.className = '';
    }
  }

  private aufBild(x: number, y: number, z: number, kamera: THREE.Camera): { x: number; y: number } {
    this.v.set(x, y, z).project(kamera);
    return { x: ((this.v.x + 1) / 2) * window.innerWidth, y: ((1 - this.v.y) / 2) * window.innerHeight };
  }

  /** Knapp über dem Kopf, auch wenn die Figur gerade springt oder ein Riese ist. */
  private ueberFigur({ ort, ansicht: { wurzel } }: Darsteller, kamera: THREE.Camera): { x: number; y: number } {
    return this.aufBild(ort.x, 2.75 * wurzel.scale.y + wurzel.position.y * 0.8, ort.z, kamera);
  }

  private schreiben(d: Darsteller, text: string, art: string): Text {
    const t = this.texte[this.naechster++ % this.texte.length];
    Object.assign(t, { x: d.ort.x, y: 1.7, z: d.ort.z, alter: 0, seite: (this.naechster % 2 ? 1 : -1) * (26 + Math.random() * 26), mass: 0 });
    t.e.textContent = text;
    t.e.className = art;
    return t;
  }

  /** Sprechblase, die der Figur folgt. */
  spruch(d: Darsteller, text: string, laut: boolean): void {
    let s = this.sprueche.get(d.id);
    if (!s) {
      s = { e: el('q', {}), d, rest: 0 };
      this.wurzel.append(s.e);
      this.sprueche.set(d.id, s);
    }
    s.e.textContent = text;
    s.e.className = laut ? 'spruch laut' : 'spruch';
    s.rest = laut ? 2 : 1.5 + text.length * 0.045;
    s.e.animate([{ scale: 0.4, opacity: 0 }, { scale: 1.08, opacity: 1, offset: 0.7 }, { scale: 1, opacity: 1 }], { duration: 200 });
  }

  /** Kurzer Hinweis über einer Figur. */
  hinweis(d: Darsteller, text: string): void {
    if (d.sichtbar) this.schreiben(d, text, 'zustand');
  }

  /** Einzelnes Wort, das irgendwo in der Welt aufsteigt. */
  wort(x: number, y: number, z: number, text: string, art: string): void {
    if (!blickfeld.ort(x, z)) return;
    const t = this.texte[this.naechster++ % this.texte.length];
    Object.assign(t, { x, y, z, alter: 0, seite: 0, mass: 0 });
    t.e.textContent = text;
    t.e.className = art;
  }

  /** Schadenszahl. Je schwerer der Treffer (`kraft` von 0 bis 1), desto größer. Schnelle Folgen zählen in einer Zahl hoch. */
  schaden(d: Darsteller, menge: number, typ: 'koerper' | 'magie', selbst: boolean, kritisch = false, kraft = 0): void {
    if (!d.sichtbar || menge < 1) return;
    const k = `${d.id}-${typ}`;
    const s = this.summen.get(k);
    const klasse = (g: boolean) => `${typ}${selbst ? ' selbst' : ''}${kritisch ? ' kritisch' : ''}${g ? ' gross' : ''}`;
    const mass = (w: number) => (selbst ? 0.85 : 1) * (1 + 0.75 * w + (kritisch ? 0.2 : 0));
    // Volltreffer bekommen immer ihre eigene Zahl
    if (s && !kritisch && kraft < 0.45 && s.kraft < 0.45 && s.text.alter < 1 && this.zeit - s.zuletzt < SAMMELN.pause && this.zeit - s.beginn < SAMMELN.laenge) {
      s.menge += menge;
      s.zuletzt = this.zeit;
      s.kraft = Math.min(0.44, Math.max(s.kraft, kraft) + 0.04);
      s.text.e.textContent = String(Math.round(s.menge));
      Object.assign(s.text, { alter: 0, x: d.ort.x, z: d.ort.z, mass: mass(s.kraft) });
      return;
    }
    const text = this.schreiben(d, `${Math.round(menge)}${kritisch ? '!' : ''}`, klasse(kraft > 0.6));
    // Eigener Schaden steigt neben dem Ziel auf, abwechselnd rechts und links, damit die Figur zu sehen bleibt
    text.mass = mass(kraft);
    this.summen.set(k, { menge, kraft, zuletzt: this.zeit, beginn: this.zeit, text });
  }

  /** Der Balken eines Gegners zuckt, wenn du ihn triffst. */
  getroffen(id: number, kraft: number): void {
    const leiste = this.balken.get(id)?.leben.parentElement;
    leiste?.animate([{ filter: `brightness(${1.3 + kraft})`, scale: `${1 + 0.1 * kraft} ${1.1 + 0.45 * kraft}` }, { filter: 'none', scale: '1 1' }], { duration: 140 + 90 * kraft, easing: 'ease-out' });
  }

  heilung(d: Darsteller, menge: number): void {
    if (!d.sichtbar || menge < 1) return;
    // Zwei Heilungen auf einmal stünden genau übereinander. Dann steht dort die Summe
    const h = this.geheilt;
    if (h?.wer === d.id && h.text.alter < 0.06 && h.text.e.className === 'heilung') h.text.e.textContent = `+${Math.round((h.menge += menge))}`;
    else this.geheilt = { wer: d.id, menge, text: this.schreiben(d, `+${Math.round(menge)}`, 'heilung') };
  }

  zustand(d: Darsteller, art: Zustandsart): void {
    const text = ZUSTANDSTEXT[art];
    if (d.sichtbar && text) this.schreiben(d, text, 'zustand');
  }

  /** Schiebt Balken auseinander, die sich überdecken: Der weiter hinten stehende rückt nach oben. */
  private balkenOrdnen(orte: { id: number; x: number; y: number; h: number }[], dt: number): void {
    // Wer schon ausweicht, bleibt oben, solange er nicht deutlich weiter vorn steht. Sonst tauschen zwei Balken ständig die Plätze
    const rang = (o: { id: number; y: number }) => o.y - ((this.ausgewichen.get(o.id) ?? 0) > 5 ? 30 : 0);
    orte.sort((a, b) => rang(b) - rang(a));
    const fertig: { x: number; y: number; h: number }[] = [];
    for (const o of orte) {
      let hoch = 0;
      for (const f of fertig) {
        const frei = Math.abs(o.x - f.x) >= BALKENPLATZ.breite || o.y - hoch <= f.y - f.h || o.y - hoch - o.h >= f.y;
        if (!frei) hoch = o.y - f.y + f.h;
      }
      const alt = this.ausgewichen.get(o.id) ?? 0;
      const neu = dt > 0 ? alt + (hoch - alt) * (1 - Math.exp(-dt * 13)) : hoch;
      this.ausgewichen.set(o.id, neu);
      fertig.push({ x: o.x, y: o.y - hoch, h: o.h });
      o.y -= neu;
      this.balken.get(o.id)!.wurzel.style.transform = `translate(${o.x.toFixed(1)}px, ${o.y.toFixed(1)}px) translate(-50%, -100%)`;
    }
  }

  aktualisieren(dt: number, takt: number, einheiten: readonly Einheit[], darsteller: Map<number, Darsteller>, kamera: THREE.Camera): void {
    this.zeit += dt;
    const orte: { id: number; x: number; y: number; h: number }[] = [];
    for (const e of einheiten) {
      const b = this.balken.get(e.id);
      const d = darsteller.get(e.id);
      if (!b || !d) continue;
      const zeigen = d.sichtbar && !d.versteckt && lebt(e);
      b.wurzel.hidden = !zeigen;
      b.wurzel.classList.toggle('markiert', hat(e, 'markiert'));
      const s = schild(e);
      // Ragt der Schild über das volle Leben hinaus, schrumpft der Balken anteilig
      const voll = Math.max(e.werte.leben, e.leben + s);
      const leben = `scaleX(${e.leben / voll})`;
      b.leben.style.transform = b.nachlauf.style.transform = leben;
      b.schild.style.transform = `translateX(${(e.leben / voll) * 100}%) scaleX(${s / voll})`;
      if (e.werte.mana) b.mana.style.transform = `scaleX(${e.mana / e.werte.mana})`;
      if (pulsdaten(e)) b.mana.style.background = pulsfarbe(e);
      b.summe.hidden = !e.abschluss;
      if (e.abschluss) {
        const text = Math.round(e.abschluss.summe).toLocaleString('de-DE');
        if (b.summe.textContent !== text) b.summe.textContent = text;
      }
      const gezaehlt = e.zustaende.find((a) => a.art === 'angezaehlt');
      b.punkte.hidden = !gezaehlt;
      if (gezaehlt) {
        const p = championNach(einheiten.find((u) => u.id === gezaehlt.von)!.champion).kampf.passive;
        const text = p.art === 'ballwechsel' ? p.punkte[gezaehlt.staerke - 1] : '';
        if (b.punkte.textContent !== text) {
          b.punkte.textContent = text;
          b.punkte.animate([{ scale: 1.7 }, { scale: 1 }], { duration: 180, easing: 'ease-out' });
        }
        b.punkte.classList.toggle('letzter', p.art === 'ballwechsel' && gezaehlt.staerke === p.punkte.length - 1);
      }
      const neu = b.uhr.ablesen(e, takt);
      b.kontrolle.hidden = !b.uhr.art;
      if (b.uhr.art) {
        b.kontrollrest.style.transform = `scaleX(${b.uhr.anteil.toFixed(3)})`;
        if (neu) {
          b.kontrolltext.textContent = b.uhr.text;
          b.kontrolle.className = `kontrolle ${b.uhr.ganz ? 'ganz' : ''} ${b.uhr.art}`;
          b.kontrolle.animate([{ scale: 1.9 }, { scale: 0.92, offset: 0.7 }, { scale: 1 }], { duration: 240, easing: 'ease-out' });
        }
      }
      const z = Object.keys(DAUERZEICHEN).filter((a) => hat(e, a as Zustandsart)).join();
      if (z !== b.zeichenstand) {
        b.zeichenstand = z;
        b.zeichen.replaceChildren(...(z ? z.split(',') : []).map((a) => el('span', { class: a }, DAUERZEICHEN[a as Zustandsart]!)));
      }
      if (zeigen) orte.push({ id: e.id, ...this.ueberFigur(d, kamera), h: BALKENPLATZ.hoehe + (b.uhr.art ? BALKENPLATZ.kontrolle : 0) + (z ? BALKENPLATZ.zeichen : 0) });
    }
    this.balkenOrdnen(orte, dt);
    for (const [id, s] of this.sprueche) {
      s.rest -= dt;
      if (s.rest <= 0 || !s.d.sichtbar) {
        s.e.remove();
        this.sprueche.delete(id);
        continue;
      }
      const p = this.ueberFigur(s.d, kamera);
      // `translate` statt `transform`: Sonst verschiebt das Aufploppen die Blase quer über den Bildschirm
      s.e.style.translate = `calc(${p.x.toFixed(1)}px - 50%) calc(${(p.y - 44 - (this.ausgewichen.get(id) ?? 0)).toFixed(1)}px - 100%)`;
      s.e.style.opacity = Math.min(1, s.rest / 0.2).toFixed(2);
    }
    for (const t of this.texte) {
      if (t.alter >= 1) continue;
      if (t.mass) {
        this.zahlBewegen(t, dt, kamera);
        continue;
      }
      t.alter = Math.min(1, t.alter + dt / (t.e.classList.contains('wort') ? 1.5 : 0.9));
      const p = this.aufBild(t.x, t.y, t.z, kamera);
      const hoch = 1 - (1 - t.alter) ** 2.5;
      t.e.style.transform = `translate(${(p.x + t.seite * (0.7 + 0.5 * hoch)).toFixed(1)}px, ${(p.y - hoch * 58).toFixed(1)}px) translate(-50%, -50%) scale(${(1.25 - hoch * 0.35).toFixed(3)})`;
      t.e.style.opacity = t.alter > 0.6 ? ((1 - t.alter) / 0.4).toFixed(2) : '1';
      if (t.alter >= 1) t.e.className = '';
    }
  }

  /** Schadenszahl: springt groß auf, steht einen Moment und steigt dann weg. */
  private zahlBewegen(t: Text, dt: number, kamera: THREE.Camera): void {
    t.alter = Math.min(1, t.alter + dt / (0.75 + 0.25 * t.mass));
    const p = this.aufBild(t.x, t.y, t.z, kamera);
    const s = t.alter * (0.75 + 0.25 * t.mass);
    const knall = 1 + 0.75 * Math.exp(-s * 24);
    const hoch = 1 - (1 - t.alter) ** 2;
    const weg = t.alter > 0.62 ? (1 - t.alter) / 0.38 : 1;
    t.e.style.transform = `translate(${(p.x + t.seite * (1 + 0.45 * hoch)).toFixed(1)}px, ${(p.y - hoch * 46).toFixed(1)}px) translate(-50%, -50%) scale(${(t.mass * knall * (0.7 + 0.3 * weg)).toFixed(3)})`;
    t.e.style.opacity = weg.toFixed(2);
    if (t.alter >= 1) t.e.className = '';
  }
}
