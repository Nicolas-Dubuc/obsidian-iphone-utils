"use strict";
/*
 * Module partage obsidian-iphone-utils : moteur de filtres a chips.
 * Multi-choix OU dans une famille, ET entre familles, recherche
 * sans accents ni casse. Le compte affiche sur un chip egale le
 * compte resultant si on bascule ce chip, les autres familles et
 * la recherche gardees : c'est la regle prouvee dans l'explorateur
 * de lectures, testee famille par famille.
 *
 * Une famille : { key, label, values(item) -> [valeurs], options }
 * options est la liste ordonnee des valeurs proposees, ou une
 * fonction (items) -> liste. Les valeurs sont des chaines.
 * Copie vendoree, voir src/shared/VERSION.
 */
const FiltresPartages = (() => {
  function sansAccents(texte) {
    return String(texte == null ? "" : texte)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  }

  function createEngine(familles, texteRecherche) {
    const parCle = {};
    for (const famille of familles) parCle[famille.key] = famille;

    function empty(search) {
      const filtres = { search: search || "" };
      for (const famille of familles) filtres[famille.key] = [];
      return filtres;
    }

    function normaliser(filtres) {
      const f = empty(filtres && filtres.search);
      for (const famille of familles) {
        const brut = filtres && filtres[famille.key];
        if (Array.isArray(brut)) f[famille.key] = brut.map(String);
        else if (brut) f[famille.key] = [String(brut)];
      }
      return f;
    }

    function options(items, key) {
      const famille = parCle[key];
      if (!famille) return [];
      if (typeof famille.options === "function") return famille.options(items);
      if (Array.isArray(famille.options)) return famille.options.slice();
      const vues = new Set();
      for (const item of items) {
        for (const valeur of famille.values(item) || []) vues.add(String(valeur));
      }
      return Array.from(vues).sort((a, b) => a.localeCompare(b, "fr"));
    }

    function apply(items, filtres) {
      const f = normaliser(filtres);
      const aiguille = sansAccents(f.search);
      return items.filter((item) => {
        for (const famille of familles) {
          const choisies = f[famille.key];
          if (!choisies.length) continue;
          const valeurs = (famille.values(item) || []).map(String);
          if (!choisies.some((choix) => valeurs.includes(choix))) return false;
        }
        if (aiguille && texteRecherche) {
          const foin = sansAccents(texteRecherche(item));
          const mots = aiguille.split(/\s+/).filter(Boolean);
          if (!mots.every((mot) => foin.includes(mot))) return false;
        }
        return true;
      });
    }

    // Bascule un chip : ajoute la valeur si absente, la retire si
    // presente. Renvoie un nouvel objet filtres, sans muter l'entree.
    function toggle(filtres, key, valeur) {
      const f = normaliser(filtres);
      const v = String(valeur);
      const liste = f[key] || [];
      f[key] = liste.includes(v)
        ? liste.filter((x) => x !== v)
        : liste.concat([v]);
      return f;
    }

    // Pour chaque option d'une famille, le nombre d'items obtenus si
    // on bascule ce chip. Compte affiche egale compte resultant,
    // multi-choix inclus.
    function counts(items, filtres, key) {
      const resultat = {};
      for (const valeur of options(items, key)) {
        resultat[valeur] = apply(items, toggle(filtres, key, valeur)).length;
      }
      return resultat;
    }

    function activeFamilies(filtres) {
      const f = normaliser(filtres);
      return familles.filter((famille) => f[famille.key].length > 0)
        .map((famille) => famille.key);
    }

    function isActive(filtres) {
      const f = normaliser(filtres);
      return Boolean(sansAccents(f.search)) || activeFamilies(f).length > 0;
    }

    return { familles, empty, normaliser, options, apply, toggle, counts,
      activeFamilies, isActive, sansAccents };
  }

  /*
   * Tri des agregats d'une carte statistiques, logique pure
   * testable en Node, patron explorateur : trois criteres
   * combinables dans l'ordre touche, le premier touche est la
   * priorite 1, le suivant departage, pastille 1 2 3 cote UI.
   * Alpha croissant francais numerique sur le label affiche,
   * compte decroissant, moyenne decroissante (etoile, comme le
   * score explorateur), moyenne absente toujours en dernier.
   * Aucun critere : ordre d'origine preserve, le plugin garde
   * son ordre metier. Egalite complete : ordre d'origine.
   */
  const CRITERES_TRI = ["alpha", "compte", "moyenne"];

  function basculerCritere(criteres, critere) {
    const liste = (criteres || []).filter((c) =>
      CRITERES_TRI.includes(c));
    if (!CRITERES_TRI.includes(critere)) return liste;
    return liste.includes(critere)
      ? liste.filter((c) => c !== critere)
      : liste.concat([critere]);
  }

  function labelAgregat(ligne) {
    if (!ligne) return "";
    if (ligne.label !== undefined && ligne.label !== null) {
      return String(ligne.label);
    }
    if (ligne.nom !== undefined && ligne.nom !== null) {
      return String(ligne.nom);
    }
    return String(ligne.valeur === undefined ? "" : ligne.valeur);
  }

  function trierAgregats(lignes, criteres) {
    const actifs = (criteres || []).filter((c) =>
      CRITERES_TRI.includes(c));
    return (lignes || [])
      .map((ligne, index) => ({ ligne, index }))
      .sort((a, b) => {
        for (const critere of actifs) {
          let ecart = 0;
          if (critere === "alpha") {
            ecart = labelAgregat(a.ligne).localeCompare(
              labelAgregat(b.ligne), "fr", { numeric: true });
          } else if (critere === "compte") {
            ecart = (Number(b.ligne.compte) || 0) -
              (Number(a.ligne.compte) || 0);
          } else if (critere === "moyenne") {
            const ma = a.ligne.moyenne;
            const mb = b.ligne.moyenne;
            const va = ma === null || ma === undefined ||
              !Number.isFinite(Number(ma)) ? null : Number(ma);
            const vb = mb === null || mb === undefined ||
              !Number.isFinite(Number(mb)) ? null : Number(mb);
            if (va === null && vb === null) ecart = 0;
            else if (va === null) ecart = 1;
            else if (vb === null) ecart = -1;
            else ecart = vb - va;
          }
          if (ecart !== 0) return ecart;
        }
        return a.index - b.index;
      })
      .map((entree) => entree.ligne);
  }

  return { createEngine, sansAccents, CRITERES_TRI,
    basculerCritere, trierAgregats };
})();

/* __EXPORTS_PARTAGES__ */
if (typeof module !== "undefined" && module.exports) {
  module.exports = FiltresPartages;
}
