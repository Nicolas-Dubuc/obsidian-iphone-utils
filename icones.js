"use strict";
/*
 * Module partage obsidian-iphone-utils : icones SVG inline.
 * Une seule famille : viewBox 0 0 24 24, fill none, stroke
 * currentColor, trait 2, bouts et jointures arrondis. La couleur
 * vient du bouton, jamais codee dans l'icone. Copie vendoree,
 * voir src/shared/VERSION et le script de synchronisation.
 */
const IconesPartagees = (() => {
  const PATHS = {
    apercu:
      '<path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/>' +
      '<path d="M22 20H2"/>',
    cartes:
      '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
    sets:
      '<rect x="3" y="7" width="13" height="13" rx="2"/>' +
      '<path d="M8 7V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/>',
    revision:
      '<circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/>',
    filtres: '<path d="M4 5h16l-6 7v5l-4 2v-7z"/>',
    // Curseurs du combo explorateur, chemins exacts du gabarit
    // decode : deux rails, deux curseurs ronds decales.
    curseurs:
      '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/>' +
      '<circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    // Tri des cartes statistiques, icones explorateur exactes :
    // alpha croissant, etoile pour la moyenne decroissante. Le
    // compte prend l'icone du domaine, livre ferme cote lectures,
    // cartes cote Card Maker, parametre par le plugin.
    "tri-alpha":
      '<path d="M5 19V6l4 13M6.2 14h2.6M14 6h6l-6 7h6M14 18h6"/>',
    "tri-moyenne":
      '<path d="m12 3 2.7 5.6 6.1.8-4.4 4.2 1.1 6-5.5-2.9-5.5 2.9' +
      ' 1.1-6L3.2 9.4l6.1-.8Z"/>',
    "livre-ferme":
      '<rect x="6" y="3" width="13" height="18" rx="2"/>' +
      '<path d="M9.5 3v18"/>',
    grille:
      '<rect x="4" y="4" width="7" height="7" rx="1.5"/>' +
      '<rect x="13" y="4" width="7" height="7" rx="1.5"/>' +
      '<rect x="4" y="13" width="7" height="7" rx="1.5"/>' +
      '<rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    liste:
      '<path d="M9 6h11M9 12h11M9 18h11"/>' +
      '<circle cx="4.5" cy="6" r="0.5" fill="currentColor"/>' +
      '<circle cx="4.5" cy="12" r="0.5" fill="currentColor"/>' +
      '<circle cx="4.5" cy="18" r="0.5" fill="currentColor"/>',
    // Fleche de reinitialisation explorateur exacte, arc ouvert
    // pointe en haut a gauche detachee de la base. L'ancien arc
    // miroir du commun est corrige vers ce modele prouve au doigt.
    reinitialiser:
      '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/>' +
      '<path d="M4 4.2v4.4h4.4"/>',
    git:
      '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/>' +
      '<circle cx="18" cy="8" r="3"/>' +
      '<path d="M6 9v6M18 11c0 4-5 3-8 5"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    precedent: '<path d="M15 5l-7 7 7 7"/>',
    suivant: '<path d="M9 5l7 7-7 7"/>',
    retour: '<path d="M19 12H5"/><path d="M11 18l-6-6 6-6"/>',
    recherche: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    recharger:
      '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>',
    exporter:
      '<path d="M12 3v12"/><path d="M6 11l6 6 6-6"/><path d="M4 21h16"/>',
    modifier: '<path d="M17 3a2.8 2.8 0 1 1 4 4L8 20l-5 1 1-5z"/>',
    check: '<path d="M4 12.5l5 5L20 6.5"/>',
    question:
      '<path d="M9.5 9a2.5 2.5 0 1 1 3.4 2.3c-.8.3-.9 1-.9 1.7"/>' +
      '<circle cx="12" cy="17.5" r="0.5" fill="currentColor"/>',
    face: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6"/>',
    envoyer: '<path d="M12 19V5"/><path d="M5 12l7-7 7 7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
  };

  function svg(name, taille) {
    const t = taille || 20;
    return (
      '<svg viewBox="0 0 24 24" width="' + t + '" height="' + t +
      '" fill="none" stroke="currentColor" stroke-width="2" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      (PATHS[name] || "") + "</svg>"
    );
  }

  return { PATHS, svg };
})();

/* __EXPORTS_PARTAGES__ */
if (typeof module !== "undefined" && module.exports) {
  module.exports = IconesPartagees;
}
