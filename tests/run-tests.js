"use strict";
const Icones = require("../icones.js");
const Filtres = require("../filtres.js");
const Chrome = require("../chrome-natif.js");
const Hote = require("../hote-iframe.js");
let checks = 0;
function ok(cond, label) { checks++; if (!cond) throw new Error(label); }

// Icones : une famille, currentColor, aucun glyphe texte.
for (const nom of Object.keys(Icones.PATHS)) {
  const svg = Icones.svg(nom, 20);
  ok(svg.includes('viewBox="0 0 24 24"'), "icone viewBox " + nom);
  ok(svg.includes('stroke="currentColor"'), "icone currentColor " + nom);
  ok(svg.includes('width="20"'), "icone taille " + nom);
}
ok(Icones.svg("inconnue").includes("<svg"), "icone inconnue sans crash");

// Filtres : OU dans la famille, ET entre familles, compte affiche
// egale compte resultant par bascule, recherche par mots sans
// accents.
const items = [
  { id: 1, couleur: ["rouge"], taille: ["s"], texte: "La réunion des parapluies" },
  { id: 2, couleur: ["bleu"], taille: ["m"], texte: "Budget biscuits" },
  { id: 3, couleur: ["rouge", "bleu"], taille: ["s"], texte: "Classeur bleu" },
  { id: 4, couleur: [], taille: ["l"], texte: "Arbre du hall" },
];
const moteur = Filtres.createEngine([
  { key: "couleur", label: "Couleur", options: ["rouge", "bleu", "vert"],
    values: (item) => item.couleur },
  { key: "taille", label: "Taille", options: ["s", "m", "l"],
    values: (item) => item.taille },
], (item) => item.texte);
ok(moteur.apply(items, { couleur: ["rouge", "bleu"] }).length === 3, "OU famille");
ok(moteur.apply(items, { couleur: ["rouge"], taille: ["m"] }).length === 0, "ET familles");
ok(moteur.apply(items, { search: "reunion parapluies" }).length === 1, "recherche mots");
ok(moteur.apply(items, { search: "RÉUNION" }).length === 1, "recherche accents casse");
for (const key of ["couleur", "taille"]) {
  const base = { couleur: ["rouge"], search: "" };
  const comptes = moteur.counts(items, base, key);
  for (const valeur of moteur.options(items, key)) {
    ok(comptes[valeur] === moteur.apply(items, moteur.toggle(base, key, valeur)).length,
      "compte resultant " + key + " " + valeur);
  }
}
ok(moteur.counts(items, {}, "couleur").vert === 0, "option zero visible");
ok(moteur.activeFamilies({ couleur: ["rouge"] }).join() === "couleur", "familles actives");
ok(!moteur.isActive(moteur.empty()), "vide inactif");

// Chrome d'interface : tap vide bascule, scroll masque, interactif
// ne bascule jamais, fiche ouverte protege.
function fauxRoot() {
  const listeners = {};
  return {
    scrollTop: 0,
    addEventListener: (type, fn) => { listeners[type] = fn; },
    removeEventListener: (type) => { delete listeners[type]; },
    fire: (type, event) => listeners[type] && listeners[type](event || {}),
  };
}
const root = fauxRoot();
const shell = { classes: new Set(),
  classList: { toggle: (nom, force) => force ? shell.classes.add(nom) : shell.classes.delete(nom) } };
let fiche = false;
const chrome = Chrome.createInterfaceChrome({
  root,
  shell: () => shell,
  hiddenClass: "masque",
  isSheetOpen: () => fiche,
});
const cibleVide = { closest: () => null };
const cibleBouton = { closest: () => ({}) };
root.fire("click", { target: cibleVide });
ok(!chrome.isVisible() && shell.classes.has("masque"), "tap vide masque");
root.fire("click", { target: cibleBouton });
ok(!chrome.isVisible(), "bouton ne bascule pas");
root.fire("click", { target: cibleVide });
ok(chrome.isVisible(), "tap vide reaffiche");
root.scrollTop = 120;
root.fire("scroll");
ok(!chrome.isVisible(), "scroll masque");
chrome.show();
fiche = true;
root.fire("click", { target: cibleVide });
ok(chrome.isVisible(), "fiche ouverte, pas de bascule");
chrome.destroy();

// Scroll lu sur le conteneur reel quand root ne defile pas,
// shell fixe plein ecran de Card Maker.
const rootFixe = fauxRoot();
let positionShell = 0;
const chromeShell = Chrome.createInterfaceChrome({
  root: rootFixe,
  shell: () => shell,
  hiddenClass: "masque",
  scrollTop: () => positionShell,
});
positionShell = 240;
rootFixe.fire("scroll", { target: { closest: () => null } });
ok(!chromeShell.isVisible(), "scroll du shell masque, root fixe");
chromeShell.show();
chromeShell.ignoreScroll(400);
positionShell = 900;
rootFixe.fire("scroll", { target: { closest: () => null } });
ok(chromeShell.isVisible(), "ignoreScroll couvre le shell");
chromeShell.destroy();

// Chrome natif : hideNavigation feature-detecte, restauration.
let cache = 0;
let restaure = 0;
const classes = new Set(["has-native-chrome"]);
const fauxDoc = {
  body: { classList: {
    contains: (nom) => classes.has(nom),
    toggle: () => {},
  } },
  defaultView: {
    setTimeout: (fn) => { fn(); return 1; },
    clearTimeout: () => {},
    requestAnimationFrame: (fn) => fn(),
    MutationObserver: class { observe() {} disconnect() {} },
    innerHeight: 874,
    visualViewport: { height: 874 },
  },
  querySelector: () => null,
};
const etatsNatifs = [];
const natif = Chrome.createNativeChrome({
  app: { mobileNavbar: {
    hideNavigation: () => { cache++; classes.add("is-hidden-nav"); },
    restoreNavigation: () => { restaure++; classes.delete("is-hidden-nav"); },
  } },
  getDocument: () => fauxDoc,
  isActive: () => true,
  isSheetOpen: () => false,
  isPanelOpen: () => true,
  onEtat: (etat) => etatsNatifs.push(etat.navNativeBloquante),
});
natif.hide();
ok(cache === 1 && natif.isHidden(), "hideNavigation appele et verifie");
ok(etatsNatifs[0] === true && etatsNatifs.includes(false) &&
  natif.isBloquante() === false && natif.etat().navNativeMasquee,
  "etat bloquante publie puis libere, geometrie repoussee");
natif.restore();
ok(restaure === 1 && !natif.isHidden(), "restoreNavigation appele");
ok(natif.isBloquante() === false, "bloquante retiree a la restauration");

// ------------------------------------------------------------------
// Mini DOM synthetique pour tester les composants sans navigateur.
// Supporte ce que les modules utilisent : createElement, classes,
// attributs, dataset, listeners, closest, querySelectorAll simple.
// La geometrie reelle 402 par 874 est prouvee par la simulation
// tests/simulation, pas ici.
const Composants = require("../composants.js");
const Chat = require("../chat.js");
const Autocomplete = require("../autocomplete.js");
const Ecriture = require("../ecriture.js");
global.IconesPartagees = Icones;
global.ComposantsPartages = Composants;

function fauxDocument() {
  const doc = { defaultView: null };
  function correspond(el, selecteur) {
    return selecteur.split(",").some((brut) => {
      const s = brut.trim();
      if (s.startsWith(".")) return el.classes.has(s.slice(1));
      if (s.startsWith("[")) {
        const m = s.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/);
        if (!m) return false;
        const v = el.getAttribute(m[1]);
        return m[2] === undefined ? v !== null : v === m[2];
      }
      return el.tagName === s.toUpperCase();
    });
  }
  function element(tag) {
    const el = {
      tagName: tag.toUpperCase(), children: [], parent: null,
      classes: new Set(), attrs: {}, listeners: {}, dataset: {},
      style: { setProperty: (k, v) => { el.style[k] = v; } },
      ownerDocument: doc, value: "", disabled: false, hidden: false,
      scrollHeight: 40, selectionStart: 0, selectionEnd: 0,
      _texte: "", _html: "",
      classList: {
        add: (c) => el.classes.add(c),
        remove: (c) => el.classes.delete(c),
        contains: (c) => el.classes.has(c),
        toggle: (c, force) => {
          const actif = force === undefined ? !el.classes.has(c) : force;
          if (actif) el.classes.add(c); else el.classes.delete(c);
          return actif;
        },
      },
      setAttribute: (k, v) => { el.attrs[k] = String(v); },
      getAttribute: (k) => (k in el.attrs ? el.attrs[k] : null),
      appendChild: (enfant) => {
        enfant.parent = el; el.children.push(enfant); return enfant;
      },
      addEventListener: (type, fn) => {
        (el.listeners[type] = el.listeners[type] || []).push(fn);
      },
      removeEventListener: () => {},
      fire: (type, event) => {
        const e = Object.assign({ target: el, preventDefault() {
          e.defaultPrevented = true;
        } }, event || {});
        for (const fn of (el.listeners[type] || []).slice()) fn(e);
        return e;
      },
      click: () => el.fire("click"),
      focus: () => { doc.activeElement = el; },
      blur: () => el.fire("blur"),
      setSelectionRange: (a, b) => {
        el.selectionStart = a; el.selectionEnd = b;
      },
      remove: () => {
        if (el.parent) {
          el.parent.children = el.parent.children.filter((c) => c !== el);
        }
      },
      closest: (selecteur) => {
        let courant = el;
        while (courant) {
          if (correspond(courant, selecteur)) return courant;
          courant = courant.parent;
        }
        return null;
      },
      querySelectorAll: (selecteur) => {
        const sortie = [];
        const visiter = (noeud) => {
          for (const enfant of noeud.children) {
            if (correspond(enfant, selecteur)) sortie.push(enfant);
            visiter(enfant);
          }
        };
        visiter(el);
        return sortie;
      },
      querySelector: (selecteur) => el.querySelectorAll(selecteur)[0] || null,
      getBoundingClientRect: () => ({ bottom: 856, top: 780 }),
    };
    Object.defineProperty(el, "className", {
      get: () => Array.from(el.classes).join(" "),
      set: (v) => {
        el.classes = new Set(String(v).split(/\s+/).filter(Boolean));
      },
    });
    Object.defineProperty(el, "textContent", {
      get: () => el._texte + el.children.map((c) => c.textContent).join(""),
      set: (v) => { el._texte = String(v); el.children = []; },
    });
    Object.defineProperty(el, "innerHTML", {
      get: () => el._html,
      set: (v) => { el._html = String(v); if (!v) el.children = []; },
    });
    return el;
  }
  doc.createElement = element;
  doc.createTextNode = (texte) => {
    const noeud = element("span");
    noeud._texte = String(texte);
    return noeud;
  };
  doc.defaultView = {
    innerHeight: 874,
    setTimeout: (fn) => { fn(); return 1; },
    clearTimeout: () => {},
    getComputedStyle: () => ({ transform: "none" }),
    getSelection: () => "",
    Event: class { constructor(type) { this.type = type; } },
  };
  return doc;
}
function texteDe(el) { return el.textContent; }

// Composants : dock, utilitaire, panneau, rangee, fiche, segmente.
const doc = fauxDocument();
let ongletChoisi = null;
const dock = Composants.dock({
  document: doc, actif: "droite",
  onglets: [
    { key: "gauche", label: "Gauche", icon: "apercu" },
    { key: "droite", label: "Droite", icon: "revision", badge: 3 },
    { key: "vide", label: "Vide", icon: "cartes", badge: 0 },
  ],
  onChange: (key) => { ongletChoisi = key; },
});
ok(dock.querySelectorAll(".omc-onglet").length === 3, "dock 3 onglets");
ok(dock.querySelectorAll(".omc-onglet-actif").length === 1, "dock actif unique");
ok(dock.querySelectorAll(".omc-badge").length === 1, "badge masque a zero");
dock.querySelectorAll(".omc-onglet")[0].click();
ok(ongletChoisi === "gauche", "dock onChange");

let filtresOuverts = 0;
let resets = 0;
const utilitaire = Composants.rangeeUtilitaire({
  document: doc,
  filtres: { ouvert: true, badge: 2, resetActif: true,
    onToggle: () => { filtresOuverts++; },
    onReset: () => { resets++; } },
  git: { onClick: () => {} },
  fermer: { onClick: () => {}, label: "Fermer la vue" },
});
ok(utilitaire.querySelector(".omc-btn-filtres")
  .getAttribute("aria-expanded") === "true", "filtres aria-expanded");
ok(utilitaire.querySelectorAll(".omc-pilule-btn").length === 2, "pilule Git X");
ok(utilitaire.querySelector(".omc-pilule-separateur") !== null, "separateur Git X");
utilitaire.querySelector(".omc-btn-filtres").click();
utilitaire.querySelector(".omc-btn-reinit").click();
ok(filtresOuverts === 1 && resets === 1, "utilitaire actions");
const utilitaireSansFiltres = Composants.rangeeUtilitaire({
  document: doc, filtres: null,
  git: { onClick: () => {} }, fermer: { onClick: () => {} },
});
ok(utilitaireSansFiltres.querySelector(".omc-btn-filtres") === null,
  "vue sans filtres, Git X reste");

let bascule = null;
const panneau = Composants.panneauFiltres({
  document: doc,
  recherche: { valeur: "abc", placeholder: "Chercher", onInput: () => {} },
  compte: "2 sur 5 éléments",
  familles: [{ key: "couleur", label: "Couleur",
    valeurs: [
      { valeur: "rouge", label: "Rouge", compte: 2, actif: true },
      { valeur: "vert", label: "Vert", compte: 0, actif: false },
    ],
    onToggle: (key, valeur) => { bascule = key + ":" + valeur; } }],
  actions: [{ label: "Réinitialiser", icone: "reinitialiser", onClick: () => {} }],
  onFermer: () => {},
});
ok(panneau.querySelectorAll(".omc-chip").length === 2, "panneau chips");
ok(panneau.querySelector(".omc-chip-zero") !== null, "chip zero visible");
ok(texteDe(panneau).includes("2 sur 5"), "panneau compte resultant");
panneau.querySelectorAll(".omc-chip")[1].click();
ok(bascule === "couleur:vert", "panneau bascule famille");

// Panneau filtres en listes, patron explorateur : grille deux
// colonnes, select par famille, option vide, compte dans
// l'option, choix unique remonte par onChoix.
let choixListe = null;
const panneauListes = Composants.panneauFiltres({
  document: doc,
  familles: [
    { key: "couleur", label: "Couleur", type: "liste",
      valeurs: [
        { valeur: "rouge", label: "Rouge", compte: 2, actif: true },
        { valeur: "vert", label: "Vert", compte: 0, actif: false },
      ],
      onChoix: (key, valeur) => { choixListe = key + ":" + valeur; } },
    { key: "taille", label: "Taille", type: "liste", videLabel: "Toutes",
      valeurs: [{ valeur: "s", label: "S", compte: 2, actif: false }],
      onChoix: (key, valeur) => { choixListe = key + ":" + valeur; } },
  ],
});
ok(panneauListes.querySelector(".omc-filtres-grille") !== null,
  "listes grille");
ok(panneauListes.querySelectorAll(".omc-filtre-select").length === 2,
  "listes deux selects");
ok(panneauListes.querySelectorAll(".omc-chip").length === 0,
  "listes aucun chip");
const selectCouleur = panneauListes.querySelectorAll(".omc-filtre-select")[0];
ok(selectCouleur.value === "rouge", "liste valeur active");
ok(texteDe(selectCouleur).includes("Toutes") &&
  texteDe(selectCouleur).includes("Rouge · 2") &&
  texteDe(selectCouleur).includes("Vert · 0"),
  "liste option vide et comptes");
selectCouleur.value = "vert";
selectCouleur.fire("change");
ok(choixListe === "couleur:vert", "liste onChoix");
selectCouleur.value = "";
selectCouleur.fire("change");
ok(choixListe === "couleur:", "liste vide retire le filtre");

let segmentChoisi = null;
const segmente = Composants.segmente({
  document: doc, actif: "b", gardeFocus: true,
  choix: [{ key: "a", label: "Alpha" }, { key: "b", label: "Bêta", badge: 2 }],
  onChange: (key) => { segmentChoisi = key; },
});
ok(segmente.style["--omc-seg-n"] === "2", "segmente nombre");
ok(segmente.style["--omc-seg-i"] === "1", "segmente index actif");
const boutonSegment = segmente.querySelectorAll(".omc-segment")[0];
ok(boutonSegment.fire("pointerdown").defaultPrevented === true,
  "segmente garde focus pointerdown");
ok(boutonSegment.fire("mousedown").defaultPrevented === true,
  "segmente garde focus mousedown");
boutonSegment.click();
ok(segmentChoisi === "a" && segmente.style["--omc-seg-i"] === "0",
  "segmente bascule et pastille glisse");

const rangee = Composants.rangeeListe({
  document: doc, sur: "Référence 12",
  titre: "Un titre très long qui doit rester complet et passer à la ligne",
  sous: "Sous-titre complet", meta: "Collection, tome 2",
  pastilles: [{ label: "En cours", variante: "accent" }],
  position: "3 sur 12", onClick: () => {},
});
ok(texteDe(rangee).includes("rester complet"), "rangee titre complet");
ok(texteDe(rangee).includes("3 sur 12"), "rangee position");

const ficheEl = Composants.fiche({
  document: doc, sur: "Référence 12", titre: "Titre de fiche complet",
  pastille: { label: "À réviser", variante: "accent2" },
  onFermer: () => {},
  segments: { actif: "face",
    choix: [{ key: "face", label: "Face" },
      { key: "questions", label: "Questions", badge: 4 }],
    onChange: () => {} },
  actions: Composants.barreActions({
    document: doc,
    precedent: { onClick: () => {}, disabled: true },
    action: { label: "Approuver", icone: "check", onClick: () => {} },
    suivant: { onClick: () => {} },
    position: "1 sur 9",
  }),
});
ok(ficheEl.scroll !== undefined, "fiche zone defilement exposee");
ok(ficheEl.querySelector(".omc-segmente") !== null, "fiche segmente");
ok(ficheEl.querySelector(".omc-barre-actions") !== null, "fiche barre actions");
ok(ficheEl.querySelectorAll(".omc-segment")[1]
  .getAttribute("aria-selected") === "false", "fiche segment aria");

// Chat : semantique Entrée pure, garde focus, envoi, brouillon.
ok(Chat.decisionEntree({ value: "abc", selectionStart: 3,
  selectionEnd: 3, mode: "envoi" }) === "envoi", "Entree envoie");
ok(Chat.decisionEntree({ value: "commentaire", selectionStart: 11,
  selectionEnd: 11, mode: "citation" }) === "saut",
  "citation Entree separe");
ok(Chat.decisionEntree({ value: "commentaire\ntexte cite\n",
  selectionStart: 23, selectionEnd: 23, mode: "citation" }) === "envoi",
  "citation double Entree envoie");
ok(Chat.decisionEntree({ value: "une ligne\n\n",
  selectionStart: 11, selectionEnd: 11, mode: "citation" }) === "envoi",
  "citation ligne vide finale envoie");
ok(Chat.decisionEntree({ value: "abc", selectionStart: 3,
  selectionEnd: 3, mode: "envoi", shiftKey: true }) === "saut",
  "Maj Entree saut");
ok(Chat.decisionEntree({ value: "abc", selectionStart: 3,
  selectionEnd: 3, mode: "envoi", isComposing: true }) === "saut",
  "IME jamais envoi");
ok(Chat.decisionEntree({ value: "abc", selectionStart: 3,
  selectionEnd: 3, mode: "envoi", defaultPrevented: true }) === "ignore",
  "autocomplete ouvert, chat ne fait rien");
ok(Chat.calculerLevee({ iframeTop: 0, basVisible: 546 }, 856) === 318,
  "levee clavier calculee");
ok(Chat.calculerLevee({ iframeTop: 0, basVisible: 874 }, 856) === 0,
  "levee zero webview retreci");
ok(Chat.calculerLevee(null, 856) === null, "levee sans geometrie");

// Anticipation clavier : defaut iframe, transform au focus.
// DOM direct anticipation false, aucun transform au focus, a
// la geometrie ni au blur, callbacks toujours appeles, aucun
// apprentissage, sinon double compte avec le viewport retreci.
const docAnticipation = fauxDocument();
const barreAnticipation = Chat.createBarreChat({
  document: docAnticipation, placeholder: "Écris",
  clavier: { hauteurApprise: 328 },
  onSend: async () => ({ ok: true }),
});
barreAnticipation.champ.fire("focus");
ok(Boolean(barreAnticipation.style.transform) &&
  barreAnticipation.style.transform.includes("translateY(-"),
  "anticipation par defaut monte au focus, vu " +
  barreAnticipation.style.transform);
ok(barreAnticipation.diagnosticClavier().some((l) =>
  l.includes("focus, amorce 328")),
  "diagnostic clavier borne des le focus");
const docDiag = fauxDocument();
docDiag.body = docDiag.createElement("body");
let diagRecu = null;
const barreDiag = Chat.createBarreChat({
  document: docDiag, placeholder: "Écris",
  clavier: { hauteurApprise: 328,
    onDiagnostic: (d, h, appris) => { diagRecu = [d, h, appris]; } },
  onSend: async () => ({ ok: true }),
});
barreDiag.champ.fire("focus");
ok(docDiag.body.classes.has("clavier-actif"),
  "classe clavier-actif au focus");
barreDiag.surGeometrie({ innerH: 546, vvH: 546, vvOffsetTop: 0,
  iframeTop: 0, iframeBottom: 546, iframeH: 546,
  basVisible: 546, leveeIframe: 0 });
barreDiag.champ.fire("blur");
ok(!docDiag.body.classes.has("clavier-actif"),
  "classe clavier-actif retiree au blur");
ok(barreDiag.diagnosticClavier().length <= 40 &&
  barreDiag.diagnosticClavier().some((l) => l.includes("blur")),
  "diagnostic clavier entrees bornees");
let focusDirect = 0;
let blurDirect = 0;
let apprisDirect = 0;
const docDirect = fauxDocument();
const barreDirecte = Chat.createBarreChat({
  document: docDirect, placeholder: "Écris",
  clavier: { anticipation: false, hauteurApprise: 328,
    onHauteurApprise: () => { apprisDirect++; },
    onFocus: () => { focusDirect++; },
    onBlur: () => { blurDirect++; } },
  onSend: async () => ({ ok: true }),
});
barreDirecte.champ.fire("focus");
ok(!barreDirecte.style.transform,
  "DOM direct aucun transform au focus");
barreDirecte.surGeometrie({ iframeH: 546, iframeTop: 0,
  basVisible: 546 });
ok(!barreDirecte.style.transform,
  "DOM direct surGeometrie ne deplace pas");
barreDirecte.champ.fire("blur");
ok(!barreDirecte.style.transform,
  "DOM direct aucun transform au blur");
ok(focusDirect === 1 && blurDirect === 1,
  "DOM direct onFocus et onBlur appeles");
ok(apprisDirect === 0, "DOM direct aucun apprentissage");

const docChat = fauxDocument();
const envois = [];
const barreChat = Chat.createBarreChat({
  document: docChat,
  destinations: [
    { key: "notes", label: "Notes", placeholder: "Écris ta note" },
    { key: "citations", label: "Citations", mode: "citation",
      placeholder: "Écris ta citation" },
  ],
  onSend: async (texte, destination) => {
    envois.push(destination + ":" + texte);
    return { ok: true, message: "Ajouté.", annulable: true };
  },
  onAnnuler: () => {},
});
ok(barreChat.champ.placeholder === "Écris ta note", "chat placeholder");
ok(barreChat.envoyer.disabled === true, "chat envoi desactive vide");
ok(barreChat.envoyer.fire("pointerdown").defaultPrevented === true,
  "fleche garde focus pointerdown");
ok(barreChat.envoyer.fire("mousedown").defaultPrevented === true,
  "fleche garde focus mousedown");
barreChat.champ.value = "Bonjour le monde";
barreChat.champ.fire("input");
ok(barreChat.envoyer.disabled === false, "chat envoi actif avec texte");
barreChat.majDestination("citations");
ok(barreChat.champ.placeholder === "Écris ta citation",
  "placeholder suit destination");
ok(barreChat.champ.getAttribute("enterkeyhint") === "enter",
  "enterkeyhint citation");
barreChat.champ.selectionStart = barreChat.champ.value.length;
barreChat.champ.selectionEnd = barreChat.champ.value.length;
barreChat.champ.fire("keydown", { key: "Enter" });
ok(envois.length === 0, "citation Entree simple n'envoie pas");

async function testsChatAsync() {
  barreChat.champ.value = "commentaire\ntexte cite\n";
  barreChat.champ.fire("input");
  barreChat.champ.selectionStart = barreChat.champ.value.length;
  barreChat.champ.selectionEnd = barreChat.champ.value.length;
  barreChat.champ.fire("keydown", { key: "Enter" });
  await new Promise((r) => setImmediate(r));
  ok(envois.length === 1 && envois[0].startsWith("citations:"),
    "double Entree envoie en citation");
  ok(barreChat.champ.value === "", "champ vide apres envoi reussi");

  const docEchec = fauxDocument();
  const barreEchec = Chat.createBarreChat({
    document: docEchec, placeholder: "Écris",
    onSend: async () => ({ ok: false, message: "Conflit, brouillon gardé." }),
  });
  barreEchec.champ.value = "brouillon precieux";
  barreEchec.champ.fire("input");
  barreEchec.envoyer.click();
  await new Promise((r) => setImmediate(r));
  ok(barreEchec.champ.value === "brouillon precieux",
    "brouillon conserve si envoi echoue");
  ok(texteDe(barreEchec).includes("brouillon gardé"),
    "statut erreur affiche");
}

// Autocomplete : declencheurs, classement, insertion, focus.
ok(Autocomplete.declencheurLien("voir [[réu", 10).requete === "réu",
  "declencheur crochets");
ok(Autocomplete.declencheurLien("voir @réu", 9).type === "@",
  "declencheur arobase");
ok(Autocomplete.declencheurLien("courriel@exemple", 16) === null,
  "arobase courriel ne declenche pas");
ok(Autocomplete.normaliserRecherche("Réunion Œuvre") === "reunion oeuvre",
  "normalisation accents");
const classees = Autocomplete.classerSuggestions([
  { type: "Livre", cible: "Budget", titre: "Budget", bonus: 0 },
  { type: "Thème", cible: "Réunion", titre: "Réunion", bonus: 3 },
], "reunion");
ok(classees[0].cible === "Réunion", "classement exact sans accents");

const docAuto = fauxDocument();
const conteneur = docAuto.createElement("div");
const champAuto = docAuto.createElement("textarea");
conteneur.appendChild(champAuto);
const auto = Autocomplete.installerAutocomplete({
  champ: champAuto, conteneur,
  suggestions: () => [
    { type: "Thème", cible: "Réunion", titre: "Réunion", bonus: 3 },
    { type: "Livre", cible: "Budget biscuits", titre: "Budget biscuits" },
  ],
  onCreer: async (nom) => nom,
});
champAuto.value = "voir [[réu";
champAuto.selectionStart = champAuto.value.length;
champAuto.fire("input");
ok(auto.panneau.hidden === false, "autocomplete panneau ouvert");
ok(auto.panneau.innerHTML.includes("Réunion"),
  "autocomplete choix rendus");
ok(auto.panneau.innerHTML.includes("omc-autocomplete-choix"),
  "autocomplete classe choix");
champAuto.fire("keydown", { key: "Enter" });
ok(champAuto.value === "voir [[Réunion]] ",
  "autocomplete insertion wikilien exact");

// Sources par declencheur : [[ cartes, @ icones en jeton.
const docAuto2 = fauxDocument();
const conteneur2 = docAuto2.createElement("div");
const champAuto2 = docAuto2.createElement("textarea");
conteneur2.appendChild(champAuto2);
const auto2 = Autocomplete.installerAutocomplete({
  champ: champAuto2, conteneur: conteneur2,
  suggestionsPour: (type) => type === "@"
    ? [{ type: "Icône", cible: "[icône éclair]", titre: "Éclair",
        apercuHtml: "<svg></svg>" }]
    : [{ type: "Carte", cible: "Cartes/A-01", titre: "Carte test" }],
  insertionPour: (suggestion, declencheur) =>
    declencheur.type === "@" ? suggestion.cible
      : "[[" + suggestion.cible + "]]",
  onCreerPour: (type, nom) => type === "@"
    ? Promise.resolve({ cible: "[icône " + nom + "]", titre: nom })
    : null,
  labelsPour: (type) => type === "@"
    ? { creerAvecTexte: (t) => "Créer l'icône « " + t + " »" } : null,
});
champAuto2.value = "gain @ecl";
champAuto2.selectionStart = champAuto2.value.length;
champAuto2.fire("input");
ok(auto2.panneau.innerHTML.includes("omc-autocomplete-apercu"),
  "autocomplete apercu icone rendu");
champAuto2.fire("keydown", { key: "Enter" });
ok(champAuto2.value === "gain [icône éclair] ",
  "autocomplete @ insere le jeton, pas un wikilien");
champAuto2.value = "voir [[car";
champAuto2.selectionStart = champAuto2.value.length;
champAuto2.fire("input");
champAuto2.fire("keydown", { key: "Enter" });
ok(champAuto2.value === "voir [[Cartes/A-01]] ",
  "autocomplete [[ reste wikilien carte");

// Ecriture : frontmatter chirurgical, sections, gardes.
const note = "---\ntitre: Exemple\nstatut: a_reviser\ntags:\n  - un\n" +
  "  - deux\nnote_libre: \"valeur: avec deux-points\"\n---\n\n" +
  "## Impressions\n\nPremier paragraphe.\n\n## Citations\n\n> Texte.\n";
ok(Ecriture.appliquerEditionFrontmatter(note, { statut: "a_reviser" }) === note,
  "frontmatter sans changement identique");
const noteEditee = Ecriture.appliquerEditionFrontmatter(note,
  { statut: "approuvee", tags: ["un", "trois"], nouveau: 4 });
ok(noteEditee.includes("statut: approuvee"), "champ modifie");
ok(noteEditee.includes("  - trois"), "liste reecrite en bloc");
ok(noteEditee.includes("nouveau: 4"), "champ ajoute avant fermeture");
ok(noteEditee.includes('note_libre: "valeur: avec deux-points"'),
  "ligne voisine intacte octet pour octet");
ok(noteEditee.endsWith("## Citations\n\n> Texte.\n"), "corps intact");
let ambigu = false;
try {
  Ecriture.appliquerEditionFrontmatter(
    "---\na: 1\na: 2\n---\ncorps\n", { a: 3 });
} catch (e) { ambigu = true; }
ok(ambigu, "cle en double refusee");
ok(Ecriture.valeurChamp(note, "tags").join() === "un,deux",
  "valeur liste lue");
let conflitChamp = false;
try {
  Ecriture.editerChampGarde(note, "statut", "approuvee", "autre");
} catch (e) { conflitChamp = e.code === "conflit"; }
ok(conflitChamp, "garde instantane champ");

ok(Ecriture.blocAjout("texte exact", true) === "> texte exact",
  "citation une ligne bloc direct");
ok(Ecriture.blocAjout("mon commentaire\ntexte exact", true) ===
  "mon commentaire\n> texte exact", "citation commentaire plain puis bloc");
const ajout = Ecriture.ajouterASection(note, "Impressions",
  "Deuxieme paragraphe.", { instantane: "Premier paragraphe." });
ok(ajout.contenu.includes("Premier paragraphe.\n\nDeuxieme paragraphe."),
  "ajout fin de section");
ok(ajout.contenu.includes("## Citations"), "section suivante intacte");
const annule = Ecriture.retirerBlocExact(ajout.contenu,
  "Impressions", ajout.bloc);
ok(!annule.includes("Deuxieme"), "annulation bloc exact");
let conflitSection = false;
try {
  Ecriture.ajouterASection(note, "Impressions", "x",
    { instantane: "pas le bon instantane" });
} catch (e) { conflitSection = e.code === "conflit"; }
ok(conflitSection, "garde instantane section");
const creee = Ecriture.ajouterASection(note, "Nouvelle", "Contenu.", {});
ok(creee.creee && creee.contenu.includes("## Nouvelle"),
  "section absente creee");

async function testsEcritureAsync() {
  const empreinte = await Ecriture.sha256Hex("abc");
  ok(empreinte ===
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    "sha256 connu");
  let ecrit = null;
  const okEcriture = await Ecriture.ecrireSiInchange({
    lire: async () => "base", baseContent: "base",
    newContent: "nouveau", ecrire: async (c) => { ecrit = c; },
  });
  ok(okEcriture.ok && ecrit === "nouveau", "ecriture gardee empreinte ok");
  ecrit = null;
  const conflit = await Ecriture.ecrireSiInchange({
    lire: async () => "change entre temps", baseContent: "base",
    newContent: "nouveau", ecrire: async (c) => { ecrit = c; },
  });
  ok(!conflit.ok && conflit.raison === "conflit" && ecrit === null &&
    conflit.brouillon === "nouveau", "conflit empreinte, rien ecrit");
  const absent = await Ecriture.ecrireSiInchange({
    lire: async () => null, baseContent: "base",
    newContent: "nouveau", ecrire: async () => {},
  });
  ok(!absent.ok && absent.raison === "absent", "fichier absent refuse");
}

// Chrome d'interface, geste complet : tap vide, scroll, panneau.
function fauxRootGeste() {
  const listeners = {};
  return {
    scrollTop: 0, ownerDocument: { defaultView: { getSelection: () => "" } },
    addEventListener: (type, fn) => {
      (listeners[type] = listeners[type] || []).push(fn);
    },
    removeEventListener: () => {},
    fire: (type, event) => {
      for (const fn of (listeners[type] || []).slice()) fn(event || {});
    },
  };
}
const rootGeste = fauxRootGeste();
const shellGeste = { classes: new Set(),
  classList: { toggle: (nom, force) =>
    force ? shellGeste.classes.add(nom) : shellGeste.classes.delete(nom) } };
let panneauOuvert = false;
let panneauFermeParTap = 0;
const chromeGeste = Chrome.createInterfaceChrome({
  root: rootGeste, shell: () => shellGeste, hiddenClass: "masque",
  isPanelOpen: () => panneauOuvert,
  onTapOutsidePanel: () => { panneauOuvert = false; panneauFermeParTap++; },
});
const vide = { closest: () => null };
rootGeste.fire("pointerdown",
  { pointerId: 1, clientX: 100, clientY: 100, target: vide });
rootGeste.fire("pointerup",
  { pointerId: 1, clientX: 100, clientY: 100, target: vide });
ok(!chromeGeste.isVisible(), "tap vide pointer bascule");
rootGeste.fire("click", { target: vide });
ok(!chromeGeste.isVisible(), "click apres geste pas en double");
rootGeste.fire("pointerdown",
  { pointerId: 2, clientX: 100, clientY: 300, target: vide });
rootGeste.fire("pointermove",
  { pointerId: 2, clientX: 100, clientY: 260, target: vide });
rootGeste.fire("pointerup",
  { pointerId: 2, clientX: 100, clientY: 260, target: vide });
ok(!chromeGeste.isVisible(), "defilement au doigt masque, pas de bascule");
chromeGeste.show();
panneauOuvert = true;
rootGeste.fire("pointerdown",
  { pointerId: 3, clientX: 50, clientY: 50, target: vide });
rootGeste.fire("pointerup",
  { pointerId: 3, clientX: 50, clientY: 50, target: vide });
ok(panneauFermeParTap === 1 && chromeGeste.isVisible(),
  "tap dehors ferme panneau sans basculer");
chromeGeste.destroy();

// Geometrie : planchers Dynamic Island, mesures bornees.
const geo = Chrome.geometrieHaut({ zoneSure: 0, basEntete: 0 });
ok(geo.zoneSure === 59 && geo.basEntete === 112 && geo.hautEntete === 62,
  "planchers zone sure et entete");
ok(geo.reserveContenu === 68 && geo.slidersHaut === 120,
  "contenu y68 sliders y120");
ok(geo.margeCoin === 18 && geo.utilitaireBas === 92, "dock 18 utilitaire 92");
ok(Chrome.geometrieHaut({ zoneSure: 500 }).zoneSure === 90,
  "mesure aberrante bornee");

// CSS commun : palettes, geometrie, zero degrade, aucun
// points de suspension, titres jamais tronques.
const fs = require("fs");
const path = require("path");
const css = fs.readFileSync(path.join(__dirname, "..", "commun.css"), "utf8");
ok(!css.toLowerCase().includes("gradient"), "css zero degrade");
ok(!css.includes("text-overflow"), "css aucune troncature");
ok(!css.includes("…"), "css aucun points de suspension");
ok(css.includes('data-omc-palette="lectures"') &&
  css.includes("#45d6d0") && css.includes("#e58aa8"),
  "palette lectures bordeaux turquoise");
ok(css.includes('data-omc-palette="cartes"') &&
  css.includes("#f07d1a") && css.includes("#2e7d4f"),
  "palette cartes orange vert foret");
ok(css.includes("--omc-marge-coin: 18px"), "marge de coin 18");
ok(css.includes("bottom: 92px"), "rangee utilitaire bottom 92");
ok(css.includes("prefers-reduced-motion") &&
  css.includes("prefers-reduced-transparency"), "reductions respectees");
// Centrage boutons, 31 dec. 2026 : le reset hote ne pose plus
// d'alignement en inherit, sa specificite (0,1,1) battait les
// classes composants (0,1,0) et decentrait les labels.
ok(!css.includes("text-align: inherit") &&
  !css.includes("justify-content: inherit"),
  "reset hote sans alignement inherit");
ok(css.includes("height: auto;") && css.includes("white-space: normal;"),
  "reset hote hauteur et nowrap conserves");
for (const selecteur of [".omc-btn {", ".omc-onglet {", ".omc-segment {",
    ".omc-chip {", ".omc-pilule-btn {"]) {
  const bloc = css.slice(css.indexOf(selecteur),
    css.indexOf("}", css.indexOf(selecteur)));
  ok(bloc.includes("justify-content: center") &&
    bloc.includes("text-align: center"),
    "bouton centre " + selecteur);
}
const blocRangee = css.slice(css.indexOf("\n.omc-rangee {"),
  css.indexOf("}", css.indexOf("\n.omc-rangee {")));
ok(blocRangee.includes("text-align: left"), "rangee a gauche");
const blocPastille = css.slice(css.indexOf(".omc-pastille {"),
  css.indexOf("}", css.indexOf(".omc-pastille {")));
ok(blocPastille.includes("flex: 0 0 auto") &&
  blocPastille.includes("overflow-wrap: break-word") &&
  !blocPastille.includes("overflow-wrap: anywhere"),
  "pastille jamais ecrasee lettre par lettre");
// Rognage haut iframe, 31 dec. 2026 : overflow visible sur
// toute la chaine feuille, contenu et vue, comme l'explorateur,
// sinon Obsidian rogne la tete de fiche et le X.
for (const selecteur of [".workspace-leaf.omc-feuille,",
    ".workspace-leaf.omc-feuille .workspace-leaf-content,",
    ".workspace-leaf.omc-feuille .view-content {"]) {
  ok(css.includes(selecteur), "chaine hote " + selecteur);
}
const blocChaine = css.slice(css.indexOf(
  ".workspace-leaf.omc-feuille,\n.workspace-leaf.omc-feuille " +
  ".workspace-leaf-content,\n.workspace-leaf.omc-feuille " +
  ".view-content {\n  overflow: visible;"));
ok(blocChaine.startsWith(".workspace-leaf.omc-feuille,"),
  "overflow visible chaine feuille contenu vue");
ok(css.includes(".omc-vue-hote {") &&
  css.slice(css.indexOf(".omc-vue-hote {"),
    css.indexOf("}", css.indexOf(".omc-vue-hote {")))
    .includes("overflow: visible"),
  "overflow visible vue hote");
ok(css.includes(".omc-fiche-tete .omc-pastille") &&
  css.includes("white-space: nowrap"),
  "pastille fiche sur une ligne");
for (const fichier of ["composants.js", "chat.js", "autocomplete.js",
    "ecriture.js", "chrome-natif.js", "icones.js", "filtres.js",
    "hote-iframe.js"]) {
  const source = fs.readFileSync(path.join(__dirname, "..", fichier), "utf8");
  ok(source.includes("/* __EXPORTS_PARTAGES__ */"),
    "marqueur export unique " + fichier);
  ok(!source.includes("—"), "aucun tiret cadratin " + fichier);
}

// Hote iframe et pont partages, extraits le 31 dec. 2026 :
// geometrie pure, requetes et reponses typees des deux cotes,
// repli borne, nettoyage complet.
const geoHaut = Hote.calculerGeometrieHaut(
  { hautVue: 106, zoneSure: 59, insetHautNatif: 130,
    chromeNative: true, navNativeMasquee: true },
  Chrome.geometrieHaut);
ok(geoHaut.decalage === 106 && geoHaut.basEntete === 130 &&
  geoHaut.reserveContenu === 68 && geoHaut.chromeNative &&
  geoHaut.navNativeMasquee, "geometrie haut hote bornee");
ok(Hote.calculerGeometrieHaut({ hautVue: 9999 },
  Chrome.geometrieHaut).decalage === 320, "decalage borne a 320");
const geoClavier = Hote.calculerGeometrieClavier(
  { innerHeight: 874, innerWidth: 402, vvHeight: 546,
    vvOffsetTop: 0, vvScale: 1, iframeTop: 0, iframeBottom: 874 });
ok(geoClavier.iframeH === 874 && geoClavier.leveeIframe === 328 &&
  geoClavier.basVisible === 546, "geometrie clavier levee exacte");
ok(Hote.signatureGeometrieClavier(geoClavier) ===
  Hote.signatureGeometrieClavier(Object.assign({}, geoClavier)),
  "signature clavier stable");
const geoComplete = Hote.calculerGeometrieHaut(
  { hautVue: 106, navNativeBloquante: true,
    hauteurBarreNative: 999, variablesTheme: { "text-normal": "#fff" } },
  Chrome.geometrieHaut);
ok(geoComplete.zoneSureHaut === 59 &&
  geoComplete.insetBasNatif === 0 &&
  geoComplete.hauteurBarreNative === 180 &&
  geoComplete.navNativeBloquante &&
  geoComplete.variablesTheme["text-normal"] === "#fff",
  "geometrie forme prouvee, inset bas zero, barre bornee");
ok(Hote.jsonPourScript({ a: "</" + "script>&" }) ===
  '{"a":"\\u003c/script\\u003e\\u0026"}',
  "jsonPourScript chevrons esperluette");
ok(Hote.remplacerMarqueurs("x __A__ y __B__",
  { __A__: "1", __B__: "__A__" }) === "x 1 y __A__",
  "marqueurs un seul passage, donnees non reinterpretees");
let marqueurRefuse = false;
try { Hote.remplacerMarqueurs("__A__ __A__", { __A__: "1" }); }
catch (e) { marqueurRefuse = true; }
ok(marqueurRefuse, "marqueur double refuse");
const varsPosees = {};
const classesBody = new Set();
const docGeo = {
  documentElement: { style: {
    setProperty: (n, v) => { varsPosees[n] = v; } } },
  body: { classList: { toggle: (n, f) =>
    f ? classesBody.add(n) : classesBody.delete(n) } },
};
const appliquee = Hote.appliquerGeometrieIframe(
  { hautEntete: 0, basEntete: 999, gaucheEntete: 64,
    droiteEntete: 286, zoneSureHaut: 0, zoneSureBas: 34,
    insetBasNatif: 0, chromeNative: true,
    navNativeMasquee: false, navNativeBloquante: true,
    variablesTheme: { "text-normal": "#ffffff",
      "mauvais": "url(x);}", "long": "x".repeat(81) } },
  { document: docGeo, telephone: true });
ok(varsPosees["--haut-entete"] === "62px" &&
  varsPosees["--bas-entete"] === "240px" &&
  varsPosees["--zone-sure"] === "59px" &&
  varsPosees["--obsidian-text-normal"] === "#ffffff" &&
  !("--obsidian-mauvais" in varsPosees) &&
  !("--obsidian-long" in varsPosees) &&
  classesBody.has("nav-native-bloquante") &&
  appliquee.classes["chrome-native"] === true,
  "geometrie pont bornee, planchers, theme valide, classes");

function fausseClassList() {
  const classes = new Set();
  return { classes,
    add: (...noms) => noms.forEach((n) => classes.add(n)),
    remove: (...noms) => noms.forEach((n) => classes.delete(n)),
    toggle: (nom, force) => force ? classes.add(nom)
      : classes.delete(nom),
    contains: (nom) => classes.has(nom) };
}
function fauxElement(doc) {
  const el = { ownerDocument: doc, children: [],
    classList: fausseClassList(), attrs: {}, vars: {},
    style: { setProperty: (nom, valeur) => { el.vars[nom] = valeur; } },
    setAttribute: (nom, valeur) => { el.attrs[nom] = valeur; },
    appendChild: (enfant) => { el.children.push(enfant); return enfant; },
    remove: () => {},
    empty: () => { el.children = []; },
    addClass: (nom) => el.classList.add(nom),
    closest: () => null, querySelector: () => null,
    getBoundingClientRect: () => ({ top: 106, bottom: 874,
      left: 0, right: 402 }) };
  return el;
}

async function testsHoteIframe() {
  // Pont cote iframe, fausse fenetre.
  const postes = [];
  let ecouteurPont = null;
  const fenetrePont = {
    parent: { postMessage: (m) => postes.push(m) },
    addEventListener: (type, fn) => { ecouteurPont = fn; },
    removeEventListener: () => { ecouteurPont = null; },
  };
  let etatRecu = null;
  let geoRecue = null;
  let geoClavierRecue = null;
  const pont = Hote.creerPontIframe({ prefixe: "test",
    fenetre: fenetrePont, delaiReponse: 20,
    appliquerGeometrie: { document: docGeo, telephone: true },
    surEtat: (etat) => { etatRecu = etat; },
    surGeometrie: (g) => { geoRecue = g; },
    surGeometrieClavier: (g) => { geoClavierRecue = g; } });
  pont.pret();
  ok(postes[0].type === "test:pret", "pont pret type");
  const promesse = pont.intention("ecrire", { chemin: "a.md" });
  ok(postes[1].type === "test:intention" && postes[1].id === 1 &&
    postes[1].intention === "ecrire", "pont intention identifiant");
  ecouteurPont({ source: fenetrePont.parent, data: { type: "test:resultat", id: 1,
    resultat: { ok: true } } });
  ok((await promesse).ok === true && pont.enAttente() === 0,
    "pont reponse resolue par identifiant");
  pont.notifier("notice", { message: "bonjour" });
  ok(postes[postes.length - 1].id === 0, "pont notification id zero");
  pont.signalerEtat({ editing: true });
  ok(postes[postes.length - 1].type === "test:etat-interface",
    "pont etat interface signale");
  ecouteurPont({ source: fenetrePont.parent, data: { type: "test:etat", etat: { valeur: 3 } } });
  ecouteurPont({ source: fenetrePont.parent, data: { type: "test:geometrie",
    geometrie: { decalage: 106 } } });
  ecouteurPont({ source: fenetrePont.parent, data: { type: "test:geometrie-clavier",
    geometrie: { leveeIframe: 328 } } });
  ok(etatRecu.valeur === 3 && geoRecue.decalage === 106 &&
    geoClavierRecue.leveeIframe === 328, "pont etat et geometries recus");
  ecouteurPont({ source: {}, data: { type: "test:etat",
    etat: { valeur: 99 } } });
  ok(etatRecu.valeur === 3, "pont garde source parent");
  pont.signalerClavier("focus");
  pont.signalerClavier("blur");
  ok(postes[postes.length - 2].type === "test:clavier-focus" &&
    postes[postes.length - 1].type === "test:clavier-blur",
    "pont signaux clavier focus blur");
  const progresRecus = [];
  const promesseProgres = pont.intention("long", {},
    { surProgres: (pr) => progresRecus.push(pr) });
  ecouteurPont({ source: fenetrePont.parent,
    data: { type: "test:progres", id: promesseProgres.id,
      progres: { octets: 10 } } });
  promesseProgres.annuler();
  ok(progresRecus.length === 1 && progresRecus[0].octets === 10 &&
    postes[postes.length - 1].type === "test:annulation" &&
    postes[postes.length - 1].id === promesseProgres.id,
    "pont progression et annulation par identifiant");
  ecouteurPont({ source: fenetrePont.parent,
    data: { type: "test:resultat", id: promesseProgres.id,
      resultat: { ok: false, code: "annule" } } });
  ok((await promesseProgres).code === "annule",
    "pont resultat annulation resolu");
  const sansReponse = await pont.intention("muet", {});
  ok(sansReponse.ok === false && pont.enAttente() === 0,
    "pont repli borne parent muet");
  const enCours = pont.intention("lent", {});
  pont.detruire();
  ok((await enCours).ok === false && ecouteurPont === null,
    "pont detruit resout et retire l'ecouteur");

  // Hote cote parent, faux DOM.
  const ecouteursWin = {};
  const rafEnAttente = new Map();
  let prochainRaf = 1;
  const win = { innerHeight: 874, innerWidth: 402,
    visualViewport: { height: 874, offsetTop: 0, scale: 1,
      addEventListener: () => {}, removeEventListener: () => {} },
    getComputedStyle: () => ({ paddingTop: "59px",
      paddingBottom: "34px", marginTop: "0px",
      marginBottom: "50px", height: "0px",
      getPropertyValue: (nom) =>
        nom === "--text-normal" ? "#ffffff" : "" }),
    requestAnimationFrame: (fn) => {
      const id = prochainRaf++; rafEnAttente.set(id, fn); return id; },
    cancelAnimationFrame: (id) => rafEnAttente.delete(id),
    addEventListener: (type, fn) => { ecouteursWin[type] = fn; },
    removeEventListener: (type) => { delete ecouteursWin[type]; } };
  const doc = { defaultView: win };
  doc.body = fauxElement(doc);
  doc.createElement = () => fauxElement(doc);
  const feuille = fauxElement(doc);
  feuille.style = { vars: {},
    setProperty: (nom, valeur) => { feuille.style.vars[nom] = valeur; },
    removeProperty: (nom) => { delete feuille.style.vars[nom]; } };
  const conteneur = fauxElement(doc);
  conteneur.closest = () => feuille;
  conteneur.createEl = (tag, opts) => {
    const el = fauxElement(doc);
    el.tag = tag;
    for (const nom of (opts.cls || "").split(" ")) {
      if (nom) el.classList.add(nom);
    }
    Object.assign(el.attrs, opts.attr || {});
    el.messages = [];
    el.contentWindow = { postMessage: (m) => el.messages.push(m) };
    el.getBoundingClientRect = () => ({ top: 0, bottom: 874,
      left: 0, right: 402 });
    conteneur.children.push(el);
    return el;
  };
  const intentions = [];
  const hote = Hote.creerHoteIframe({ conteneur,
    documentIframe: "<html>synthetique</html>", titre: "Test",
    prefixe: "test", palette: "cartes",
    classes: { vue: "vue-test", cadre: "cadre-test",
      feuille: "feuille-test", actif: "actif-test" },
    etatInterfaceInitial: { editing: false },
    etatPourIframe: async () => ({ valeur: 7 }),
    surIntention: async (nom, payload, h, contexte) => {
      intentions.push([nom, payload]);
      if (nom === "long") {
        contexte.progres({ octets: 5 });
        return { ok: true, annule: contexte.annulation.annule };
      }
      return { ok: true, echo: nom };
    },
    surPret: (h) => h.repondre({ type: "test:detail-etat",
      fichier: null }),
    vueActive: () => true,
    navigationNativeMasquee: () => true,
    navigationNativeBloquante: () => true,
    geometrieHautBase: Chrome.geometrieHaut });
  const iframe = hote.ouvrir();
  ok(iframe && iframe.attrs.sandbox === "allow-scripts" &&
    iframe.attrs.title === "Test" &&
    iframe.classList.contains("omc-cadre") &&
    iframe.classList.contains("cadre-test") &&
    conteneur.classList.contains("omc") &&
    conteneur.classList.contains("omc-vue-hote") &&
    conteneur.attrs["data-omc-palette"] === "cartes" &&
    feuille.classList.contains("omc-feuille") &&
    iframe.srcdoc.includes("synthetique"),
    "hote iframe srcdoc sandbox et classes");
  ok(feuille.style.vars["--omc-decalage-haut"] === "106px" &&
    hote.geometrieHaut.decalage === 106,
    "hote decalage haut mesure pose");
  await ecouteursWin.message({ source: iframe.contentWindow,
    data: { type: "test:pret" } });
  ok(iframe.messages.some((m) => m.type === "test:etat" &&
      m.etat.valeur === 7) &&
    iframe.messages.some((m) => m.type === "test:geometrie" &&
      m.navNativeBloquante === true &&
      m.insetBasNatif === 0 && m.hauteurBarreNative === 50 &&
      m.variablesTheme["text-normal"] === "#ffffff" &&
      m.geometrie.decalage === 106) &&
    iframe.messages.some((m) => m.type === "test:detail-etat") &&
    iframe.messages.some((m) =>
      m.type === "test:geometrie-clavier" && m.raison === "pret"),
    "hote pret complet, geometrie plate, clavier pret");
  await ecouteursWin.message({ source: iframe.contentWindow,
    data: { type: "test:etat-interface",
      etat: { editing: true } } });
  ok(hote.etatInterface.editing === true, "hote etat interface suivi");
  await ecouteursWin.message({ source: iframe.contentWindow,
    data: { type: "test:intention", id: 7, intention: "ecrire",
      payload: { chemin: "a.md" } } });
  ok(intentions.length === 1 &&
    iframe.messages.some((m) => m.type === "test:resultat" &&
      m.id === 7 && m.resultat.echo === "ecrire"),
    "hote intention repondue par identifiant");
  await ecouteursWin.message({ source: {},
    data: { type: "test:intention", id: 8, intention: "ecrire",
      payload: {} } });
  ok(intentions.length === 1, "hote source etrangere ignoree");
  const avantResize = iframe.messages.length;
  ecouteursWin.resize();
  ok(iframe.messages.length > avantResize, "hote resize geometries");
  hote.sonderGeometrieClavier();
  ok(rafEnAttente.size === 1, "hote sondage clavier borne arme");
  await ecouteursWin.message({ source: iframe.contentWindow,
    data: { type: "test:clavier-blur" } });
  ok(rafEnAttente.size === 1, "hote sondage au blur aussi");
  ok(hote.setPanneauOuvert(true) === true &&
    doc.body.classList.contains("omc-panneau-ouvert"),
    "hote panneau ouvert classe body");
  ok(hote.setPanneauOuvert(false) === false &&
    !doc.body.classList.contains("omc-panneau-ouvert"),
    "hote panneau ferme classe retiree");
  ok(hote.setPleinEcran(true) === true &&
    iframe.classList.contains("omc-cadre-plein"),
    "hote plein ecran classe cadre");
  hote.setPleinEcran(false);
  ok(!iframe.classList.contains("omc-cadre-plein"),
    "hote plein ecran retire");
  ok(hote.majDocument("<html>synthetique</html>") === false,
    "hote document identique non recharge");
  hote.setSuspension(true);
  ok(hote.majDocument("<html>autre</html>") === false &&
    iframe.srcdoc.includes("synthetique"),
    "hote suspension bloque le rechargement");
  hote.resynchroniserDocument("<html>autre</html>");
  ok(hote.suspendu === false &&
    hote.majDocument("<html>autre</html>") === false &&
    hote.majDocument("<html>trois</html>") === true &&
    iframe.srcdoc.includes("trois"),
    "hote resynchronisation silencieuse puis maj");
  await ecouteursWin.message({ source: iframe.contentWindow,
    data: { type: "test:annulation", id: 9 } });
  await ecouteursWin.message({ source: iframe.contentWindow,
    data: { type: "test:intention", id: 9, intention: "long",
      payload: {} } });
  ok(iframe.messages.some((m) => m.type === "test:progres" &&
      m.id === 9 && m.progres.octets === 5) &&
    iframe.messages.some((m) => m.type === "test:resultat" &&
      m.id === 9 && m.resultat.annule === true),
    "hote progression et annulation contexte intention");
  const evenementsWs = {};
  let chromeWs = 0;
  let geoWs = 0;
  let restaureWs = 0;
  const branche = Hote.brancherWorkspace({
    app: { workspace: {
      on: (nom, fn) => { evenementsWs[nom] = fn; return {}; },
      onLayoutReady: (fn) => fn(),
    } },
    registerEvent: () => {},
    surChrome: () => { chromeWs++; },
    surGeometrieToutesVues: () => { geoWs++; },
    surRestaurationInitiale: () => { restaureWs++; },
  });
  evenementsWs["active-leaf-change"]();
  evenementsWs["layout-change"]();
  ok(branche && chromeWs === 3 && geoWs === 1 && restaureWs === 1,
    "branchement workspace feuille layout pret restauration");
  hote.detruire();
  ok(!("--omc-decalage-haut" in feuille.style.vars),
    "hote destruction variables decalage retirees");
  ok(hote.iframe === null && rafEnAttente.size === 0 &&
    !ecouteursWin.message && !ecouteursWin.resize &&
    !feuille.classList.contains("omc-feuille") &&
    !conteneur.classList.contains("omc") &&
    conteneur.children.length === 0,
    "hote detruit nettoie ecouteurs sondage et cadre");
}


// Convergence explorateur 1er janv. 2027 : icones exactes,
// tri pur combinable, combo 3 cellules, carte statistiques,
// meta segmentees. Chemins exacts du gabarit decode.
ok(Icones.PATHS.curseurs.includes("M4 7h9M17 7h3M4 17h3M11 17h9") &&
  Icones.PATHS.curseurs.includes('cx="15" cy="7" r="2"') &&
  Icones.PATHS.curseurs.includes('cx="9" cy="17" r="2"'),
  "icone curseurs explorateur exacte");
ok(Icones.PATHS["tri-alpha"].includes(
  "M5 19V6l4 13M6.2 14h2.6M14 6h6l-6 7h6M14 18h6"),
  "icone tri alpha explorateur exacte");
ok(Icones.PATHS["tri-moyenne"].includes(
  "m12 3 2.7 5.6 6.1.8-4.4 4.2 1.1 6-5.5-2.9-5.5 2.9"),
  "icone tri moyenne etoile exacte");
ok(Icones.PATHS.reinitialiser.includes(
  "M4.5 12a7.5 7.5 0 1 0 2.2-5.3") &&
  Icones.PATHS.reinitialiser.includes("M4 4.2v4.4h4.4") &&
  !Icones.PATHS.reinitialiser.includes("M19.5"),
  "fleche reinitialisation arc explorateur, miroir corrige");
ok(Boolean(Icones.PATHS["livre-ferme"] && Icones.PATHS.grille &&
  Icones.PATHS.liste && Icones.PATHS.cartes),
  "icones domaine compte et bascule grille liste");

// Tri pur : ordre touche egale priorite, alpha fr numerique
// croissant, compte et moyenne decroissants, absente derniere.
const agregatsTest = [
  { label: "Âge 10", compte: 2, moyenne: 3 },
  { label: "Âge 2", compte: 5, moyenne: null },
  { label: "beta", compte: 5, moyenne: 1.5 },
  { label: "Alpha", compte: 1, moyenne: 3 },
];
ok(Filtres.trierAgregats(agregatsTest, [])
  .map((l) => l.label).join() === "Âge 10,Âge 2,beta,Alpha",
  "tri aucun critere, ordre origine");
ok(Filtres.trierAgregats(agregatsTest, ["alpha"])
  .map((l) => l.label).join() === "Âge 2,Âge 10,Alpha,beta",
  "tri alpha fr numerique croissant");
ok(Filtres.trierAgregats(agregatsTest, ["compte"])
  .map((l) => l.label).join() === "Âge 2,beta,Âge 10,Alpha",
  "tri compte decroissant, egalite ordre origine");
ok(Filtres.trierAgregats(agregatsTest, ["moyenne"])
  .map((l) => l.label).join() === "Âge 10,Alpha,beta,Âge 2",
  "tri moyenne decroissante, absente derniere");
ok(Filtres.trierAgregats(agregatsTest, ["compte", "moyenne"])
  .map((l) => l.label).join() === "beta,Âge 2,Âge 10,Alpha",
  "tri combinable, premier touche priorite 1");
ok(Filtres.trierAgregats(agregatsTest, ["moyenne", "alpha"])
  .map((l) => l.label).join() === "Âge 10,Alpha,beta,Âge 2" &&
  Filtres.trierAgregats([
    { label: "b", compte: 1, moyenne: 2 },
    { label: "a", compte: 9, moyenne: 2 },
  ], ["moyenne", "alpha"]).map((l) => l.label).join() === "a,b",
  "tri combinable, second critere departage");
let criteresTest = [];
criteresTest = Filtres.basculerCritere(criteresTest, "compte");
criteresTest = Filtres.basculerCritere(criteresTest, "alpha");
ok(criteresTest.join() === "compte,alpha", "bascule ordre touche");
criteresTest = Filtres.basculerCritere(criteresTest, "compte");
ok(criteresTest.join() === "alpha", "bascule retire sans reordonner");
ok(Filtres.basculerCritere(criteresTest, "inconnu").join() === "alpha",
  "critere inconnu ignore");

// Combo opt-in : 3 cellules, centre non cliquable compte
// resultant, badge familles masque a zero, reset desactive,
// cellule extra, Git et X inchanges, aucun mot visible.
let comboToggles = 0;
let comboResets = 0;
let comboExtras = 0;
const combo = Composants.rangeeUtilitaire({
  document: doc,
  filtres: { combo: true, ouvert: false, badge: 0,
    compteResultant: 132, iconeDomaine: "cartes",
    resetActif: false,
    onToggle: () => { comboToggles++; },
    onReset: () => { comboResets++; },
    extra: { icone: "grille", ariaLabel: "Grille", actif: false,
      onClick: () => { comboExtras++; } } },
  git: { onClick: () => {} }, fermer: { onClick: () => {} },
});
ok(combo.querySelectorAll(".omc-combo-cellule").length === 4,
  "combo 3 cellules plus extra");
ok(combo.querySelector(".omc-combo-compte").textContent === "132",
  "combo compte resultant centre");
ok(combo.querySelector(".omc-combo-centre").tagName !== "BUTTON",
  "combo centre non cliquable");
ok(combo.querySelector(".omc-badge") === null,
  "combo badge familles masque a zero");
ok(combo.querySelector(".omc-btn-reinit").disabled === true,
  "combo reset desactive si rien a reinitialiser");
ok(!combo.textContent.includes("Filtres"),
  "combo aucun mot filtre visible");
ok(combo.querySelectorAll(".omc-pilule-btn").length === 2,
  "combo Git X inchanges");
combo.querySelector(".omc-btn-curseurs").click();
combo.querySelector(".omc-combo-extra").click();
ok(comboToggles === 1 && comboExtras === 1 && comboResets === 0,
  "combo actions curseurs et extra");
const comboActif = Composants.rangeeUtilitaire({
  document: doc,
  filtres: { combo: true, ouvert: true, badge: 2,
    compteResultant: 0, iconeDomaine: "livre-ferme",
    resetActif: true, onToggle: () => {},
    onReset: () => { comboResets++; } },
  git: { onClick: () => {} }, fermer: { onClick: () => {} },
});
ok(comboActif.querySelector(".omc-badge")
  .textContent === "2", "combo badge familles actives");
ok(comboActif.querySelector(".omc-combo-compte").textContent === "0",
  "combo compte resultant zero visible");
ok(comboActif.querySelectorAll(".omc-combo-cellule").length === 3,
  "combo 3 cellules sans extra");
comboActif.querySelector(".omc-btn-reinit").click();
ok(comboResets === 1, "combo reset actif clique");

// Carte statistiques : titre, 3 tris priorite, reinit
// conditionnelle, compte gras, moyenne suffixe denominateur,
// piste proportionnelle au max, ligne active, clic ligne.
let critereTouche = null;
let reinitTri = 0;
let ligneCliquee = null;
const carteStats = Composants.carteStatistiques({
  document: doc, titre: "Statut", iconeCompte: "cartes",
  criteres: ["compte", "alpha"],
  onBasculerCritere: (c) => { critereTouche = c; },
  onReinitialiserTri: () => { reinitTri++; },
  lignes: [
    { valeur: "a", label: "À réviser", compte: 78,
      moyenneTexte: "2,03", suffixe: "(65)", actif: true,
      dataset: { famille: "statut", valeur: "a" },
      onClick: () => { ligneCliquee = "a"; } },
    { valeur: "b", label: "Approuvée", compte: 53,
      moyenneTexte: "2,26", suffixe: "(38)" },
    { valeur: "c", label: "Confirmée", compte: 1,
      moyenneTexte: "2,00" },
  ],
});
ok(carteStats.querySelector(".omc-carte-stats-titre")
  .textContent === "Statut", "carte stats titre");
ok(carteStats.querySelectorAll(".omc-tri-btn").length === 4,
  "carte stats 3 tris plus reinit conditionnelle");
ok(carteStats.querySelectorAll(".omc-tri-priorite")
  .map((e) => e.textContent).join() === "2,1" &&
  carteStats.querySelector('[data-critere="compte"]')
    .querySelector(".omc-tri-priorite").textContent === "1" &&
  carteStats.querySelector('[data-critere="alpha"]')
    .querySelector(".omc-tri-priorite").textContent === "2",
  "carte stats pastilles priorite ordre touche");
ok(carteStats.querySelector('[data-critere="compte"]')
  .getAttribute("aria-pressed") === "true" &&
  carteStats.querySelector('[data-critere="moyenne"]')
  .getAttribute("aria-pressed") === "false",
  "carte stats tri aria-pressed");
carteStats.querySelector('[data-critere="moyenne"]').click();
ok(critereTouche === "moyenne", "carte stats bascule critere");
carteStats.querySelector(".omc-tri-reinit").click();
ok(reinitTri === 1, "carte stats reinit tri");
const statRangees = carteStats.querySelectorAll(".omc-stat-rangee");
ok(statRangees.length === 3 &&
  statRangees[0].classList.contains("omc-stat-rangee-active"),
  "carte stats rangees et active");
ok(statRangees[0].querySelector(".omc-stat-compte")
  .textContent === "78" &&
  statRangees[0].querySelector(".omc-stat-moyenne-valeur")
  .textContent === "2,03" &&
  statRangees[0].querySelector(".omc-stat-suffixe")
  .textContent === "(65)",
  "carte stats format nombre moyenne denominateur");
ok(statRangees[0].querySelector(".omc-stat-piste")
  .style["--omc-stat-largeur"] === "100%" &&
  statRangees[2].querySelector(".omc-stat-piste")
  .style["--omc-stat-largeur"] === "2%",
  "carte stats barre max section, plancher 2");
ok(statRangees[0].dataset.famille === "statut",
  "carte stats dataset ligne");
statRangees[0].click();
ok(ligneCliquee === "a", "carte stats clic ligne");
const carteStatsSansTri = Composants.carteStatistiques({
  document: doc, titre: "Set", criteres: [],
  onBasculerCritere: () => {}, onReinitialiserTri: () => {},
  lignes: [{ valeur: "x", label: "x", compte: 1,
    moyenneTexte: "aucun" }],
});
ok(carteStatsSansTri.querySelector(".omc-tri-reinit") === null &&
  carteStatsSansTri.querySelectorAll(".omc-tri-btn").length === 3,
  "carte stats reinit masquee sans critere");

// Meta segmentees : lignes fixes, separateur colle au segment
// precedent, jamais en tete de ligne, variante accent.
const rangeeMeta = Composants.rangeeListe({
  document: doc, sur: "SYN-01", titre: "Titre complet",
  metaLignes: [
    ["groupe-synthetique", "Forme", "âge 2"],
    ["Chantier", "3 $", { texte: "3 PA", variante: "accent" },
      "Caracteristique"],
  ],
  pastilles: [{ label: "À réviser", variante: "accent" }],
  position: "1/6", onClick: () => {},
});
const metaLignes = rangeeMeta.querySelectorAll(".omc-rangee-meta-ligne");
ok(metaLignes.length === 2, "meta deux lignes fixes");
ok(metaLignes[0].querySelectorAll(".omc-rangee-segment").length === 3 &&
  metaLignes[1].querySelectorAll(".omc-rangee-segment").length === 4,
  "meta segments par ligne");
ok(metaLignes[0].querySelectorAll(".omc-rangee-separateur").length === 2 &&
  metaLignes[1].querySelectorAll(".omc-rangee-separateur").length === 3,
  "meta separateurs entre segments seulement");
ok(metaLignes.every((ligne) =>
  !ligne.children[0].textContent.startsWith("·")),
  "meta aucun separateur en debut de ligne");
ok(rangeeMeta.querySelector(".omc-rangee-segment-accent")
  .textContent.includes("3 PA"), "meta segment accent PA");


(async () => {
  await testsChatAsync();
  await testsEcritureAsync();
  await testsHoteIframe();
  console.log("OK", checks, "checks");
})().catch((erreur) => {
  console.error(erreur);
  process.exit(1);
});
