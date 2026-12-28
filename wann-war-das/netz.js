// Verbindung zwischen den Handys. Der Host wartet unter einem Code, die anderen rufen ihn an.
// Gefunden wird sich über einen Briefkasten in der Firebase-Datenbank, danach reden die Handys
// direkt miteinander (WebRTC). Kommt keine direkte Leitung zustande, laufen die kurzen
// Nachrichten weiter über den Briefkasten. In der Datenbank liegen auch die Spielstände von
// 20 Ab und die Räume der Arena: Hier wird nur unter „wannwardas“ gelesen und geschrieben.
// Die Zugriffsregeln für alle Spiele zusammen stehen in freunde-arena/datenbankregeln.json.
{
  "use strict";
  const FIREBASE = "https://www.gstatic.com/firebasejs/12.7.0/";
  const DATENBANK = self.WWD_DATENBANK || "https://schaefer-games-default-rtdb.europe-west1.firebasedatabase.app/";
  const BEREICH = "wannwardas";
  const HELFER = [{ urls: ["stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"] }]; // sagen einem Handy seine Adresse im Internet
  const PULS = 3000, STILLE = 10000, GEDULD = 9000;
  const ADRESSE = /^[a-z0-9]{16,40}$/;

  const kennung = (n = 20) => Array.from(crypto.getRandomValues(new Uint8Array(n)), z => "abcdefghijklmnopqrstuvwxyz234567"[z & 31]).join("");
  const still = f => console.info("Lobby:", f && f.message ? f.message : f);
  class Stoerung extends Error { constructor(grund) { super(grund); this.grund = grund; } }
  const grundVon = f => (f instanceof Stoerung ? f : new Stoerung(/permission.?denied/i.test(String(f && f.message)) ? "gesperrt" : "offline"));
  const mitFrist = (p, ms = GEDULD) => Promise.race([p, new Promise((_, nein) => setTimeout(() => nein(new Stoerung("offline")), ms))]);

  let bereit = null;
  function datenbank() {
    bereit = bereit || mitFrist(Promise.all([import(FIREBASE + "firebase-app.js"), import(FIREBASE + "firebase-database.js")]), 15000)
      .then(([app, d]) => ({ d, db: d.getDatabase(app.initializeApp({ databaseURL: DATENBANK }, BEREICH)) }))
      .catch(f => { bereit = null; throw grundVon(f); });
    return bereit;
  }

  // Der eigene Briefkasten. Gelesene Briefe werden gleich gelöscht.
  async function postamt(adresse, beiBrief, beiNetz) {
    const { d, db } = await datenbank();
    d.goOnline(db);
    const ort = (...teile) => d.ref(db, [BEREICH, ...teile].join("/")), kasten = ort("post", adresse);
    const amt = { d, ort, adresse, online: false, zu: false,
      senden(an, inhalt, fach) {
        if (amt.zu || !amt.online) return;
        const zettel = fach ? ort("post", an, fach) : d.push(ort("post", an));
        if (fach) d.onDisconnect(zettel).remove().catch(still); // holt ihn niemand ab, verschwindet er mit uns
        d.set(zettel, { von: adresse, text: JSON.stringify(inhalt), zeit: d.serverTimestamp() }).catch(still);
      },
      leeren(wessen) { if (!amt.zu) d.remove(ort("post", wessen)).catch(still); },
      schliessen() {
        if (amt.zu) return; amt.zu = true; abs.forEach(ab => ab()); document.removeEventListener("visibilitychange", wecken);
        d.remove(kasten).catch(still); setTimeout(() => { if (!benutzer) d.goOffline(db); }, 1500); benutzer--;
      } };
    benutzer++;
    // Nach dem Sperrbildschirm ist die alte Leitung oft tot, ohne dass es jemand merkt.
    let weg = 0; const wecken = () => { if (document.hidden) weg = Date.now(); else if (weg && Date.now() - weg > 8000) { d.goOffline(db); d.goOnline(db); } };
    document.addEventListener("visibilitychange", wecken);
    const abs = [
      d.onValue(d.ref(db, ".info/connected"), s => { amt.online = s.val() === true; if (amt.online) d.onDisconnect(kasten).remove().catch(still); beiNetz(amt.online); }),
      d.onChildAdded(kasten, s => {
        const b = s.val() || {}; d.remove(s.ref).catch(still);
        if (!ADRESSE.test(b.von) || typeof b.text !== "string") return;
        let inhalt; try { inhalt = JSON.parse(b.text); } catch { return; }
        if (inhalt && typeof inhalt === "object" && typeof inhalt.f === "string") beiBrief(b.von, inhalt);
      }, still),
    ];
    return amt;
  }
  let benutzer = 0;

  // Eine Leitung zu einem anderen Handy. Der Faden gehört zu genau einem Verbindungsversuch.
  class Leitung {
    constructor(amt, an, faden, beiNachricht) { Object.assign(this, { amt, an, faden, beiNachricht, pc: null, kanal: null, warten: [], gehoert: performance.now() }); }
    get direkt() { return !!this.kanal && this.kanal.readyState === "open" && this.pc.connectionState === "connected"; }
    senden(n) {
      if (this.direkt) try { return this.kanal.send(JSON.stringify(n)); } catch (f) { still(f); }
      this.amt.senden(this.an, { f: this.faden, n });
    }
    ankommen(n) { this.gehoert = performance.now(); if (n && typeof n === "object") this.beiNachricht(n); }
    aufbauen() {
      if (this.pc || !self.RTCPeerConnection) return this.pc;
      this.pc = new RTCPeerConnection({ iceServers: HELFER });
      this.pc.onicecandidate = ({ candidate }) => { if (candidate) this.amt.senden(this.an, { f: this.faden, eis: candidate.toJSON() }); };
      this.pc.ondatachannel = ({ channel }) => this.nutzen(channel);
      return this.pc;
    }
    nutzen(kanal) { this.kanal = kanal; kanal.onmessage = e => { try { this.ankommen(JSON.parse(e.data)); } catch (f) { still(f); } }; }
    async beschreiben() { await this.pc.setLocalDescription(); const { type, sdp } = this.pc.localDescription; this.amt.senden(this.an, { f: this.faden, sdp: { type, sdp } }); }
    anbieten() { if (this.aufbauen()) { this.nutzen(this.pc.createDataChannel("quiz")); this.beschreiben().catch(still); } }
    async brief(b) {
      if (b.n) return this.ankommen(b.n);
      if (!b.sdp && !b.eis || !this.aufbauen()) return;
      // Wegbeschreibungen dürfen erst dazu, wenn die Gegenseite beschrieben ist
      if (b.eis) { if (this.pc.remoteDescription) await this.pc.addIceCandidate(b.eis); else this.warten.push(b.eis); return; }
      await this.pc.setRemoteDescription(b.sdp);
      for (const eis of this.warten.splice(0)) await this.pc.addIceCandidate(eis);
      if (b.sdp.type === "offer") await this.beschreiben();
    }
    schliessen() { const pc = this.pc; this.beiNachricht = () => {}; if (pc) setTimeout(() => pc.close(), 600); }
  }

  // Ruft fn alle PULS Millisekunden. Hat das Handy geschlafen, gilt niemand als verstummt.
  function pulsgeber(fn, leitungen) {
    let alt = performance.now();
    const uhr = setInterval(() => {
      const jetzt = performance.now(); if (jetzt - alt > PULS * 2.5) for (const l of leitungen()) l.gehoert = jetzt;
      alt = jetzt; fn(jetzt);
    }, PULS);
    return () => clearInterval(uhr);
  }

  // ---------- Host ----------
  // code() liefert einen Vorschlag. Beim Fortsetzen ist es immer derselbe, sonst jedes Mal ein neuer.
  async function hosten({ code, fest, adresse, beiNachricht, beiWeg, beiNetz }) {
    const gaeste = new Map();
    let raum = null, eintragen = () => {};
    const amt = await postamt(adresse, (von, b) => {
      const { d, ort } = amt; let l = gaeste.get(von);
      if (!l || l.faden !== b.f) {
        if (!b.n || b.n.art !== "hallo") { if (b.n) amt.senden(von, { f: b.f, wer: true }); return; }
        if (!l && gaeste.size >= 30) return;
        if (l) l.schliessen();
        l = new Leitung(amt, von, b.f, n => beiNachricht(von, n)); gaeste.set(von, l); l.anbieten();
        d.onDisconnect(ort("post", von)).remove().catch(still); // stürzt der Host ab, bleibt auch dort nichts liegen
      }
      l.brief(b).catch(still);
    }, an => { if (an) eintragen(); beiNetz(an); });
    const { d, ort } = amt;
    let ab = () => {};
    try {
      for (let versuch = 0; !raum; versuch++) {
        const c = code(), s = await mitFrist(d.get(ort("raeume", c)));
        if (fest || !s.exists() || s.val().host === adresse) raum = c;
        else if (versuch > 8) throw new Stoerung("offline");
      }
      const eintrag = () => ({ host: adresse, zeit: d.serverTimestamp() }), hier = ort("raeume", raum);
      await mitFrist(d.set(hier, eintrag()));
      eintragen = () => { d.onDisconnect(hier).remove().catch(still); d.set(hier, eintrag()).catch(still); };
      d.onDisconnect(hier).remove().catch(still);
      // Eine alte, abgerissene Verbindung kann den Eintrag noch nachträglich löschen
      ab = d.onValue(hier, s => { if (!s.exists() && !amt.zu && amt.online) eintragen(); }, still);
    } catch (f) { amt.schliessen(); throw grundVon(f); }
    const trennen = von => { const l = gaeste.get(von); if (!l) return; gaeste.delete(von); l.schliessen(); setTimeout(() => { if (!gaeste.has(von)) amt.leeren(von); }, 3000); };
    const stopp = pulsgeber(jetzt => { for (const [von, l] of gaeste) { if (jetzt - l.gehoert > STILLE) { trennen(von); beiWeg(von); } else l.senden({ art: "puls" }); } }, () => gaeste.values());
    return {
      code: raum, trennen,
      senden(von, n) { const l = gaeste.get(von); if (l) l.senden(n); },
      direkt: () => [...gaeste.values()].filter(l => l.direkt).length,
      schliessen() {
        stopp(); ab(); eintragen = () => {}; for (const l of gaeste.values()) l.schliessen();
        d.remove(ort("raeume", raum)).catch(still); setTimeout(() => amt.schliessen(), 300);
      },
    };
  }

  // ---------- Gast ----------
  // hallo() und puls() liefern, was dem Host beim Anklopfen und danach alle paar Sekunden gesagt wird.
  async function beitreten({ code, neu, hallo, puls, beiNachricht, beiLage }) {
    const adresse = kennung();
    let host = null, leitung = null, verbunden = false, zu = false, seit = performance.now(), gemeldet = false;
    const klopfen = () => { if (leitung) amt.senden(host, { f: leitung.faden, n: hallo() }, adresse); };
    const anrufen = () => { if (leitung) leitung.schliessen(); leitung = new Leitung(amt, host, kennung(8), ankunft); klopfen(); };
    const ankunft = n => { if (!verbunden) { verbunden = true; gemeldet = false; beiLage("da"); } beiNachricht(n); };
    const verloren = () => { verbunden = false; seit = performance.now(); };
    const suchen = async () => {
      const s = await mitFrist(amt.d.get(amt.ort("raeume", code))), v = s.val();
      if (!v || !ADRESSE.test(v.host)) return false;
      if (v.host !== host || !leitung) { host = v.host; anrufen(); }
      return true;
    };
    const amt = await postamt(adresse, (von, b) => {
      if (zu || von !== host || !leitung || b.f !== leitung.faden) return;
      if (b.wer) { verloren(); return anrufen(); }
      leitung.brief(b).catch(still);
    }, () => {});
    try { if (!await suchen() && neu) throw new Stoerung("code"); } catch (f) { if (neu) { amt.schliessen(); throw grundVon(f); } }
    const pruefen = () => {
      const jetzt = performance.now();
      if (verbunden && jetzt - leitung.gehoert > STILLE) { verloren(); gemeldet = true; beiLage("weg"); anrufen(); }
      if (verbunden) return leitung.senden(puls());
      if (!gemeldet && jetzt - seit > GEDULD - PULS) { gemeldet = true; beiLage("weg"); }
      suchen().then(da => { if (da && !verbunden && !zu) klopfen(); }, still);
    };
    const stopp = pulsgeber(pruefen, () => (leitung ? [leitung] : []));
    return {
      senden(n) { if (leitung && verbunden) leitung.senden(n); },
      direkt: () => !!leitung && leitung.direkt,
      schliessen() { zu = true; stopp(); setTimeout(() => { if (leitung) leitung.schliessen(); amt.schliessen(); }, 300); },
    };
  }

  self.WWD_NETZ = { kennung, hosten, beitreten };
}
