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

- `icones.js` (66 lignes) : une famille d'icônes SVG inline,
  viewBox 24, stroke currentColor, la couleur vient du bouton.
- `filtres.js` (119 lignes) : moteur de filtres à chips,
  multi-choix OU dans une famille, ET entre familles,
  recherche sans accents ni casse par mots. Le compte affiché
  sur un chip égale le compte résultant si on bascule ce chip.
- `chrome-natif.js` (429 lignes) : chrome natif Obsidian 1.16
  en meilleur effort (hideNavigation feature-détecté, deux
  frames, reprises bornées 250, 600, 1200 ms, plafond
  anti-boucle, restauration), chrome d'interface au geste
  complet (tap vide bascule, défilement masque, momentum,
  sélection, panneau fermé au tap dehors), géométrie du haut
  avec planchers Dynamic Island. Aucun contrôle essentiel ne
  dépend du masquage, aucun contrôle essentiel en zone native.
- `composants.js` (517 lignes) : dock onglets pilule verre
  bottom 18, rangée utilitaire Filtres à gauche et pilule Git
  et X à droite bottom 92, panneau filtres chips vers le
  haut, rangées liste pleine largeur, fiche fixe et segmenté
  à pastille glissante, barre d'actions au pouce, en-tête,
  pastilles et badges, garde anti-vol de focus. Contenu en
  options, document en option pour l'iframe comme pour la vue
  directe.
- `chat.js` (416 lignes) : barre chat au pouce pleine largeur
  en bas de fiche, segmenté de destinations ou question,
  garde focus sur le segmenté et la flèche d'envoi, sémantique
  Entrée et double Entrée en mode citation, brouillon conservé
  si l'envoi échoue, anticipation de la hauteur de clavier
  apprise et levée exacte depuis la géométrie du parent,
  composition avec le X natif du clavier par les classes de
  `commun.css`.
- `autocomplete.js` (262 lignes) : autocomplete wikiliens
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
- `commun.css` (617 lignes) : styles `omc-` de tous les
  composants, palette en variables `--omc-*`, deux préréglages
  `data-omc-palette="lectures"` (anthracite, bordeaux,
  turquoise) et `data-omc-palette="cartes"` (anthracite,
  orange, vert forêt), zéro dégradé, titres complets jamais
  tronqués, mouvement et transparence réduits respectés.

Chaque module JS est un IIFE qui définit une constante
globale, avec un export Node gardé pour les tests, séparé par
le marqueur unique `__EXPORTS_PARTAGES__`. Le build d'un
plugin retire le bloc d'export et concatène les modules avant
son interface, dans l'ordre ci-dessus. `commun.css` se
concatène avant les styles propres du plugin, qui peut
redéfinir les variables `--omc-*` ou ses propres classes.

## Comment chaque plugin consomme les modules

Copie vendorée épinglée, jamais d'import runtime :

1. Copier `sync-shared.py` dans `scripts/` du plugin.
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
   Concaténer `commun.css` avant les styles du plugin.
4. Poser la palette : classe `omc` et
   `data-omc-palette` sur la racine de la vue, ou variables
   `--omc-*` redéfinies.
5. Ne jamais éditer `src/shared/` dans le plugin : corriger
   ici, resynchroniser, un plugin à la fois.

État d'adoption au 30 déc. 2026 : Card Maker vendore déjà
`chrome-natif.js`, `icones.js` et `filtres.js` à l'identique,
les nouveaux modules sont prêts à vendorer. L'explorateur de
lectures n'adopte rien encore, adoption différée après
confirmation au doigt de l’utilisateur sur Card Maker, un plugin à
la fois, parce que son interface actuelle est celle qui a été
débuguée et qu'on ne la remplace pas sur simulation.

Patron panneau filtres à garder côté plugin : le panneau
reste ouvert pendant les bascules de chips, la liste derrière
se recalcule, le re-rendu préserve scroll du panneau, scroll
de la liste et focus plus sélection de la recherche. Le
composant rend le panneau, le plugin garde cet état.

## Ce qui reste spécifique à chaque plugin, et pourquoi

- Explorateur de lectures : ses vues (constellations, époques,
  tiers, pipeline, en cours), couvertures et recherche de
  livres, micro-édition des champs du livre, questions
  d'introspection, gabarit HTML et pont iframe. C'est du
  contenu et des vues métier, pas des composants.
- Card Maker : moteur de rendu de la face, formulaire selon
  la forme, diff et approbation, chargeur d'assets du vault,
  vues sets et aperçu. Même raison, métier propre.
- Les deux : vocabulaire des filtres, onglets, labels,
  actions du panneau, destinations du chat, sources de
  l'autocomplete, noms de champs et de sections. Les modules
  reçoivent tout cela en options, rien n'est codé ici.

L'audit qui a mené à cette extraction, chiffres et doublons
trouvés, est dans `AUDIT-2026-12-30.md`.

## Tests

```bash
node tests/run-tests.js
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
