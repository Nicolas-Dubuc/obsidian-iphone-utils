# obsidian-iphone-utils

Modules génériques partagés par des plugins Obsidian mobiles
personnels. Code seulement, aucune donnée, aucun contenu de
vault, aucun asset de design. Les composants viennent de
l'interface débuguée longuement dans un premier plugin, puis
reprise par un deuxième : dock au pouce, chrome natif
Obsidian 1.16, chat de fiche, filtres à chips, écriture
chirurgicale. Paramétrés par palette et par contenu, ils ne
connaissent aucun plugin.

## Pourquoi un repo utilitaire

BRAT installe un seul `main.js` par plugin. Un module partagé
ne peut donc pas vivre en runtime entre plugins : c'est une
source commune, bundlée au build de chaque plugin. Chaque
plugin garde une copie vendorée des modules dans
`src/shared/`, épinglée par le SHA de ce repo dans
`src/shared/VERSION`, et un script de synchronisation vérifie
qu'aucune copie n'a divergé en silence.

## Modules

Ordre de concaténation au build, les dépendances d'abord :

- `icones.js` (94 lignes) : une famille d'icônes SVG inline,
  viewBox 24, stroke currentColor, la couleur vient du bouton.
  Curseurs, tri alpha et étoile moyenne et flèche de
  réinitialisation exacts de l'explorateur, icônes domaine
  compte livre fermé et cartes, grille et liste.
- `filtres.js` (186 lignes) : moteur de filtres à chips,
  multi-choix OU dans une famille, ET entre familles,
  recherche sans accents ni casse par mots. Le compte affiché
  sur un chip égale le compte résultant si on bascule ce chip.
  Tri pur des agrégats : critères combinables dans l'ordre
  touché, alpha français numérique croissant, compte et
  moyenne décroissants, moyenne absente en dernier.
- `chrome-natif.js` (482 lignes) : chrome natif Obsidian 1.16
  en meilleur effort (hideNavigation feature-détecté, deux
  frames, reprises bornées 250, 600, 1200 ms, plafond
  anti-boucle, restauration, état navigation native bloquante
  publié par `onEtat` dès la révélation, pilules du haut
  déplacées sous la zone native, géométrie repoussée à chaque
  changement, crochet panneau ouvert complet fiche ou ajout),
  chrome d'interface au geste
  complet (tap vide bascule, défilement masque, momentum,
  sélection, panneau fermé au tap dehors), géométrie du haut
  avec planchers Dynamic Island. Aucun contrôle essentiel ne
  dépend du masquage, aucun contrôle essentiel en zone native.
- `hote-iframe.js` (933 lignes) : hôte iframe et pont
  postMessage entre le parent Obsidian et l'interface, le
  mécanisme qui supprime le flash du chrome natif au toucher
  et isole le CSS hôte, corrigé le 31 déc. 2026 selon l'audit
  d'écart depuis l'explorateur prouvé au doigt. Côté parent :
  iframe srcdoc sandbox allow-scripts, décalage haut mesuré,
  sonde complète insets, barre native et variables thème,
  géométrie haut en forme plate prouvée plus objet imbriqué,
  handshake pret avec géométrie clavier, signaux focus et
  blur sondés des deux côtés, panneau ouvert et plein écran
  génériques, rechargement document gardé avec suspension et
  resynchronisation silencieuse, progression et annulation
  par identifiant, branchement workspace, nettoyage complet
  variables de décalage comprises. Côté iframe : intentions
  avec repli borné, progression et annulation, garde source
  parent, application de géométrie bornée avec planchers
  Dynamic Island, variables thème validées et classes chrome
  dont `nav-native-bloquante`, données initiales embarquées
  par marqueurs et `jsonPourScript`. Préfixe de protocole,
  titre, classes, document et gestionnaires en options, aucun
  vocabulaire métier. Calculs purs testables en Node.
- `composants.js` (779 lignes) : dock onglets pilule verre
  bottom 18, rangée utilitaire bottom 92 en forme historique
  ou combo opt-in explorateur (pilule unique 3 cellules 44
  par 40, curseurs, domaine et compte résultant au centre,
  flèche, cellule extra optionnelle) et pilule Git et X à
  droite, panneau filtres vers le haut, chips ou listes déroulantes en grille deux colonnes comme l explorateur, type liste, option vide, compte dans l option, onChoix, carte
  statistiques Aperçu (tri 3 icônes priorité 1 2 3, nombre
  gras, moyenne, piste fine à point, ligne active accent2),
  rangées liste pleine largeur à méta segmentée en lignes
  fixes sous les pastilles, fiche fixe et segmenté
  à pastille glissante, barre d'actions au pouce, en-tête,
  pastilles et badges, garde anti-vol de focus. Contenu en
  options, document en option pour l'iframe comme pour la vue
  directe.
- `chat.js` (497 lignes) : barre chat au pouce pleine largeur
  en bas de fiche, segmenté de destinations ou question,
  garde focus sur le segmenté et la flèche d'envoi, sémantique
  Entrée et double Entrée en mode citation, brouillon conservé
  si l'envoi échoue, anticipation de la hauteur de clavier
  apprise et levée exacte depuis la géométrie du parent,
  diagnostic clavier borné à 40 entrées horodatées, classe
  `clavier-actif`, composition avec le X natif du clavier par
  les classes de `commun.css`.
- `autocomplete.js` (298 lignes) : autocomplete wikiliens
  `[[` et `@`, recherche sans accents, classement, insertion
  exacte, panneau qui ne vole jamais le focus, Entrée choisit
  sans envoyer, création d'une nouvelle cible dès le
  déclencheur en option. Les sources appartiennent au plugin.
- `ecriture.js` (409 lignes) : écriture chirurgicale,
  frontmatter ligne par ligne sans reformatage YAML, seuls
  les champs modifiés, clé en double refusée, ajout en fin de
  section, annulation du bloc exact, gardes anti-écrasement
  par instantané et par empreinte SHA-256, brouillon conservé
  en conflit.
- `commun.css` (1055 lignes) : styles `omc-` de tous les
  composants, palette en variables `--omc-*`, deux préréglages
  `data-omc-palette="lectures"` (anthracite, bordeaux,
  turquoise) et `data-omc-palette="cartes"` (anthracite,
  orange, vert forêt), zéro dégradé, titres complets jamais
  tronqués, mouvement et transparence réduits respectés.

- `bundle_iframe.py` (142 lignes) : helper de build générique,
  vendoré dans `scripts/` du plugin par le même script de
  synchronisation. Sections par marqueurs exactement une
  fois, retrait des exports partagés, échappements script et
  style, `commun.css` en couche cascade `@layer omc` parent
  et iframe, JSON sûr pour script, assemblage du document
  iframe, interdits et contrôles lookbehind et dégradé en
  option. Le plugin garde ses fichiers, son ordre et ses
  sections.

Chaque module JS est un IIFE qui définit une constante
globale, avec un export Node gardé pour les tests, séparé par
le marqueur unique `__EXPORTS_PARTAGES__`. Le build d'un
plugin retire le bloc d'export et concatène les modules avant
son interface, dans l'ordre ci-dessus. `commun.css` se
concatène avant les styles propres du plugin, qui peut
redéfinir les variables `--omc-*` ou ses propres classes.

## Comment chaque plugin consomme les modules

Copie vendorée épinglée, jamais d'import runtime :

1. Copier `sync-shared.py` dans `scripts/` du plugin. Il
   vendore les modules JS et CSS dans `src/shared/` et le
   helper `bundle_iframe.py` dans `scripts/`, destinations
   explicites, même empreinte anti-divergence.
2. Synchroniser depuis une copie locale de ce repo :

```bash
python3 scripts/sync-shared.py --source ~/workspace/obsidian-mobile-commun
python3 scripts/sync-shared.py --source ~/workspace/obsidian-mobile-commun --apply
```

Sans `--apply`, le script compare les empreintes et échoue si
une copie vendorée a divergé. Avec `--apply`, il copie les
modules et met à jour le SHA épinglé dans
`src/shared/VERSION` quand la source est un dépôt git.

3. Brancher le build : concaténer les modules JS dans
   l'ordre, retirer chaque bloc d'export au marqueur unique
   vérifié exactement une fois, échouer bruyamment sinon.
   Concaténer `commun.css` en couche `@layer omc` avant les
   styles du plugin, parent et iframe, sinon une règle
   générique écrase une règle locale à classe simple.
4. Poser la palette : classe `omc` et
   `data-omc-palette` sur la racine de la vue, ou variables
   `--omc-*` redéfinies.
5. Ne jamais éditer `src/shared/` dans le plugin : corriger
   ici, resynchroniser, un plugin à la fois.

État d'adoption au 1er janv. 2027 : Card Maker consomme le
combo, la carte statistiques, le tri pur et la méta segmentée
en 0.6.4. L'explorateur de lectures reste intact dans cette
tranche : son gabarit privé hors repo porte encore ses
mécanismes prouvés au doigt, et une resynchronisation tirerait
aussi chrome et chat non liés, migration séparée seulement. Le module `hote-iframe.js` et le helper
`bundle_iframe.py`, extraits le 31 déc. 2026 depuis la
migration iframe de Card Maker, sont adoptés par Card Maker
d'abord, en 0.6.1, puis corrigés selon l'audit d'écart depuis
l'explorateur prouvé au doigt, 12 corrections, Card Maker
d'abord en 0.6.3. L'explorateur de lectures migrera sur ce
module après confirmation au doigt de l'utilisateur sur Card
Maker, un plugin à la fois : son hôte iframe et son pont
locaux, prouvés au doigt, restent intacts jusque là. Ne pas
migrer dans la même tranche : sa barre chat locale, son geste
chrome local, son build gabarit.

Nettoyage plugin au déchargement, liste exacte : déconnecter
l'observateur chrome par `destroy()` du gestionnaire natif,
restaurer la navigation, retirer du body les classes actif et
panneau ouvert, génériques et propres au plugin, par
`nettoyerChromePlugin`. Fermeture de vue : `detruire()` de
l'hôte retire sondage, écouteurs, classes feuille, actif et
panneau, plein écran, palette et variables de décalage.

Patron panneau filtres à garder côté plugin : le panneau
reste ouvert pendant les bascules de chips et les choix de listes, la liste derrière
se recalcule, le re-rendu préserve scroll du panneau, scroll
de la liste et focus plus sélection de la recherche. Le
composant rend le panneau, le plugin garde cet état.

## Ce qui reste spécifique à chaque plugin, et pourquoi

- Explorateur de lectures : ses vues (constellations, époques,
  tiers, pipeline, en cours), couvertures et recherche de
  livres, micro-édition des champs du livre, questions
  d'introspection et gabarit HTML. Son hôte iframe et son
  pont locaux migreront sur `hote-iframe.js` après
  confirmation au doigt sur Card Maker, voir adoption.
- Card Maker : moteur de rendu de la face, formulaire selon
  la forme, confirmation et approbation par chip Statut,
  chargeur d'assets du vault, vues sets et aperçu, amorce
  iframe en configuration seulement. Même raison, métier
  propre.
- Les deux : vocabulaire des filtres, onglets, labels,
  actions du panneau, destinations du chat, sources de
  l'autocomplete, noms de champs et de sections. Les modules
  reçoivent tout cela en options, rien n'est codé ici.

L'audit qui a mené à cette extraction, chiffres et doublons
trouvés, est dans `AUDIT-2026-12-30.md`.

## Tests

```bash
node tests/run-tests.js
python3 tests/test_bundle_iframe.py
node tests/simulation/capture.js /tmp/omc-simulation
```

Fixtures synthétiques seulement. Les tests Node couvrent
logique et gestes sur mini DOM. La simulation Chrome émulé
402 par 874 prouve la géométrie des deux palettes, liste,
fiche et chat, captures PNG à l'appui. Elle ne prouve ni le
doigt, ni le clavier iOS, ni le chrome natif Obsidian sur
iPhone : rien n'est déclaré réglé sur iPhone avant la
confirmation au doigt de l’utilisateur.

## License

MIT, see [LICENSE](LICENSE).
