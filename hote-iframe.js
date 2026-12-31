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
 *   prefixe:resultat, prefixe:etat-interface.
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
    return { decalage,
      basEntete: Math.max(geo.basEntete, insetHautNatif),
      hautEntete: geo.hautEntete, zoneSure: geo.zoneSure,
      reserveContenu: geo.reserveContenu, margeCoin: geo.margeCoin,
      gaucheEntete: geo.gaucheEntete, droiteEntete: geo.droiteEntete,
      insetHautNatif, zoneSureBas: geo.zoneSureBas,
      chromeNative: Boolean(m.chromeNative),
      navNativeMasquee: Boolean(m.navNativeMasquee) };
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

  /* Pont cote iframe. options : prefixe, fenetre (defaut la
     fenetre globale), delaiReponse en ms (defaut 15000),
     messageSansReponse, surEtat(etat), surGeometrie(geometrie),
     surGeometrieClavier(geometrie). */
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

    function poster(message) {
      if (fenetre && fenetre.parent &&
          typeof fenetre.parent.postMessage === "function") {
        fenetre.parent.postMessage(message, "*");
      }
    }

    function intention(nom, payload) {
      return new Promise((resolve) => {
        if (detruit) {
          resolve({ ok: false, message: messageSansReponse });
          return;
        }
        const id = prochainId++;
        const minuteur = setTimeout(() => {
          if (enAttente.has(id)) {
            enAttente.delete(id);
            resolve({ ok: false, message: messageSansReponse });
          }
        }, delai);
        enAttente.set(id, { resolve, minuteur });
        poster({ type: prefixe + ":intention", id,
          intention: nom, payload: payload || {} });
      });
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

    function surMessage(e) {
      const data = (e && e.data) || {};
      if (data.type === prefixe + ":etat") {
        if (opts.surEtat) opts.surEtat(data.etat);
      } else if (data.type === prefixe + ":geometrie") {
        if (opts.surGeometrie) opts.surGeometrie(data.geometrie);
      } else if (data.type === prefixe + ":geometrie-clavier") {
        if (opts.surGeometrieClavier) {
          opts.surGeometrieClavier(data.geometrie);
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
      pret: () => poster({ type: prefixe + ":pret" }),
      enAttente: () => enAttente.size,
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
     titre, prefixe, palette, classes {vue, cadre, feuille, actif},
     etatInterfaceInitial, etatPourIframe(), surIntention(nom,
     payload, hote), surEtatInterface(etat), avantDocument(),
     apresDocument(), navigationNativeMasquee(),
     geometrieHautBase, enregistrerEcouteur(cible, type, fn)
     pour brancher registerDomEvent du plugin, sinon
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
        zoneSure, zoneSureBas, insetHautNatif,
        chromeNative: Boolean(doc && doc.body &&
          doc.body.classList.contains("has-native-chrome")),
        navNativeMasquee: typeof opts.navigationNativeMasquee ===
            "function"
          ? Boolean(opts.navigationNativeMasquee()) : false,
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
      repondre({ type: prefixe + ":geometrie",
        geometrie: geometrieHaut });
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
        appliquerGeometrieHaut();
        await envoyerEtat();
        return;
      }
      if (data.type === prefixe + ":etat-interface") {
        etatInterface = data.etat || etatInterface;
        if (opts.surEtatInterface) opts.surEtatInterface(etatInterface);
        return;
      }
      if (data.type !== prefixe + ":intention") return;
      let resultat;
      try {
        resultat = typeof opts.surIntention === "function"
          ? await opts.surIntention(data.intention,
              data.payload || {}, hote)
          : { ok: false, message: "Intention inconnue." };
      } catch (error) {
        resultat = { ok: false,
          message: (error && error.message) || "Échec." };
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
      if (iframe) iframe.srcdoc = opts.documentIframe || "";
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
      if (doc && doc.body && classes.actif) {
        doc.body.classList.remove(classes.actif);
      }
      if (doc && doc.body) doc.body.classList.remove("omc-actif");
      if (doc && doc.body) {
        doc.body.classList.remove("omc-panneau-ouvert");
      }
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
      get iframe() { return iframe; },
      get etatInterface() { return etatInterface; },
      get geometrieHaut() { return geometrieHaut; },
    };
    return hote;
  }

  return { calculerGeometrieHaut, calculerGeometrieClavier,
    signatureGeometrieClavier, creerPontIframe, creerHoteIframe };
})();

/* __EXPORTS_PARTAGES__ */
if (typeof module !== "undefined" && module.exports) {
  module.exports = HoteIframePartage;
}
