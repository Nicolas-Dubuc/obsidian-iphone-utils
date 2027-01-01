"use strict";
/*
 * Module partage obsidian-iphone-utils : hote iframe et pont
 * postMessage entre le parent Obsidian et l'interface du plugin.
 *
 * Fait de plateforme prouve dans l'explorateur de lectures :
 * l'interface vit dans une iframe srcdoc sandbox allow-scripts,
 * ses touchers ne remontent pas au document hote, donc aucun
 * flash du chrome natif Obsidian 1.16 au toucher haut ou bas,
 * et le CSS hote ne l'atteint pas. Le parent garde le vault,
 * la geometrie et l'ecriture, l'iframe rend tout.
 *
 * Deux cotes, un seul module :
 * - creerHoteIframe(options) cote parent : cree l'iframe avec
 *   decalage haut mesure, fond anthracite, ecoute les intentions
 *   typees, repond avec le meme identifiant, pousse l'etat et
 *   les geometries haut et clavier, sondage clavier borne au
 *   focus, nettoyage complet a la fermeture.
 * - creerPontIframe(options) cote iframe : intentions typees
 *   avec identifiant de requete et repli borne si le parent ne
 *   repond pas, signal d'etat d'interface, reception de l'etat
 *   et des geometries pousses par le parent.
 *
 * Protocole, prefixe propre a chaque plugin en option :
 *   prefixe:pret, prefixe:etat, prefixe:geometrie,
 *   prefixe:geometrie-clavier, prefixe:intention,
 *   prefixe:resultat, prefixe:progres, prefixe:annulation,
 *   prefixe:etat-interface, prefixe:clavier-focus,
 *   prefixe:clavier-blur. Geometrie en forme plate prouvee
 *   explorateur plus objet geometrie imbrique, compatibilite
 *   des consommateurs existants.
 * Aucun vocabulaire metier ici : titre, classes, document,
 * etat initial et gestionnaires d'intentions arrivent en
 * options. Copie vendoree, voir src/shared/VERSION.
 */
const HoteIframePartage = (() => {
  function borner(v, max, defaut) {
    if (v === null || v === undefined) return defaut;
    const n = Number(v);
    return isFinite(n) ? Math.max(0, Math.min(max, n)) : defaut;
  }

  function nombre(v) {
    const n = Number(v);
    return isFinite(n) ? n : null;
  }

  /* Geometrie du haut cote parent : decalage de l'iframe sous
     l'en-tete Obsidian plus la geometrie partagee du module
     chrome-natif, planchers Dynamic Island inclus. Pure et
     testable en Node, la base arrive en option ou depuis la
     constante globale du bundle. */
  function calculerGeometrieHaut(mesures, base) {
    const m = mesures || {};
    const fonctionBase = typeof base === "function" ? base
      : (typeof ChromeNatifPartage !== "undefined" &&
         ChromeNatifPartage.geometrieHaut);
    const geo = fonctionBase ? fonctionBase(m) : {
      basEntete: 112, hautEntete: 62, zoneSure: 59,
      reserveContenu: 68, margeCoin: 18, gaucheEntete: 64,
      droiteEntete: 286, zoneSureBas: 34,
    };
    const decalage = borner(m.hautVue, 320, 106);
    const insetHautNatif = borner(m.insetHautNatif, 240, 0);
    /* Inset bas natif a zero par decision explicite, comme
       l'explorateur : aucune reserve native en bas, marge de
       coin 18 px seulement. La sonde lit quand meme la barre
       native, hauteurBarreNative bornee, transmise pour le
       diagnostic et un futur changement de decision. Un
       consommateur peut forcer une autre valeur en option
       insetBasNatif, defaut zero. */
    const insetBasNatif = borner(m.insetBasNatif, 180, 0);
    const hauteurBarreNative = borner(m.hauteurBarreNative, 180, 0);
    return { decalage,
      basEntete: Math.max(geo.basEntete, insetHautNatif),
      hautEntete: geo.hautEntete, zoneSure: geo.zoneSure,
      zoneSureHaut: geo.zoneSure,
      reserveContenu: geo.reserveContenu, margeCoin: geo.margeCoin,
      gaucheEntete: geo.gaucheEntete, droiteEntete: geo.droiteEntete,
      insetHautNatif, insetBasNatif, hauteurBarreNative,
      zoneSureBas: geo.zoneSureBas,
      chromeNative: Boolean(m.chromeNative),
      navNativeMasquee: Boolean(m.navNativeMasquee),
      navNativeBloquante: Boolean(m.navNativeBloquante),
      variablesTheme: (m.variablesTheme &&
        typeof m.variablesTheme === "object")
        ? Object.assign({}, m.variablesTheme) : {} };
  }

  /* Geometrie clavier cote parent, pure : l'iframe sandboxee
     ne voit pas le clavier, seul le parent voit le webview
     retrecir. leveeIframe est la hauteur dont le bas visible
     remonte dans l'iframe, le chat s'y relache au pixel. */
  function calculerGeometrieClavier(entree) {
    const e = entree || {};
    const innerH = nombre(e.innerHeight);
    const vvH = nombre(e.vvHeight);
    const vvOffsetTop = nombre(e.vvOffsetTop) || 0;
    const iframeTop = nombre(e.iframeTop);
    const iframeBottom = nombre(e.iframeBottom);
    const basVisible = vvH !== null && vvH > 0
      ? vvOffsetTop + vvH : innerH;
    return { innerH, innerW: nombre(e.innerWidth), vvH, vvOffsetTop,
      vvScale: nombre(e.vvScale), iframeTop, iframeBottom,
      iframeH: iframeTop !== null && iframeBottom !== null
        ? iframeBottom - iframeTop : null,
      basVisible,
      leveeIframe: iframeBottom !== null && basVisible !== null
        ? Math.max(0, Math.round(iframeBottom - basVisible)) : null };
  }

  function signatureGeometrieClavier(geometrie) {
    const g = geometrie || {};
    return [g.innerH, g.vvH, g.vvOffsetTop, g.iframeTop,
      g.iframeBottom].join("/");
  }

  /* JSON sur pour un script embarque, explorateur
     jsonPourScript : chevrons, esperluette et separateurs de
     ligne echappes, les donnees de notes ne peuvent pas
     fermer le script ni casser le document. */
  function jsonPourScript(valeur) {
    return JSON.stringify(valeur)
      .replace(/</g, "\\u003c")
      .replace(/>/g, "\\u003e")
      .replace(/&/g, "\\u0026")
      .replace(/\u2028/g, "\\u2028")
      .replace(/\u2029/g, "\\u2029");
  }

  /* Donnees initiales embarquees dans le document, modele
     explorateur : chaque marqueur exactement une fois,
     echec bruyant sinon, un seul passage de remplacement,
     les motifs presents dans les donnees ne sont jamais
     reinterpretes. valeurs : {marqueur: chaine deja sure},
     jsonPourScript pour les donnees. */
  function remplacerMarqueurs(documentIframe, valeurs) {
    const cles = Object.keys(valeurs || {});
    for (const cle of cles) {
      const compte = String(documentIframe).split(cle).length - 1;
      if (compte !== 1) {
        throw new Error("Marqueur absent ou double : " + cle);
      }
    }
    if (!cles.length) return documentIframe;
    const motif = new RegExp(cles.map((cle) =>
      cle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "g");
    return String(documentIframe).replace(motif,
      (marqueur) => valeurs[marqueur]);
  }

  /* Application de la geometrie cote pont, explorateur
     bridge.js : variables CSS bornees, planchers Dynamic
     Island cote iframe aussi, defense en profondeur si le
     parent transmet des zeros, variables theme validees en
     longueur et motif avant de poser --obsidian-*, classes
     chrome sur body dont nav-native-bloquante, pilules
     deplacees quand Obsidian revele son chrome.
     options : document, fenetre, telephone (defaut largeur
     sous 760), prefixeVariablesTheme (defaut --obsidian-).
     Rend les valeurs posees, testable. */
  function appliquerGeometrieIframe(geometrie, options) {
    const g = geometrie || {};
    const opts = options || {};
    const doc = opts.document ||
      (typeof document !== "undefined" ? document : null);
    const win = opts.fenetre ||
      (doc && doc.defaultView) ||
      (typeof window !== "undefined" ? window : null);
    const telephone = opts.telephone !== undefined
      ? Boolean(opts.telephone)
      : Boolean(win && win.innerWidth < 760);
    const variables = {
      "--haut-entete": [g.hautEntete, 240],
      "--bas-entete": [g.basEntete, 240],
      "--gauche-entete": [g.gaucheEntete, 200],
      "--droite-entete": [g.droiteEntete, 1200],
      "--zone-sure": [g.zoneSureHaut !== undefined
        ? g.zoneSureHaut : g.zoneSure, 90],
      "--zone-sure-bas": [g.zoneSureBas, 90],
      "--inset-bas-natif": [g.insetBasNatif, 180],
    };
    const planchers = telephone ? {
      "--haut-entete": 62, "--bas-entete": 112,
      "--zone-sure": 59 } : {};
    const posees = {};
    const racine = doc && doc.documentElement;
    for (const nom of Object.keys(variables)) {
      const valeur = Number(variables[nom][0]);
      if (!isFinite(valeur)) continue;
      const bornee = Math.max(planchers[nom] || 0,
        Math.min(variables[nom][1], valeur));
      posees[nom] = bornee;
      if (racine && racine.style) {
        racine.style.setProperty(nom, bornee + "px");
      }
    }
    const prefixeTheme = opts.prefixeVariablesTheme || "--obsidian-";
    if (g.variablesTheme && typeof g.variablesTheme === "object") {
      for (const nom of Object.keys(g.variablesTheme)) {
        const valeur = g.variablesTheme[nom];
        if (typeof valeur === "string" && valeur.length <= 80 &&
            /^[#a-zA-Z0-9(),. %+-]+$/.test(valeur) &&
            /^[a-zA-Z0-9-]+$/.test(nom)) {
          posees[prefixeTheme + nom] = valeur;
          if (racine && racine.style) {
            racine.style.setProperty(prefixeTheme + nom, valeur);
          }
        }
      }
    }
    const classes = {
      "chrome-native": Boolean(g.chromeNative),
      "nav-native-masquee": Boolean(g.navNativeMasquee),
      "nav-native-bloquante": Boolean(g.navNativeBloquante),
    };
    if (doc && doc.body && doc.body.classList) {
      for (const nom of Object.keys(classes)) {
        doc.body.classList.toggle(nom, classes[nom]);
      }
    }
    return { variables: posees, classes };
  }

  /* Nettoyage chrome cote plugin au dechargement, liste
     prouvee explorateur : classes actif et panneau retirees
     du body, navigation restauree par le gestionnaire chrome
     du plugin, observateur deconnecte par son destroy. */
  function nettoyerChromePlugin(options) {
    const opts = options || {};
    const doc = opts.document ||
      (typeof document !== "undefined" ? document : null);
    if (doc && doc.body && doc.body.classList) {
      for (const nom of ["omc-actif", "omc-panneau-ouvert"]
          .concat(opts.classes || [])) {
        if (nom) doc.body.classList.remove(nom);
      }
    }
  }

  /* Pont cote iframe. options : prefixe, fenetre (defaut la
     fenetre globale), delaiReponse en ms (defaut 15000),
     messageSansReponse, surEtat(etat), surGeometrie(geometrie),
     surGeometrieClavier(geometrie), appliquerGeometrie true ou
     options de appliquerGeometrieIframe, gardeSource (defaut
     vrai, explorateur bridge.js : tout message hors parent
     ignore). */
  function creerPontIframe(options) {
    const opts = options || {};
    const prefixe = opts.prefixe || "omc";
    const fenetre = opts.fenetre ||
      (typeof window !== "undefined" ? window : null);
    const delai = opts.delaiReponse > 0 ? opts.delaiReponse : 15000;
    const messageSansReponse = opts.messageSansReponse ||
      "Parent sans réponse, rien n'a été écrit.";
    let prochainId = 1;
    const enAttente = new Map();
    let detruit = false;
    let derniereGeometrie = null;
    let derniereGeometrieClavier = null;

    function poster(message) {
      if (fenetre && fenetre.parent &&
          typeof fenetre.parent.postMessage === "function") {
        fenetre.parent.postMessage(message, "*");
      }
    }

    /* Intention typee avec identifiant. options.surProgres
       recoit les progres du parent par le meme identifiant,
       explorateur telechargement-progres et recherche-etat.
       La promesse porte .id et .annuler() : annulation par
       identifiant envoyee au parent, qui la transmet au
       gestionnaire par le contexte d'intention. */
    function intention(nom, payload, optionsIntention) {
      const id = prochainId++;
      const promesse = new Promise((resolve) => {
        if (detruit) {
          resolve({ ok: false, message: messageSansReponse });
          return;
        }
        const minuteur = setTimeout(() => {
          if (enAttente.has(id)) {
            enAttente.delete(id);
            resolve({ ok: false, message: messageSansReponse });
          }
        }, delai);
        enAttente.set(id, { resolve, minuteur,
          surProgres: optionsIntention &&
            optionsIntention.surProgres });
        poster({ type: prefixe + ":intention", id,
          intention: nom, payload: payload || {} });
      });
      promesse.id = id;
      promesse.annuler = () => {
        poster({ type: prefixe + ":annulation", id });
      };
      return promesse;
    }

    /* Intention sans reponse attendue, identifiant zero, par
       exemple une notice affichee par le parent. */
    function notifier(nom, payload) {
      poster({ type: prefixe + ":intention", id: 0,
        intention: nom, payload: payload || {} });
    }

    function signalerEtat(etat) {
      poster({ type: prefixe + ":etat-interface", etat });
    }

    /* Focus et blur clavier signales au parent, explorateur
       clavier-focus et clavier-blur : le parent sonde sa
       geometrie dans les deux cas, descente suivie comme la
       montee, sans passer par une intention a reponse. */
    function signalerClavier(phase) {
      if (phase !== "focus" && phase !== "blur") return;
      poster({ type: prefixe + ":clavier-" + phase });
    }

    function surMessage(e) {
      /* Garde source parent, explorateur bridge.js : etat,
         geometrie et resultats ne viennent que du parent. */
      if (opts.gardeSource !== false && fenetre &&
          fenetre.parent && e && e.source !== fenetre.parent) {
        return;
      }
      const data = (e && e.data) || {};
      if (data.type === prefixe + ":etat") {
        if (opts.surEtat) opts.surEtat(data.etat);
      } else if (data.type === prefixe + ":geometrie") {
        /* Forme plate prouvee plus objet imbrique : fusion,
           les champs plats gagnent, un seul objet livre. */
        const geometrie = Object.assign({}, data.geometrie, data);
        delete geometrie.type;
        delete geometrie.geometrie;
        derniereGeometrie = geometrie;
        if (opts.appliquerGeometrie) {
          appliquerGeometrieIframe(geometrie,
            opts.appliquerGeometrie === true
              ? { fenetre } : opts.appliquerGeometrie);
        }
        if (opts.surGeometrie) opts.surGeometrie(geometrie);
      } else if (data.type === prefixe + ":geometrie-clavier") {
        derniereGeometrieClavier = data.geometrie;
        if (opts.surGeometrieClavier) {
          opts.surGeometrieClavier(data.geometrie);
        }
      } else if (data.type === prefixe + ":progres") {
        const attente = enAttente.get(data.id);
        if (attente && attente.surProgres) {
          attente.surProgres(data.progres);
        }
      } else if (data.type === prefixe + ":resultat") {
        const attente = enAttente.get(data.id);
        if (attente) {
          enAttente.delete(data.id);
          clearTimeout(attente.minuteur);
          attente.resolve(data.resultat);
        }
      }
    }

    if (fenetre && typeof fenetre.addEventListener === "function") {
      fenetre.addEventListener("message", surMessage);
    }

    return {
      intention,
      notifier,
      signalerEtat,
      signalerClavier,
      pret: () => poster({ type: prefixe + ":pret" }),
      enAttente: () => enAttente.size,
      get geometrie() { return derniereGeometrie; },
      get geometrieClavier() { return derniereGeometrieClavier; },
      detruire() {
        detruit = true;
        if (fenetre &&
            typeof fenetre.removeEventListener === "function") {
          fenetre.removeEventListener("message", surMessage);
        }
        for (const attente of enAttente.values()) {
          clearTimeout(attente.minuteur);
          attente.resolve({ ok: false, message: messageSansReponse });
        }
        enAttente.clear();
      },
    };
  }

  /* Hote cote parent. options : conteneur, documentIframe,
     titre, prefixe, palette, classes {vue, cadre, feuille,
     actif, panneauOuvert, pleinEcran}, etatInterfaceInitial,
     etatPourIframe(), surIntention(nom, payload, hote,
     contexte {id, progres, annulation}), surEtatInterface(etat),
     surPret(hote), avantDocument(), apresDocument(),
     navigationNativeMasquee(), navigationNativeBloquante(),
     variablesTheme [[cle, --variable]] en option, defaut les
     quatre de l'explorateur, vueActive() garde du panneau
     ouvert, geometrieHautBase, enregistrerEcouteur(cible,
     type, fn) pour brancher registerDomEvent du plugin, sinon
     addEventListener avec nettoyage a detruire(). */
  function creerHoteIframe(options) {
    const opts = options || {};
    const prefixe = opts.prefixe || "omc";
    const classes = opts.classes || {};
    const conteneur = opts.conteneur;
    const doc = conteneur && conteneur.ownerDocument;
    const win = doc && doc.defaultView;
    let iframe = null;
    let etatInterface = opts.etatInterfaceInitial || {};
    let geometrieHaut = calculerGeometrieHaut(null,
      opts.geometrieHautBase);
    let sondageClavier = null;
    let derniereSignatureClavier = null;
    let detruit = false;
    let panneauOuvert = false;
    let pleinEcran = false;
    let dernierDocument = null;
    let suspendreRafraichissement = false;
    const annulations = new Map();
    const ecouteurs = [];

    function ecouter(cible, type, fn) {
      if (!cible) return;
      if (typeof opts.enregistrerEcouteur === "function") {
        opts.enregistrerEcouteur(cible, type, fn);
      } else if (typeof cible.addEventListener === "function") {
        cible.addEventListener(type, fn);
        ecouteurs.push({ cible, type, fn });
      }
    }

    function feuille() {
      return conteneur && typeof conteneur.closest === "function"
        ? conteneur.closest(".workspace-leaf") : null;
    }

    function appliquerGeometrieHaut() {
      const f = feuille();
      const entete = f && f.querySelector
        ? f.querySelector(".view-header") : null;
      let zoneSure = 0;
      let zoneSureBas = 0;
      let insetHautNatif = 0;
      let hauteurBarreNative = 0;
      let variablesTheme = {};
      if (doc && doc.body && win &&
          typeof win.getComputedStyle === "function") {
        const sonde = doc.createElement("div");
        sonde.style.cssText = "position:fixed;top:0;left:0;width:0;" +
          "visibility:hidden;pointer-events:none;" +
          "padding-top:var(--safe-area-inset-top," +
          "env(safe-area-inset-top, 0px));" +
          "padding-bottom:var(--safe-area-inset-bottom," +
          "env(safe-area-inset-bottom, 0px));" +
          "margin-top:var(--native-header-inset, 0px);" +
          "margin-bottom:var(--navbar-height, 0px);" +
          "height:var(--mobile-toolbar-height, 0px)";
        doc.body.appendChild(sonde);
        const styleSonde = win.getComputedStyle(sonde);
        zoneSure = parseFloat(styleSonde.paddingTop) || 0;
        zoneSureBas = parseFloat(styleSonde.paddingBottom) || 0;
        insetHautNatif = parseFloat(styleSonde.marginTop) || 0;
        /* Sonde complete explorateur : barre native lue et
           transmise, plus variables theme du body dans la
           meme passe, validees cote pont avant pose. */
        hauteurBarreNative = Math.max(
          parseFloat(styleSonde.marginBottom) || 0,
          parseFloat(styleSonde.height) || 0);
        const styleTheme = win.getComputedStyle(doc.body);
        const listeTheme = opts.variablesTheme || [
          ["background-primary", "--background-primary"],
          ["text-normal", "--text-normal"],
          ["interactive-accent", "--interactive-accent"],
          ["modal-background", "--modal-background"]];
        for (const paire of listeTheme) {
          const valeur = styleTheme
            .getPropertyValue(paire[1]).trim();
          if (valeur) variablesTheme[paire[0]] = valeur;
        }
        sonde.remove();
      }
      const rectEntete = entete && entete.getBoundingClientRect
        ? entete.getBoundingClientRect() : null;
      const groupeGauche = entete && entete.querySelector
        ? entete.querySelector(".view-header-left") : null;
      const groupeDroite = entete && entete.querySelector
        ? entete.querySelector(".view-actions") : null;
      const rectConteneur = conteneur &&
          conteneur.getBoundingClientRect
        ? conteneur.getBoundingClientRect() : null;
      geometrieHaut = calculerGeometrieHaut({
        hautVue: rectConteneur ? rectConteneur.top : null,
        hautEntete: rectEntete ? rectEntete.top : null,
        basEntete: rectEntete ? rectEntete.bottom : null,
        gaucheEntete: groupeGauche
          ? groupeGauche.getBoundingClientRect().right : null,
        droiteEntete: groupeDroite
          ? groupeDroite.getBoundingClientRect().left : null,
        zoneSure, zoneSureBas, insetHautNatif, hauteurBarreNative,
        variablesTheme,
        chromeNative: Boolean(doc && doc.body &&
          doc.body.classList.contains("has-native-chrome")),
        navNativeMasquee: typeof opts.navigationNativeMasquee ===
            "function"
          ? Boolean(opts.navigationNativeMasquee()) : false,
        navNativeBloquante:
          typeof opts.navigationNativeBloquante === "function"
            ? Boolean(opts.navigationNativeBloquante()) : false,
      }, opts.geometrieHautBase);
      if (f && f.style) {
        f.style.setProperty("--omc-decalage-haut",
          geometrieHaut.decalage + "px");
        f.style.setProperty("--decalage-haut-obsidian",
          geometrieHaut.decalage + "px");
      }
      return geometrieHaut;
    }

    function repondre(message) {
      if (iframe && iframe.contentWindow &&
          typeof iframe.contentWindow.postMessage === "function") {
        iframe.contentWindow.postMessage(message, "*");
      }
    }

    function envoyerGeometrie() {
      /* Forme plate prouvee explorateur, champs au niveau du
         message, plus objet imbrique pour les consommateurs
         existants du commun. */
      repondre(Object.assign({ type: prefixe + ":geometrie" },
        geometrieHaut, { geometrie: geometrieHaut }));
    }

    /* Panneau ouvert, fiche ou ajout, explorateur
       majPanneauOuvert : en-tete Obsidian retire en fondu,
       seulement si la vue est active quand la garde est
       fournie, classe generique plus classe plugin en option. */
    function setPanneauOuvert(ouvert) {
      const actif = typeof opts.vueActive === "function"
        ? Boolean(opts.vueActive()) : true;
      panneauOuvert = Boolean(ouvert) && actif;
      if (doc && doc.body && doc.body.classList) {
        doc.body.classList.toggle("omc-panneau-ouvert",
          panneauOuvert);
        if (classes.panneauOuvert) {
          doc.body.classList.toggle(classes.panneauOuvert,
            panneauOuvert);
        }
      }
      return panneauOuvert;
    }

    /* Plein ecran par-dessus l'en-tete, explorateur retro
       plein : classe cadre generique, declencheur metier
       laisse au pont et au plugin. */
    function setPleinEcran(ouvert) {
      pleinEcran = Boolean(ouvert);
      if (iframe && iframe.classList) {
        iframe.classList.toggle("omc-cadre-plein", pleinEcran);
        if (classes.pleinEcran) {
          iframe.classList.toggle(classes.pleinEcran, pleinEcran);
        }
      }
      return pleinEcran;
    }

    /* Rechargement document garde, explorateur maj : HTML
       identique jamais recharge, suspension pendant ecriture
       ou couverture, resynchronisation silencieuse de la
       reference sans recharger, fiche et defilement
       preserves. Rend vrai si recharge. */
    function majDocument(html, optionsMaj) {
      const force = Boolean(optionsMaj && optionsMaj.force);
      if (!iframe) return false;
      if (!force && suspendreRafraichissement) return false;
      if (!force && html === dernierDocument) return false;
      dernierDocument = html;
      iframe.srcdoc = html;
      return true;
    }
    function setSuspension(suspendu) {
      suspendreRafraichissement = Boolean(suspendu);
      return suspendreRafraichissement;
    }
    function resynchroniserDocument(html) {
      dernierDocument = html;
      suspendreRafraichissement = false;
    }

    /* Progression et annulation par identifiant, cote hote. */
    function progresser(id, progres) {
      repondre({ type: prefixe + ":progres", id, progres });
    }
    function contexteAnnulation(id) {
      if (!annulations.has(id)) {
        annulations.set(id, { annule: false, ecouteurs: [] });
      }
      const entree = annulations.get(id);
      return {
        get annule() { return entree.annule; },
        surAnnulation(fn) {
          if (entree.annule) fn();
          else entree.ecouteurs.push(fn);
        },
      };
    }

    function geometrieClavierParent() {
      const rect = iframe && iframe.getBoundingClientRect
        ? iframe.getBoundingClientRect() : null;
      const vv = win && win.visualViewport;
      return calculerGeometrieClavier({
        innerHeight: win ? win.innerHeight : null,
        innerWidth: win ? win.innerWidth : null,
        vvHeight: vv ? vv.height : null,
        vvOffsetTop: vv ? vv.offsetTop : null,
        vvScale: vv ? vv.scale : null,
        iframeTop: rect ? rect.top : null,
        iframeBottom: rect ? rect.bottom : null,
      });
    }

    function envoyerGeometrieClavier(raison) {
      const geometrie = geometrieClavierParent();
      const signature = signatureGeometrieClavier(geometrie);
      if (signature === derniereSignatureClavier) return;
      derniereSignatureClavier = signature;
      repondre({ type: prefixe + ":geometrie-clavier",
        raison, geometrie });
    }

    /* Sondage borne apres le focus du chat : la geometrie
       clavier arrive par resize et visualViewport, le sondage
       couvre la sequence ou aucun evenement ne part. Une
       seconde maximum, annule a la fermeture. */
    function sonderGeometrieClavier() {
      if (sondageClavier || !win ||
          typeof win.requestAnimationFrame !== "function") return;
      const debut = typeof performance !== "undefined"
        ? performance.now() : Date.now();
      const pas = () => {
        if (detruit) { sondageClavier = null; return; }
        envoyerGeometrieClavier("sondage");
        const maintenant = typeof performance !== "undefined"
          ? performance.now() : Date.now();
        if (maintenant - debut < 1000) {
          sondageClavier = win.requestAnimationFrame(pas);
        } else {
          sondageClavier = null;
        }
      };
      sondageClavier = win.requestAnimationFrame(pas);
    }

    async function envoyerEtat() {
      /* Amorcer la signature clavier sans envoyer : le sondage
         au focus ne transmet que le changement reel, sinon la
         geometrie inchangee annulerait l'anticipation apprise
         du chat dans l'iframe. */
      derniereSignatureClavier =
        signatureGeometrieClavier(geometrieClavierParent());
      const etat = typeof opts.etatPourIframe === "function"
        ? await opts.etatPourIframe() : null;
      repondre({ type: prefixe + ":etat", etat });
      envoyerGeometrie();
      return etat;
    }

    async function surMessage(e) {
      if (!iframe || !e || e.source !== iframe.contentWindow) return;
      const data = e.data || {};
      if (data.type === prefixe + ":pret") {
        /* Handshake complet explorateur : geometrie haut
           recalculee, etat pousse, etat detail metier par
           surPret, signature clavier remise a null puis
           geometrie clavier envoyee raison pret, le pont
           demarre avec sa reference. */
        appliquerGeometrieHaut();
        await envoyerEtat();
        if (opts.surPret) await opts.surPret(hote);
        derniereSignatureClavier = null;
        envoyerGeometrieClavier("pret");
        return;
      }
      if (data.type === prefixe + ":clavier-focus") {
        envoyerGeometrieClavier("focus");
        sonderGeometrieClavier();
        return;
      }
      if (data.type === prefixe + ":clavier-blur") {
        sonderGeometrieClavier();
        return;
      }
      if (data.type === prefixe + ":annulation") {
        const entree = annulations.get(data.id) ||
          { annule: false, ecouteurs: [] };
        entree.annule = true;
        annulations.set(data.id, entree);
        for (const fn of entree.ecouteurs.splice(0)) {
          try { fn(); } catch (e) { /* annulation best effort */ }
        }
        return;
      }
      if (data.type === prefixe + ":etat-interface") {
        etatInterface = data.etat || etatInterface;
        if (opts.surEtatInterface) opts.surEtatInterface(etatInterface);
        return;
      }
      if (data.type !== prefixe + ":intention") return;
      let resultat;
      const contexte = { id: data.id || 0,
        progres: (progres) => progresser(data.id, progres),
        annulation: contexteAnnulation(data.id || 0) };
      try {
        resultat = typeof opts.surIntention === "function"
          ? await opts.surIntention(data.intention,
              data.payload || {}, hote, contexte)
          : { ok: false, message: "Intention inconnue." };
      } catch (error) {
        resultat = { ok: false,
          message: (error && error.message) || "Échec." };
      } finally {
        annulations.delete(data.id || 0);
      }
      if (data.id) {
        repondre({ type: prefixe + ":resultat",
          id: data.id, resultat });
      }
    }

    function ouvrir() {
      if (!conteneur) return null;
      detruit = false;
      if (typeof conteneur.empty === "function") conteneur.empty();
      /* Classe omc et palette sur le conteneur parent, comme
         l'explorateur : les variables --omc-* de la palette
         vivent sur .omc[data-omc-palette], le fond et le cadre
         du parent les lisent, pas seulement l'iframe. */
      const classesVue = ["omc", "omc-vue-hote", classes.vue]
        .filter(Boolean).join(" ");
      if (opts.palette && typeof conteneur.setAttribute ===
          "function") {
        conteneur.setAttribute("data-omc-palette", opts.palette);
      }
      if (typeof conteneur.addClass === "function") {
        for (const nom of classesVue.split(" ")) conteneur.addClass(nom);
      } else if (conteneur.classList) {
        for (const nom of classesVue.split(" ")) {
          conteneur.classList.add(nom);
        }
      }
      const classesCadre = ["omc-cadre", classes.cadre]
        .filter(Boolean).join(" ");
      if (typeof conteneur.createEl === "function") {
        iframe = conteneur.createEl("iframe", {
          cls: classesCadre,
          attr: { sandbox: "allow-scripts",
            title: opts.titre || "" },
        });
      } else if (doc) {
        iframe = doc.createElement("iframe");
        iframe.className = classesCadre;
        iframe.setAttribute("sandbox", "allow-scripts");
        iframe.setAttribute("title", opts.titre || "");
        conteneur.appendChild(iframe);
      }
      ecouter(win, "message", surMessage);
      ecouter(win, "resize", () => {
        appliquerGeometrieHaut();
        envoyerGeometrie();
        envoyerGeometrieClavier("resize-parent");
      });
      if (win && win.visualViewport) {
        const surViewport = () =>
          envoyerGeometrieClavier("viewport-parent");
        ecouter(win.visualViewport, "resize", surViewport);
        ecouter(win.visualViewport, "scroll", surViewport);
      }
      const f = feuille();
      if (f && f.classList) {
        f.classList.add("omc-feuille");
        if (classes.feuille) f.classList.add(classes.feuille);
      }
      if (opts.avantDocument) opts.avantDocument(hote);
      appliquerGeometrieHaut();
      dernierDocument = opts.documentIframe || "";
      if (iframe) iframe.srcdoc = dernierDocument;
      if (opts.apresDocument) opts.apresDocument(hote);
      return iframe;
    }

    function detruire() {
      detruit = true;
      if (sondageClavier && win &&
          typeof win.cancelAnimationFrame === "function") {
        win.cancelAnimationFrame(sondageClavier);
      }
      sondageClavier = null;
      for (const e of ecouteurs) {
        if (typeof e.cible.removeEventListener === "function") {
          e.cible.removeEventListener(e.type, e.fn);
        }
      }
      ecouteurs.length = 0;
      const f = feuille();
      if (f && f.classList) {
        f.classList.remove("omc-feuille");
        if (classes.feuille) f.classList.remove(classes.feuille);
      }
      /* Variables de decalage retirees aussi, residu nomme
         par l'audit des deux cotes. */
      if (f && f.style && f.style.removeProperty) {
        f.style.removeProperty("--omc-decalage-haut");
        f.style.removeProperty("--decalage-haut-obsidian");
      }
      if (iframe && iframe.classList) {
        iframe.classList.remove("omc-cadre-plein");
        if (classes.pleinEcran) {
          iframe.classList.remove(classes.pleinEcran);
        }
      }
      panneauOuvert = false;
      pleinEcran = false;
      suspendreRafraichissement = false;
      annulations.clear();
      nettoyerChromePlugin({ document: doc,
        classes: [classes.actif, classes.panneauOuvert] });
      if (conteneur && conteneur.classList) {
        conteneur.classList.remove("omc");
        conteneur.classList.remove("omc-vue-hote");
        if (classes.vue) conteneur.classList.remove(classes.vue);
      }
      if (conteneur &&
          typeof conteneur.removeAttribute === "function") {
        conteneur.removeAttribute("data-omc-palette");
      }
      if (conteneur && typeof conteneur.empty === "function") {
        conteneur.empty();
      } else if (conteneur) {
        conteneur.innerHTML = "";
      }
      iframe = null;
    }

    const hote = {
      ouvrir,
      detruire,
      appliquerGeometrieHaut,
      envoyerGeometrie,
      envoyerGeometrieClavier,
      sonderGeometrieClavier,
      envoyerEtat,
      repondre,
      geometrieClavierParent,
      setPanneauOuvert,
      setPleinEcran,
      majDocument,
      setSuspension,
      resynchroniserDocument,
      progresser,
      get iframe() { return iframe; },
      get etatInterface() { return etatInterface; },
      get geometrieHaut() { return geometrieHaut; },
      get panneauOuvert() { return panneauOuvert; },
      get pleinEcran() { return pleinEcran; },
      get suspendu() { return suspendreRafraichissement; },
    };
    return hote;
  }

  /* Branchement workspace, explorateur onload : feuille
     active et layout repoussent chrome et geometrie toutes
     vues, layout pret et restauration initiale en crochets.
     options : app, vueType, registerEvent(ev), surChrome(),
     surGeometrieToutesVues(), surRestaurationInitiale().
     Sans registerEvent, branchement direct sans nettoyage
     automatique, a reserver aux tests. */
  function brancherWorkspace(options) {
    const opts = options || {};
    const app = opts.app;
    const workspace = app && app.workspace;
    if (!workspace || typeof workspace.on !== "function") {
      return false;
    }
    const brancher = (nom, fn) => {
      const ev = workspace.on(nom, fn);
      if (typeof opts.registerEvent === "function" && ev) {
        opts.registerEvent(ev);
      }
    };
    brancher("active-leaf-change", () => {
      if (opts.surChrome) opts.surChrome();
    });
    brancher("layout-change", () => {
      if (opts.surGeometrieToutesVues) {
        opts.surGeometrieToutesVues();
      } else if (opts.vueType &&
          typeof workspace.getLeavesOfType === "function") {
        for (const feuille of workspace.getLeavesOfType(opts.vueType)) {
          const vue = feuille && feuille.view;
          if (vue && vue.appliquerGeometrieHaut) {
            vue.appliquerGeometrieHaut();
            if (vue.envoyerGeometrie) vue.envoyerGeometrie();
          }
        }
      }
      if (opts.surChrome) opts.surChrome();
    });
    if (opts.surRestaurationInitiale) {
      opts.surRestaurationInitiale();
    }
    if (typeof workspace.onLayoutReady === "function") {
      workspace.onLayoutReady(() => {
        if (opts.surChrome) opts.surChrome();
      });
    }
    return true;
  }

  return { calculerGeometrieHaut, calculerGeometrieClavier,
    signatureGeometrieClavier, jsonPourScript,
    remplacerMarqueurs, appliquerGeometrieIframe,
    nettoyerChromePlugin, brancherWorkspace,
    creerPontIframe, creerHoteIframe };
})();

/* __EXPORTS_PARTAGES__ */
if (typeof module !== "undefined" && module.exports) {
  module.exports = HoteIframePartage;
}
