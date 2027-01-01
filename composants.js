"use strict";
/*
 * Module partage obsidian-iphone-utils : composants UI mobiles
 * debugues dans l'explorateur de lectures et repris par Card
 * Maker, parametres par palette (variables --omc-* de
 * commun.css) et par contenu (options). Aucun framework, aucun
 * contenu de plugin code ici : onglets, familles, titres et
 * actions arrivent en parametres.
 *
 * Chaque fonction rend un element DOM construit avec le
 * document fourni (options.document, defaut document global),
 * ce qui permet l'iframe de l'explorateur comme la vue directe
 * de Card Maker. Les icones viennent de icones.js si charge
 * avant, sinon options.icone(nom, taille) -> HTML.
 * Classes omc- de commun.css, prefixe supplementaire possible
 * par options.classe, les classes du plugin restent a lui.
 * Copie vendoree, voir src/shared/VERSION.
 */
const ComposantsPartages = (() => {
  function docDe(options) {
    return (options && options.document) ||
      (typeof document !== "undefined" ? document : null);
  }
  function h(doc, tag, classe, texte) {
    const node = doc.createElement(tag);
    if (classe) node.className = classe;
    if (texte !== undefined && texte !== null) node.textContent = texte;
    return node;
  }
  function iconeHtml(options, nom, taille) {
    if (options && typeof options.icone === "function") {
      return options.icone(nom, taille || 20);
    }
    if (typeof IconesPartagees !== "undefined") {
      return IconesPartagees.svg(nom, taille || 20);
    }
    return "";
  }
  function spanIcone(doc, options, nom, taille) {
    const span = h(doc, "span", "omc-icone");
    span.setAttribute("aria-hidden", "true");
    span.innerHTML = iconeHtml(options, nom, taille);
    return span;
  }
  function badge(doc, nombre, classe) {
    if (!nombre) return null;
    return h(doc, "span", "omc-badge" + (classe ? " " + classe : ""),
      String(nombre));
  }
  function pastille(doc, label, variante) {
    return h(doc, "span",
      "omc-pastille" + (variante ? " omc-pastille-" + variante : ""),
      label);
  }
  function bouton(doc, options, config) {
    const node = h(doc, "button",
      "omc-btn" + (config.classe ? " " + config.classe : ""));
    node.type = "button";
    if (config.icone) {
      node.appendChild(spanIcone(doc, options, config.icone,
        config.tailleIcone));
    }
    if (config.label) {
      node.appendChild(h(doc, "span", "omc-btn-label", config.label));
    }
    if (config.ariaLabel) node.setAttribute("aria-label", config.ariaLabel);
    if (config.titre) node.title = config.titre;
    if (config.disabled) node.disabled = true;
    if (config.onClick) node.addEventListener("click", config.onClick);
    return node;
  }

  /*
   * Dock onglets, pilule verre pleine largeur bottom 18.
   * options : onglets [{key, label, icon, badge}], actif,
   * onChange(key), ariaLabel. Vue d'ouverture la plus a droite
   * et badge masque a zero : choix du plugin, pas du composant.
   */
  function dock(options) {
    const doc = docDe(options);
    const nav = h(doc, "nav",
      "omc-dock" + (options.classe ? " " + options.classe : ""));
    nav.setAttribute("aria-label", options.ariaLabel || "Navigation");
    for (const onglet of options.onglets || []) {
      const actif = options.actif === onglet.key;
      const btn = h(doc, "button",
        "omc-onglet" + (actif ? " omc-onglet-actif" : ""));
      btn.type = "button";
      btn.setAttribute("aria-pressed", actif ? "true" : "false");
      btn.dataset.key = onglet.key;
      if (onglet.icon) btn.appendChild(spanIcone(doc, options, onglet.icon, 20));
      btn.appendChild(h(doc, "span", "omc-onglet-label", onglet.label));
      const b = badge(doc, onglet.badge);
      if (b) btn.appendChild(b);
      btn.addEventListener("click", () => {
        if (options.onChange) options.onChange(onglet.key);
      });
      nav.appendChild(btn);
    }
    return nav;
  }

  /*
   * Rangee utilitaire bottom 92 : a gauche le groupe filtres,
   * a droite la pilule Git et X fusionnes, inchangee. Deux
   * formes a gauche. Forme historique : bouton Filtres avec
   * badge familles actives, fleche de reinitialisation a cote.
   * Mode combo opt-in (filtres.combo), patron explorateur :
   * pilule unique verre padding 3 rayon 999, cellules 44 par
   * 40 filets 1 px, icones 19. Cellule 1 curseurs exacts,
   * badge familles actives masque a zero. Cellule 2 icone du
   * domaine non cliquable, pastille compte resultant toujours
   * visible, zero compris. Cellule 3 fleche reinitialisation
   * arc explorateur, desactivee opacite 0,48 si rien a
   * reinitialiser. Cellule extra optionnelle (filtres.extra
   * {icone, ariaLabel, actif, onClick}), par exemple bascule
   * grille et liste, sans pousser la pilule Git et X.
   * options.filtres {combo, ouvert, badge, compteResultant,
   * iconeDomaine, resetActif, onToggle, onReset, extra},
   * options.git {onClick, label}, options.fermer {onClick,
   * label}. Une vue sans filtres passe filtres: null, la
   * pilule Git et X reste a droite.
   */
  function filetPilule(doc) {
    const sep = h(doc, "span", "omc-pilule-separateur");
    sep.setAttribute("aria-hidden", "true");
    return sep;
  }

  function rangeeUtilitaire(options) {
    const doc = docDe(options);
    const labels = options.labels || {};
    const rangee = h(doc, "div",
      "omc-utilitaire" + (options.classe ? " " + options.classe : ""));
    const gauche = h(doc, "div", "omc-utilitaire-gauche");
    if (options.filtres && options.filtres.combo) {
      const f = options.filtres;
      const combo = h(doc, "div", "omc-pilule-verre omc-combo");
      combo.setAttribute("role", "group");
      combo.setAttribute("aria-label",
        labels.groupeCombo || labels.filtres || "Filtres");
      const curseurs = bouton(doc, options, {
        classe: "omc-combo-cellule omc-btn-curseurs" +
          (f.ouvert ? " actif" : ""),
        icone: "curseurs",
        tailleIcone: 19,
        ariaLabel: labels.filtres || "Filtres",
        titre: labels.filtres || "Filtres",
        onClick: f.onToggle,
      });
      curseurs.setAttribute("aria-expanded", f.ouvert ? "true" : "false");
      const b = badge(doc, f.badge);
      if (b) curseurs.appendChild(b);
      combo.appendChild(curseurs);
      combo.appendChild(filetPilule(doc));
      const centre = h(doc, "span",
        "omc-combo-cellule omc-combo-centre");
      centre.setAttribute("role", "img");
      centre.setAttribute("aria-label",
        (labels.compteResultant || "Résultats") + " : " +
        (f.compteResultant === undefined || f.compteResultant === null
          ? "" : f.compteResultant));
      centre.appendChild(spanIcone(doc, options,
        f.iconeDomaine || "cartes", 19));
      if (f.compteResultant !== undefined &&
          f.compteResultant !== null) {
        centre.appendChild(h(doc, "span", "omc-combo-compte",
          String(f.compteResultant)));
      }
      combo.appendChild(centre);
      combo.appendChild(filetPilule(doc));
      const reset = bouton(doc, options, {
        classe: "omc-combo-cellule omc-btn-reinit" +
          (f.resetActif ? " actif" : ""),
        icone: "reinitialiser",
        tailleIcone: 19,
        ariaLabel: labels.reinitialiser || "Réinitialiser les filtres",
        titre: labels.reinitialiser || "Réinitialiser les filtres",
        disabled: !f.resetActif,
        onClick: f.resetActif ? f.onReset : null,
      });
      combo.appendChild(reset);
      if (f.extra) {
        combo.appendChild(filetPilule(doc));
        const extra = bouton(doc, options, {
          classe: "omc-combo-cellule omc-combo-extra" +
            (f.extra.actif ? " actif" : ""),
          icone: f.extra.icone,
          tailleIcone: 19,
          ariaLabel: f.extra.ariaLabel || "",
          titre: f.extra.ariaLabel || "",
          onClick: f.extra.onClick,
        });
        extra.setAttribute("aria-pressed",
          f.extra.actif ? "true" : "false");
        combo.appendChild(extra);
      }
      gauche.appendChild(combo);
    } else if (options.filtres) {
      const f = options.filtres;
      const btn = bouton(doc, options, {
        classe: "omc-pilule-verre omc-btn-filtres",
        label: labels.filtres || "Filtres",
        icone: "filtres",
        onClick: f.onToggle,
      });
      btn.setAttribute("aria-expanded", f.ouvert ? "true" : "false");
      const b = badge(doc, f.badge);
      if (b) btn.appendChild(b);
      gauche.appendChild(btn);
      if (f.onReset) {
        const reset = bouton(doc, options, {
          classe: "omc-pilule-verre omc-btn-rond omc-btn-reinit" +
            (f.resetActif ? " actif" : ""),
          icone: "reinitialiser",
          ariaLabel: labels.reinitialiser || "Réinitialiser les filtres",
          titre: labels.reinitialiser || "Réinitialiser les filtres",
          onClick: f.onReset,
        });
        gauche.appendChild(reset);
      }
    }
    rangee.appendChild(gauche);
    if (options.git || options.fermer) {
      const pilule = h(doc, "div", "omc-pilule-verre omc-pilule-git-x");
      pilule.setAttribute("role", "group");
      pilule.setAttribute("aria-label",
        labels.groupeGitX || "Panneau Git et fermeture");
      if (options.git) {
        pilule.appendChild(bouton(doc, options, {
          classe: "omc-pilule-btn",
          icone: "git",
          ariaLabel: options.git.label || "Panneau de droite, onglet Git",
          titre: options.git.label || "Panneau de droite, onglet Git",
          onClick: options.git.onClick,
        }));
      }
      if (options.git && options.fermer) {
        pilule.appendChild(filetPilule(doc));
      }
      if (options.fermer) {
        pilule.appendChild(bouton(doc, options, {
          classe: "omc-pilule-btn",
          icone: "x",
          ariaLabel: options.fermer.label || "Fermer",
          titre: options.fermer.label || "Fermer",
          onClick: options.fermer.onClick,
        }));
      }
      rangee.appendChild(pilule);
    }
    return rangee;
  }

  /*
   * Chips d'une famille ou d'un choix : multi ou unique, le
   * composant ne connait que l'etat affiche. options : valeurs
   * [{valeur, label, compte, actif, classe}], onToggle(valeur).
   * Compte affiche egal compte resultant : c'est le moteur de
   * filtres.js qui le garantit, le chip ne fait que l'afficher.
   * Zero non actif attenue mais visible et touchable.
   */
  function chips(options) {
    const doc = docDe(options);
    const wrap = h(doc, "div",
      "omc-chips" + (options.classe ? " " + options.classe : ""));
    for (const entree of options.valeurs || []) {
      const chip = h(doc, "button",
        "omc-chip" + (entree.actif ? " omc-chip-actif" : "") +
        (entree.compte === 0 && !entree.actif ? " omc-chip-zero" : "") +
        (entree.classe ? " " + entree.classe : ""));
      chip.type = "button";
      chip.dataset.valeur = String(entree.valeur);
      chip.setAttribute("aria-pressed", entree.actif ? "true" : "false");
      chip.appendChild(h(doc, "span", "omc-chip-label",
        entree.label !== undefined ? entree.label : String(entree.valeur)));
      if (entree.compte !== undefined && entree.compte !== null) {
        chip.appendChild(h(doc, "span", "omc-chip-compte",
          String(entree.compte)));
      }
      chip.addEventListener("click", () => {
        if (options.onToggle) options.onToggle(entree.valeur);
      });
      wrap.appendChild(chip);
    }
    return wrap;
  }

  /*
   * Panneau filtres vers le haut : recherche en tete, compte
   * resultant, familles de chips, pied d'actions du plugin.
   * options : recherche {valeur, placeholder, onInput},
   * compte (texte deja compose par le plugin), familles
   * [{key, label, valeurs, onToggle}] en chips, ou type liste
   * [{key, label, valeurs, videLabel, onChoix}] en grille de
   * listes deroulantes deux colonnes comme l'explorateur,
   * actions [{label, icone,
   * onClick}], onFermer, labels.
   * Le panneau reste ouvert pendant les bascules : c'est le
   * plugin qui re-rend le corps en gardant scroll et focus,
   * voir le patron majPanneauEtListe documente dans le README.
   */
  function panneauFiltres(options) {
    const doc = docDe(options);
    const labels = options.labels || {};
    const panneau = h(doc, "section",
      "omc-panneau-filtres" + (options.classe ? " " + options.classe : ""));
    panneau.setAttribute("aria-label", labels.filtres || "Filtres");
    const tete = h(doc, "div", "omc-panneau-tete");
    if (options.recherche) {
      const wrap = h(doc, "div", "omc-recherche");
      wrap.appendChild(spanIcone(doc, options, "recherche", 18));
      const input = h(doc, "input", "omc-recherche-input");
      input.type = "search";
      input.placeholder = options.recherche.placeholder || "";
      input.value = options.recherche.valeur || "";
      input.setAttribute("aria-label", labels.recherche || "Recherche");
      input.addEventListener("input", () => {
        if (options.recherche.onInput) {
          options.recherche.onInput(input.value);
        }
      });
      wrap.appendChild(input);
      tete.appendChild(wrap);
    }
    if (options.onFermer) {
      tete.appendChild(bouton(doc, options, {
        classe: "omc-btn-rond omc-btn-fantome",
        icone: "x",
        ariaLabel: labels.fermerFiltres || "Fermer les filtres",
        onClick: options.onFermer,
      }));
    }
    panneau.appendChild(tete);
    const corps = h(doc, "div", "omc-panneau-corps");
    if (options.compte) {
      corps.appendChild(h(doc, "div", "omc-panneau-compte", options.compte));
    }
    const familles = options.familles || [];
    const listes = familles.filter((f) => f.type === "liste");
    const grille = listes.length
      ? h(doc, "div", "omc-filtres-grille") : null;
    for (const famille of familles) {
      if (famille.type === "liste") {
        // Liste deroulante par famille, grille deux colonnes,
        // patron explorateur de lectures prouve au doigt :
        // label au-dessus, select pleine largeur de cellule,
        // option vide Toutes ou Tous, compte resultant dans
        // le libelle de chaque option quand il est fourni.
        const label = h(doc, "label", "omc-filtre-liste");
        label.appendChild(h(doc, "span", "omc-filtre-liste-label",
          famille.label));
        const select = h(doc, "select", "omc-filtre-select");
        select.dataset.famille = famille.key;
        select.setAttribute("aria-label", famille.label);
        if (!famille.sansVide) {
          const vide = h(doc, "option", "",
            famille.videLabel || "Toutes");
          vide.value = "";
          select.appendChild(vide);
        }
        let actif = "";
        for (const entree of famille.valeurs || []) {
          const option = h(doc, "option", "",
            entree.label + (entree.compte === undefined ||
              entree.compte === null ? "" : " · " + entree.compte));
          option.value = String(entree.valeur);
          if (entree.actif) actif = String(entree.valeur);
          select.appendChild(option);
        }
        select.value = actif;
        select.addEventListener("change", () => {
          if (famille.onChoix) famille.onChoix(famille.key, select.value);
          else if (famille.onToggle) {
            famille.onToggle(famille.key, select.value);
          }
        });
        label.appendChild(select);
        if (!grille.parentNode && !grille.parent) corps.appendChild(grille);
        grille.appendChild(label);
        continue;
      }
      const section = h(doc, "div", "omc-famille");
      section.appendChild(h(doc, "div", "omc-famille-label", famille.label));
      section.appendChild(chips({
        document: doc,
        icone: options.icone,
        valeurs: famille.valeurs,
        onToggle: (valeur) => {
          if (famille.onToggle) famille.onToggle(famille.key, valeur);
        },
      }));
      corps.appendChild(section);
    }
    panneau.appendChild(corps);
    if (options.actions && options.actions.length) {
      const pied = h(doc, "div", "omc-panneau-pied");
      for (const action of options.actions) {
        pied.appendChild(bouton(doc, options, {
          label: action.label,
          icone: action.icone,
          onClick: action.onClick,
        }));
      }
      panneau.appendChild(pied);
    }
    return panneau;
  }

  /*
   * Segmenté a pastille glissante, meme famille partout.
   * options : choix [{key, label, badge}], actif, onChange(key),
   * ariaLabel, role ("group" par defaut, "tablist" en fiche),
   * gardeFocus : preventDefault sur pointerdown et mousedown
   * pour ne jamais voler le focus au champ voisin, le click se
   * produit quand meme. C'est le geste prouve au doigt sur le
   * toggle du chat, a garder des qu'un champ texte est proche.
   * Rend l'element, avec .maj(actif) pour glisser la pastille
   * sans re-rendre.
   */
  function segmente(options) {
    const doc = docDe(options);
    const choix = options.choix || [];
    const wrap = h(doc, "div",
      "omc-segmente" + (options.classe ? " " + options.classe : ""));
    wrap.setAttribute("role", options.role || "group");
    if (options.ariaLabel) wrap.setAttribute("aria-label", options.ariaLabel);
    wrap.style.setProperty("--omc-seg-n", String(Math.max(1, choix.length)));
    const pastilleEl = h(doc, "span", "omc-segmente-pastille");
    pastilleEl.setAttribute("aria-hidden", "true");
    wrap.appendChild(pastilleEl);
    const boutons = [];
    function maj(actif) {
      const index = Math.max(0, choix.findIndex((c) => c.key === actif));
      wrap.style.setProperty("--omc-seg-i", String(index));
      wrap.dataset.actif = actif;
      boutons.forEach((btn, i) => {
        const estActif = choix[i].key === actif;
        btn.classList.toggle("omc-segment-actif", estActif);
        if (options.role === "tablist") {
          btn.setAttribute("aria-selected", estActif ? "true" : "false");
        } else {
          btn.setAttribute("aria-pressed", estActif ? "true" : "false");
        }
      });
    }
    for (const entree of choix) {
      const btn = h(doc, "button", "omc-segment");
      btn.type = "button";
      if (options.role === "tablist") btn.setAttribute("role", "tab");
      btn.dataset.key = entree.key;
      btn.appendChild(h(doc, "span", "omc-segment-label", entree.label));
      const b = badge(doc, entree.badge);
      if (b) btn.appendChild(b);
      if (options.gardeFocus) gardeFocus(btn);
      btn.addEventListener("click", () => {
        maj(entree.key);
        if (options.onChange) options.onChange(entree.key);
      });
      boutons.push(btn);
      wrap.appendChild(btn);
    }
    maj(options.actif !== undefined ? options.actif
      : (choix[0] && choix[0].key));
    wrap.maj = maj;
    return wrap;
  }

  /*
   * Garde anti-vol de focus : preventDefault sur pointerdown et
   * mousedown bloque le changement de focus tout en laissant le
   * click se produire, sans jamais appeler focus ni blur. Sans
   * elle, le tap sur l'envoi clavier ouvert fermait juste le
   * clavier : mousedown volait le focus, la barre descendait
   * pendant le geste, mouseup et click tombaient sur un
   * ancetre. A poser sur envoi, segmenté voisin d'un champ et
   * choix d'autocomplete.
   */
  function gardeFocus(element) {
    for (const type of ["pointerdown", "mousedown"]) {
      element.addEventListener(type, (e) => { e.preventDefault(); });
    }
    return element;
  }

  /*
   * Rangee liste pleine largeur, pattern onglet Livres.
   * options : sur (petite ligne accent), titre complet, sous,
   * meta (chaine) ou metaLignes [[segment, segment], [segment]]
   * lignes fixes segmentees, media (element deja construit),
   * pastilles [{label, variante}], position (texte "3 sur 12"),
   * surlignee, onClick, ariaLabel. Aucun titre tronque, le
   * texte complet passe a la ligne.
   */
  function rangeeListe(options) {
    const doc = docDe(options);
    const metaStructuree = Boolean(options.metaLignes &&
      options.metaLignes.length);
    const row = h(doc, "button",
      "omc-rangee" + (options.surlignee ? " omc-rangee-surlignee" : "") +
      (metaStructuree ? " omc-rangee-meta-large" : "") +
      (options.position ? " omc-rangee-avec-position" : "") +
      (options.media ? " omc-rangee-avec-media"
        : " omc-rangee-sans-media") +
      (options.classe ? " " + options.classe : ""));
    row.type = "button";
    if (options.ariaLabel) row.setAttribute("aria-label", options.ariaLabel);
    if (options.media) {
      const media = h(doc, "span", "omc-rangee-media");
      if (options.mediaLargeur) media.style.width = options.mediaLargeur;
      if (options.mediaHauteur) media.style.height = options.mediaHauteur;
      media.appendChild(options.media);
      row.appendChild(media);
    }
    const texte = h(doc, "span", "omc-rangee-texte");
    if (options.sur) texte.appendChild(h(doc, "span", "omc-rangee-sur", options.sur));
    texte.appendChild(h(doc, "span", "omc-rangee-titre", options.titre || ""));
    if (options.sous) {
      texte.appendChild(h(doc, "span", "omc-rangee-sous", options.sous));
    }
    row.appendChild(texte);
    if (options.metaLignes && options.metaLignes.length) {
      // Metadonnees en segments DOM structures, lignes fixes
      // ordonnees par le plugin : separateur toujours colle a la
      // fin du segment precedent, jamais en debut de ligne
      // visuelle, le defaut des captures Cartes 1er janv. 2027.
      // Segment : chaine, ou {texte, variante}.
      const meta = h(doc, "span",
        "omc-rangee-meta omc-rangee-meta-lignes");
      for (const ligneMeta of options.metaLignes) {
        const segments = (ligneMeta || []).filter((seg) =>
          seg && (typeof seg !== "object" || seg.texte));
        if (!segments.length) continue;
        const ligneEl = h(doc, "span", "omc-rangee-meta-ligne");
        segments.forEach((segment, index) => {
          const objet = typeof segment === "object";
          const seg = h(doc, "span", "omc-rangee-segment" +
            (objet && segment.variante
              ? " omc-rangee-segment-" + segment.variante : ""));
          seg.appendChild(h(doc, "span", "omc-rangee-segment-texte",
            objet ? segment.texte : String(segment)));
          if (index < segments.length - 1) {
            const sep = h(doc, "span", "omc-rangee-separateur", "·");
            sep.setAttribute("aria-hidden", "true");
            seg.appendChild(sep);
          }
          ligneEl.appendChild(seg);
        });
        meta.appendChild(ligneEl);
      }
      row.appendChild(meta);
    } else if (options.meta) {
      texte.appendChild(h(doc, "span", "omc-rangee-meta", options.meta));
    }
    if (options.pastilles && options.pastilles.length) {
      const cote = h(doc, "span", "omc-rangee-pastilles");
      for (const p of options.pastilles) {
        cote.appendChild(pastille(doc, p.label, p.variante));
      }
      row.appendChild(cote);
    }
    if (options.position) {
      row.appendChild(h(doc, "span", "omc-rangee-position",
        options.position));
    }
    if (options.onClick) row.addEventListener("click", options.onClick);
    return row;
  }

  /*
   * Carte statistiques, patron Apercu explorateur : fond carte
   * rayon 20 padding 17, en-tete titre 15 gras accent pale et
   * trois boutons tri ronds 31 icone 17, rangees grille nom,
   * compte gras, moyenne derriere une barre verticale CSS,
   * piste fine ligne 1 px, barre hauteur 4 rayon 999 largeur
   * proportionnelle au max de la section, point terminal 8.
   * Ligne active : nom gras et barre accent2. Animation des
   * barres a l'entree dans le champ, IntersectionObserver
   * seuil 0,3, durees 840 et 580 ms, delai min(index, 9) fois
   * 42 ms, mouvement reduit respecte en CSS. Sans observateur
   * (tests Node), barres posees tout de suite.
   * options : titre, lignes [{valeur, label, compte,
   * moyenneTexte, suffixe, actif, dataset, ariaLabel, onClick}],
   * criteres (ordre touche, priorite 1 2 3 en pastille),
   * onBasculerCritere(critere), onReinitialiserTri (bouton
   * seulement si un critere est actif), iconeCompte (domaine,
   * defaut livre-ferme), labelsTri {alpha, compte, moyenne,
   * reinitialiser}, classe. Le tri lui-meme est la logique
   * pure de filtres.js, le plugin passe les lignes triees.
   * Le suffixe petit apres la moyenne porte le denominateur
   * quand seul un sous-ensemble a une valeur, sans lui la
   * moyenne trompe.
   */
  function carteStatistiques(options) {
    const doc = docDe(options);
    const labels = options.labelsTri || {};
    const criteres = options.criteres || [];
    const section = h(doc, "section",
      "omc-carte-stats" + (options.classe ? " " + options.classe : ""));
    if (options.dataset) {
      for (const cle of Object.keys(options.dataset)) {
        section.dataset[cle] = String(options.dataset[cle]);
      }
    }
    const tete = h(doc, "div", "omc-carte-stats-tete");
    tete.appendChild(h(doc, "h3", "omc-carte-stats-titre",
      options.titre || ""));
    const tri = h(doc, "div", "omc-tri");
    tri.setAttribute("role", "group");
    tri.setAttribute("aria-label", labels.groupe || "Trier");
    const definitions = [
      ["alpha", "tri-alpha", labels.alpha || "Trier par nom"],
      ["compte", options.iconeCompte || "livre-ferme",
        labels.compte || "Trier par nombre"],
      ["moyenne", "tri-moyenne", labels.moyenne || "Trier par moyenne"],
    ];
    for (const [critere, icone, label] of definitions) {
      const rang = criteres.indexOf(critere);
      const btn = bouton(doc, options, {
        classe: "omc-tri-btn" + (rang >= 0 ? " actif" : ""),
        icone,
        tailleIcone: 17,
        ariaLabel: label,
        titre: label,
        onClick: () => {
          if (options.onBasculerCritere) {
            options.onBasculerCritere(critere);
          }
        },
      });
      btn.dataset.critere = critere;
      btn.setAttribute("data-critere", critere);
      btn.setAttribute("aria-pressed", rang >= 0 ? "true" : "false");
      if (rang >= 0) {
        btn.appendChild(h(doc, "span", "omc-tri-priorite",
          String(rang + 1)));
      }
      tri.appendChild(btn);
    }
    if (criteres.length && options.onReinitialiserTri) {
      const reset = bouton(doc, options, {
        classe: "omc-tri-btn omc-tri-reinit",
        icone: "reinitialiser",
        tailleIcone: 15,
        ariaLabel: labels.reinitialiser || "Réinitialiser le tri",
        titre: labels.reinitialiser || "Réinitialiser le tri",
        onClick: options.onReinitialiserTri,
      });
      tri.appendChild(reset);
    }
    tete.appendChild(tri);
    section.appendChild(tete);
    const lignes = options.lignes || [];
    const max = lignes.reduce((m, ligne) =>
      Math.max(m, Number(ligne.compte) || 0), 0);
    const pistes = [];
    lignes.forEach((ligne, index) => {
      const row = h(doc, "button", "omc-stat-rangee" +
        (ligne.actif ? " omc-stat-rangee-active" : ""));
      row.type = "button";
      if (ligne.dataset) {
        for (const cle of Object.keys(ligne.dataset)) {
          row.dataset[cle] = String(ligne.dataset[cle]);
        }
      }
      row.setAttribute("aria-pressed", ligne.actif ? "true" : "false");
      if (ligne.ariaLabel) row.setAttribute("aria-label", ligne.ariaLabel);
      row.appendChild(h(doc, "span", "omc-stat-nom",
        ligne.label === undefined ? String(ligne.valeur || "")
          : String(ligne.label)));
      row.appendChild(h(doc, "span", "omc-stat-compte",
        String(ligne.compte)));
      const moyenne = h(doc, "span", "omc-stat-moyenne");
      moyenne.appendChild(h(doc, "span", "omc-stat-moyenne-valeur",
        ligne.moyenneTexte === undefined || ligne.moyenneTexte === null
          ? "" : String(ligne.moyenneTexte)));
      if (ligne.suffixe) {
        moyenne.appendChild(h(doc, "span", "omc-stat-suffixe",
          String(ligne.suffixe)));
      }
      row.appendChild(moyenne);
      const piste = h(doc, "span", "omc-stat-piste");
      const largeur = max > 0
        ? Math.max(2, Math.round(1000 * (Number(ligne.compte) || 0) / max) / 10)
        : 2;
      piste.style.setProperty("--omc-stat-largeur", largeur + "%");
      piste.style.setProperty("--omc-stat-delai",
        String(Math.min(index, 9) * 42) + "ms");
      piste.appendChild(h(doc, "span", "omc-stat-barre"));
      piste.appendChild(h(doc, "span", "omc-stat-point"));
      row.appendChild(piste);
      pistes.push(piste);
      if (ligne.onClick) row.addEventListener("click", ligne.onClick);
      section.appendChild(row);
    });
    const win = doc && doc.defaultView;
    if (win && typeof win.IntersectionObserver === "function") {
      const observateur = new win.IntersectionObserver((entrees) => {
        for (const entree of entrees) {
          if (!entree.isIntersecting) continue;
          entree.target.classList.add("omc-stat-visible");
          observateur.unobserve(entree.target);
        }
      }, { threshold: 0.3 });
      for (const piste of pistes) observateur.observe(piste);
    } else {
      for (const piste of pistes) {
        piste.classList.add("omc-stat-visible");
      }
    }
    return section;
  }

  /*
   * Fiche fixe : tete (sur, titre complet, pastille, X),
   * segmenté toujours visible, zone de defilement, barre
   * d'actions au pouce optionnelle. Le contenu des segments
   * appartient au plugin, il remplit fiche.scroll. Poser
   * .omc-fiche-ouverte sur la racine retire le dock.
   * options : sur, titre, pastille {label, variante}, onFermer,
   * fermerLabel, segments (options de segmente), actions
   * (element barre d'actions deja construit, voir barreActions).
   */
  function fiche(options) {
    const doc = docDe(options);
    const section = h(doc, "section",
      "omc-fiche" + (options.classe ? " " + options.classe : ""));
    section.setAttribute("aria-label", options.ariaLabel || options.titre || "");
    const tete = h(doc, "header", "omc-fiche-tete");
    const titres = h(doc, "div", "omc-fiche-titres");
    if (options.sur) titres.appendChild(h(doc, "div", "omc-fiche-sur", options.sur));
    titres.appendChild(h(doc, "div", "omc-fiche-titre", options.titre || ""));
    tete.appendChild(titres);
    if (options.pastille) {
      tete.appendChild(pastille(doc, options.pastille.label,
        options.pastille.variante));
    }
    if (options.onFermer) {
      tete.appendChild(bouton(doc, options, {
        classe: "omc-btn-rond omc-btn-fantome omc-fiche-x",
        icone: "x",
        ariaLabel: options.fermerLabel || "Retour à la liste",
        onClick: options.onFermer,
      }));
    }
    section.appendChild(tete);
    if (options.segments) {
      section.appendChild(segmente(Object.assign(
        { document: doc, icone: options.icone, role: "tablist" },
        options.segments)));
    }
    const scroll = h(doc, "div", "omc-fiche-scroll");
    section.appendChild(scroll);
    if (options.actions) section.appendChild(options.actions);
    section.scroll = scroll;
    return section;
  }

  /*
   * Barre d'actions au pouce en bas de fiche : precedent,
   * action principale, suivant, position. options : precedent
   * {onClick, disabled, label}, action {label, icone, classe,
   * onClick, disabled}, suivant, position (texte).
   */
  function barreActions(options) {
    const doc = docDe(options);
    const barre = h(doc, "div",
      "omc-barre-actions" + (options.classe ? " " + options.classe : ""));
    if (options.precedent) {
      barre.appendChild(bouton(doc, options, {
        classe: "omc-btn-nav",
        icone: "precedent",
        ariaLabel: options.precedent.label || "Précédent",
        disabled: options.precedent.disabled,
        onClick: options.precedent.onClick,
      }));
    }
    if (options.action) {
      barre.appendChild(bouton(doc, options, {
        classe: "omc-btn-action" +
          (options.action.classe ? " " + options.action.classe : ""),
        label: options.action.label,
        icone: options.action.icone,
        disabled: options.action.disabled,
        onClick: options.action.onClick,
      }));
    }
    if (options.suivant) {
      barre.appendChild(bouton(doc, options, {
        classe: "omc-btn-nav",
        icone: "suivant",
        ariaLabel: options.suivant.label || "Suivant",
        disabled: options.suivant.disabled,
        onClick: options.suivant.onClick,
      }));
    }
    if (options.position) {
      barre.appendChild(h(doc, "span", "omc-position", options.position));
    }
    return barre;
  }

  function entete(options) {
    const doc = docDe(options);
    const header = h(doc, "header",
      "omc-entete" + (options.classe ? " " + options.classe : ""));
    header.appendChild(h(doc, "div", "omc-entete-titre", options.titre || ""));
    if (options.sous) {
      header.appendChild(h(doc, "div", "omc-entete-sous", options.sous));
    }
    return header;
  }

  return {
    dock, rangeeUtilitaire, panneauFiltres, chips, segmente,
    rangeeListe, carteStatistiques, fiche, barreActions, entete,
    bouton, pastille,
    badge, gardeFocus,
  };
})();

/* __EXPORTS_PARTAGES__ */
if (typeof module !== "undefined" && module.exports) {
  module.exports = ComposantsPartages;
}
