---
name: Calquyt
description: Fenêtres flottantes d'un userscript wplace, dessinées comme une boîte de peinture au numéro.
colors:
  ink: "#16130f"
  board: "#ffffff"
  board-sunk: "#f2f1ed"
  muted: "#57524a"
  line: "rgba(22, 19, 15, 0.16)"
  cobalt: "#2348d6"
  label: "#ffd23f"
  label-deep: "#f5c400"
  danger: "#b42318"
  danger-tint: "#fdecea"
  erase: "#deface"
typography:
  figure:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: "22px"
    fontWeight: 800
    lineHeight: 1.4
    letterSpacing: "-0.01em"
    fontFeature: "\"tnum\""
  title:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 800
    lineHeight: 1.4
    letterSpacing: "0.08em"
  heading:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 800
    lineHeight: 1.4
    letterSpacing: "0.06em"
  body:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.4
    fontFeature: "\"tnum\""
  label:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.2
  ascii-logo:
    fontFamily: "ui-monospace, 'Cascadia Mono', Consolas, monospace"
    fontSize: "1.1em"
    lineHeight: 1
    letterSpacing: "0"
rounded:
  bar: "3px"
  control: "4px"
  window: "5px"
  switch: "10px"
  pot-base: "8px"
  pot-lid: "2px"
  pot-paint: "6px"
spacing:
  xs: "4px"
  sm: "6px"
  md: "8px"
  field: "10px"
  lg: "12px"
components:
  window:
    backgroundColor: "{colors.board}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.window}"
    width: "340px"
  window-band:
    backgroundColor: "{colors.cobalt}"
    textColor: "{colors.board}"
    typography: "{typography.title}"
    padding: "6px 8px"
    height: "40px"
  band-percent:
    textColor: "{colors.label}"
    typography: "{typography.label}"
  window-content:
    padding: "12px"
  button:
    backgroundColor: "{colors.board}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "4px 10px"
    height: "30px"
  button-hover:
    backgroundColor: "{colors.board-sunk}"
  button-primary:
    backgroundColor: "{colors.label}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "4px 10px"
    height: "30px"
  button-primary-hover:
    backgroundColor: "{colors.label-deep}"
  button-danger:
    backgroundColor: "{colors.board}"
    textColor: "{colors.danger}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "4px 10px"
    height: "30px"
  button-danger-hover:
    backgroundColor: "{colors.danger-tint}"
  button-lock:
    backgroundColor: "{colors.board}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    height: "30px"
  button-lock-unlocked:
    backgroundColor: "{colors.cobalt}"
    textColor: "{colors.board}"
  button-icon:
    backgroundColor: "{colors.board}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    size: "30px"
  button-icon-band:
    textColor: "{colors.board}"
    size: "28px"
  input:
    backgroundColor: "{colors.board}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "4px 6px"
    height: "30px"
  switch-track:
    backgroundColor: "{colors.board}"
    rounded: "{rounded.switch}"
    width: "36px"
    height: "20px"
  switch-track-on:
    backgroundColor: "{colors.label}"
  progress-bar:
    backgroundColor: "{colors.board-sunk}"
    rounded: "{rounded.bar}"
    height: "14px"
  progress-fill:
    backgroundColor: "{colors.cobalt}"
  paint-pot:
    backgroundColor: "{colors.board}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.pot-base}"
    height: "44px"
  paint-pot-lid:
    backgroundColor: "{colors.ink}"
    rounded: "{rounded.pot-lid}"
    height: "7px"
  paint-pot-paint:
    rounded: "{rounded.pot-paint}"
  paint-pot-erase:
    backgroundColor: "{colors.erase}"
  paint-pot-done:
    backgroundColor: "{colors.board-sunk}"
    textColor: "{colors.muted}"
  status-line:
    backgroundColor: "{colors.board-sunk}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "6px 8px"
  status-line-error:
    backgroundColor: "{colors.danger-tint}"
    textColor: "{colors.danger}"
  calque-move-panel:
    rounded: "{rounded.control}"
    padding: "8px"
---

# Design System: Calquyt

## Overview

**Creative North Star: "La boîte de peinture au numéro"**

Chaque fenêtre Calquyt est un couvercle de boîte de peinture au numéro posé sur la carte : un carton blanc, cerné d'un trait d'encre de 2px, coiffé d'un bandeau cobalt qui porte le nom de la fenêtre en capitales espacées et ses commandes. À l'intérieur, l'information se lit comme une notice de kit : un grand compteur en chiffres tabulaires, une barre d'avancement dessinée au trait, puis une rangée de pots numérotés dont la peinture baisse à mesure que le template se remplit. Les couleurs du template sont les seules couleurs vives autorisées en dehors des teintes du système ; elles vivent dans les pots, pas dans l'interface.

La densité est celle d'un outil qu'on consulte d'un coup d'œil pendant qu'on peint : 340px de large, une seule taille de travail (13px) pour tout le texte, des espacements serrés de 4 à 12px. La hiérarchie se fait par la graisse et par la capitale espacée, jamais par la taille : seul le compteur d'avancement sort du rang. Les traits pointillés jouent le rôle de lignes de découpe entre les zones.

Le système refuse explicitement le verre sombre arrondi que portent les autres scripts wplace (et l'ancien habillage marine et monospace de Blue Marble) : ici la fenêtre est claire, plate, cernée, et se détache de la carte par son contour plus que par son ombre.

**Key Characteristics:**
- Carton blanc, contour d'encre de 2px sur tout ce qui se touche (fenêtre, boutons, champs, pots, barre).
- Un seul bandeau cobalt par fenêtre, qui sert aussi de poignée de déplacement ; repliée, la fenêtre y garde son pourcentage en jaune.
- Jaune étiquette réservé à l'action principale d'une fenêtre et à l'état actif de l'interrupteur Calque.
- Une seule taille de texte, 13px ; la hiérarchie se fait par la graisse et la capitale espacée.
- Pots de peinture numérotés comme signature : le niveau de peinture est la part de la couleur qui reste à poser.
- Lignes de découpe en pointillés de 2px entre les sections.

## Colors

Une palette de kit : encre et carton pour la structure, un cobalt pour l'identité, un jaune d'étiquette pour l'action, un rouge pour l'erreur et la suppression ; les couleurs du template apportent le reste.

### Primary
- **Bleu Cobalt du bandeau** (`cobalt`) : fond du bandeau de chaque fenêtre (texte et icônes en blanc), remplissage de la barre d'avancement, pourcentage d'avancement, liens, anneau de focus clavier, coche des cases à cocher. Il marque aussi l'état « calque mobile » : fond du bouton de verrou déverrouillé et pointillé du panneau de déplacement. C'est la couleur qui dit « ceci est Calquyt » sur la carte.

### Secondary
- **Jaune Étiquette** (`label`) : fond du bouton principal d'une fenêtre (Templates, Créer), piste de l'interrupteur Calque quand le calque est affiché, pourcentage dans le bandeau d'une fenêtre repliée, surlignage de sélection de texte, et anneau de focus à l'intérieur du bandeau (où le cobalt ne se verrait pas).
- **Jaune Étiquette Appuyé** (`label-deep`) : survol du bouton principal uniquement.

### Neutral
- **Encre** (`ink`) : texte, contours de 2px, couvercle des pots, pastille de l'interrupteur, barre de défilement.
- **Carton** (`board`) : fond des fenêtres, des boutons, des champs et des pots.
- **Carton Creusé** (`board-sunk`) : survol des boutons et des cartes, fond de la ligne d'état, pot vide, hachures de la barre d'avancement.
- **Encre Délavée** (`muted`) : texte secondaire (pixels restants sous un pot, notes, ligne de compte, noms des champs du pivot, consigne du panneau de déplacement, texte d'exemple).
- **Trait de Découpe** (`line`) : encre à 16 % d'opacité, réservée aux séparateurs pointillés.
- **Rouge Erreur** (`danger`) : texte de la ligne d'état en erreur, texte et contour du bouton qui supprime (Retirer), contour d'un champ de coordonnées invalide.
- **Rose Erreur** (`danger-tint`) : le fond qui accompagne le Rouge Erreur, derrière la ligne d'état en erreur et au survol d'un bouton de suppression. Jamais seul.

### Couleur de donnée
- **Effacé wplace** (`erase`) : la couleur « gomme » de wplace (identifiant de palette -1), telle que le jeu la stocke dans les templates. Elle n'apparaît qu'en hachures dans le pot « à effacer ». C'est une donnée du jeu, pas une couleur d'interface : aucune autre surface ne l'emploie.

### Named Rules
**The Template Colors Only Rule.** En dehors de l'encre, du carton, du cobalt, du jaune et du rouge d'erreur, les seules couleurs à l'écran sont celles de la palette wplace utilisées par le template (y compris l'Effacé), et elles n'apparaissent que dans la peinture des pots et les pastilles de couleur. Une nouvelle surface n'introduit pas de couleur décorative.

**The One Yellow Rule.** Une fenêtre a au plus un bouton jaune visible à la fois dans une même zone : c'est l'action que le peintre fait le plus. Le pied de la fenêtre principale n'en a qu'un (Templates).

**The Red Means Loss Rule.** Le rouge ne sert qu'à deux choses : dire qu'une action a échoué, et signaler un bouton qui retire quelque chose. Il ne décore rien et ne remplit jamais un bouton : le bouton de suppression reste en contour.

## Typography

**Display Font:** pile système (`system-ui`, avec `-apple-system`, Segoe UI, Roboto, Helvetica Neue, Arial)
**Body Font:** la même pile système
**Label/Mono Font:** aucune police distincte pour l'interface ; les chiffres sont tabulaires (`font-variant-numeric: tabular-nums` sur toute la fenêtre). Une seule exception à chasse fixe : le logo en art ASCII de la fenêtre Crédits.

**Character:** Une seule famille, sobre et native, pour que la fenêtre ait l'air d'un outil du système et non d'une page web. Le caractère vient de la graisse (de 400 à 800), de la capitale espacée des titres et des chiffres tabulaires alignés, pas d'une police d'affichage.

### Hierarchy
- **Figure** (800, 22px, interlettrage -0.01em) : le compteur « posés / total » du bloc d'avancement. Seul texte du système qui n'est pas à 13px.
- **Title** (800, 13px, capitales, interlettrage 0.08em) : nom de la fenêtre dans le bandeau, titres h1 des fenêtres.
- **Heading** (800, 13px, capitales, interlettrage 0.06em) : titres h2 et titres des sections repliables.
- **Body** (400, 13px, interligne 1.4) : corps de texte par défaut des fenêtres, ligne d'état, ligne méta, notes, étiquettes des pots (numéro en 800). Le pourcentage d'avancement et celui du bandeau prennent 800 à cette taille ; le minuteur de charges, les libellés de champ et les h3 prennent 700.
- **Label** (600, 13px, interligne 1.2) : boutons, champs, libellé de l'interrupteur ; la ligne d'état en erreur passe aussi en 600.
- **Logo ASCII** (pile à chasse fixe `ui-monospace`, Cascadia Mono, Consolas ; 1.1em, interligne 1) : uniquement l'art ASCII du logo dans la fenêtre Crédits, où l'alignement des caractères fait le dessin.

### Named Rules
**The Weight Not Size Rule.** Tout le texte est à 13px. Pour monter d'un cran dans la hiérarchie, on monte la graisse (400, 600, 700, 800) puis on passe en capitales espacées pour un titre ; on ne change pas la taille. Seul le compteur d'avancement, à 22px, sort de cette règle.

**The Tabular Figures Rule.** Tout nombre affiché (compteurs, restes, minuteur de charges, coordonnées, pourcentages) utilise les chiffres tabulaires, pour que les valeurs ne dansent pas quand elles changent pendant qu'on peint.

## Layout

Les fenêtres flottent au-dessus d'une carte plein écran, en position fixe, déplaçables par le bandeau. La fenêtre principale a une largeur fixe de 340px parce que la grille des pots est calculée pour elle ; les autres fenêtres en mode fenêtré plafonnent à 340px. Repliée, une fenêtre se réduit à son bandeau (environ 40px de haut) ; la fenêtre principale y affiche alors son pourcentage d'avancement à côté de son nom.

Le contenu a une marge intérieure de 12px. Le rythme vertical est serré : 4, 6, 8, 10 et 12px. 12px sépare les grandes zones (avancement, pots, section repliable, pied) ; 10px sépare les champs d'une section et décolle la ligne d'état. La grille des pots compte 5 colonnes égales (écart 12px en vertical, 8px en horizontal) et défile au-delà de 268px de haut. Le pied de la fenêtre principale est une grille de 3 boutons égaux (Templates, Réglages, Crédits, écart 6px), épinglé en bas de la zone qui défile : il porte la marge du bas, sur fond Carton, sous un trait de 2px en Trait de Découpe. La fenêtre Couleurs n'existe plus : les pots en tiennent lieu.

L'ordre de lecture est fixe : avancement, pots (la couleur qui a le plus de peinture restante d'abord, les couleurs finies à la fin), bouton « Tout masquer / Tout réafficher » (bascule pleine largeur de toutes les couleurs des pots ; « Tout réafficher » seulement quand elles sont toutes masquées), ligne d'état (seulement quand un message est frais), section Calque (choix du template, pivot, actions, panneau de déplacement, ligne de compte), puis le pied avec les actions rares.

Dans la section Calque, le pivot est une rangée : bouton repère carré de 30px, puis quatre champs égaux (écart 6px), surmontés de leurs noms en Encre Délavée alignés sur eux. Les actions forment une grille de deux colonnes (verrou en 1fr, Retirer à sa taille, écart 8px) ; l'ajout d'image prend toute la seconde rangée.

## Elevation & Depth

Le système est plat avec une seule élévation : la fenêtre elle-même. Elle porte une ombre douce en deux couches, teintée d'encre, qui la décolle de la carte ; rien à l'intérieur n'a d'ombre. La profondeur interne se fait par le Carton Creusé (survol, ligne d'état, pot vide) et par les contours d'encre.

### Shadow Vocabulary
- **Ombre de fenêtre** (`box-shadow: 0 12px 28px rgba(22, 19, 15, 0.22), 0 2px 6px rgba(22, 19, 15, 0.12)`) : sur chaque fenêtre, et seulement là.
- **Peinture dans le pot** (`box-shadow: inset 0 2px 0 rgba(22, 19, 15, 0.22), inset 0 0 0 1px rgba(22, 19, 15, 0.14)`) : marque la surface de la peinture dans un pot ; c'est un détail de dessin, pas une élévation.

### Named Rules
**The One Lift Rule.** Seule la fenêtre flotte. Boutons, cartes, pots et champs restent posés sur le carton : leur relief vient du contour d'encre, pas d'une ombre.

## Shapes

Des angles à peine adoucis, jamais de pilule sauf pour l'interrupteur. La fenêtre a un rayon de 5px, les boutons, les champs, la ligne d'état et le panneau de déplacement 4px, la barre d'avancement 3px. La piste de l'interrupteur est arrondie à 10px avec une pastille ronde.

Le pot est la seule forme dessinée, et ses rayons n'appartiennent qu'à lui : un bocal au rayon asymétrique (3px en haut, `pot-base` en bas), surmonté d'un couvercle d'encre plein, centré, de 7px de haut, arrondi en haut seulement (`pot-lid`), et une peinture dont le fond épouse le bocal (`pot-paint`). Ces trois rayons ne servent à aucun autre composant.

Tout ce qui se touche ou qui contient une donnée est cerné d'un trait d'encre plein de 2px ; les séparateurs sont des traits pointillés de 2px en Trait de Découpe. Le seul pointillé coloré est le cobalt du panneau de déplacement, qui délimite un mode et non une section. Les icônes sont des SVG 16×16 au trait de 1.75, bouts et angles arrondis, dessinés dans la couleur du texte (`icons.js`).

## Components

### Buttons
Des boutons de kit : nets, cernés, qui s'enfoncent d'un pixel quand on appuie.
- **Shape :** angles légèrement adoucis (4px), contour d'encre de 2px, hauteur minimale 30px.
- **Par défaut :** fond Carton, texte Encre, 13px en graisse 600, marge 4px 10px.
- **Principal :** fond Jaune Étiquette, même forme ; survol en Jaune Étiquette Appuyé.
- **Suppression :** fond Carton, texte et contour Rouge Erreur ; survol en Rose Erreur. Désactivé tant qu'il n'y a rien à retirer.
- **Survol / Appui / Focus :** survol en Carton Creusé (transition 0.15s), appui par une translation de 1px vers le bas, focus clavier par un anneau cobalt de 2px décalé de 2px.
- **Désactivé :** opacité 0.45, curseur interdit, pas d'enfoncement.
- **Bouton icône :** carré de 30px, icône de 16px, mêmes contours. Dans le bandeau : 28px, sans fond ni contour, icône blanche, survol en blanc à 16 %, focus en anneau jaune.

### Verrou du calque
Un bouton à bascule (`aria-pressed`) avec icône de cadenas et libellé, écart 6px. Verrouillé : bouton par défaut, carton et encre. Déverrouillé : fond cobalt plein, texte et icône blancs, pour dire que le calque bouge au clic sur la carte et aux flèches.

### Bandeau de fenêtre (Navigation)
- **Style :** bande cobalt pleine largeur, au moins 40px de haut, marge 6px 8px, séparée du contenu par un trait d'encre de 2px (masqué quand la fenêtre est repliée). Curseur de saisie-main : c'est la poignée de déplacement.
- **Contenu :** chevron de repli (tourne de -90° quand la fenêtre est repliée), nom de la fenêtre en Title (13px, 800, capitales, 0.08em) blanc, puis les commandes à droite. Chaque fenêtre porte son nom dans le bandeau, jamais en titre dans le contenu (le `h1` du contenu est réservé aux lecteurs d'écran). Une donnée vivante peut suivre le nom en Jaune Étiquette, alignée sur la ligne de base à 8px, et c'est elle qui s'efface en premier quand la place manque.
- **Pourcentage replié :** fenêtre principale repliée seulement, le pourcentage d'avancement suit le nom, aligné sur la ligne de base à 8px, en 800 et en Jaune Étiquette. Il disparaît dès que la fenêtre est dépliée (le bloc d'avancement le montre).

### Interrupteur Calque
Le seul interrupteur du système, logé dans le bandeau de la fenêtre principale. Libellé « Calque » blanc en 13px/600, piste de 36×20px cernée d'encre, pastille d'encre de 12px. Éteint : piste blanche, pastille à gauche. Allumé : piste Jaune Étiquette, pastille glissée de 16px vers la droite (0.2s, courbe de sortie). Rôle ARIA `switch` avec `aria-checked`.

### Bloc d'avancement
Le compteur « posés / total » en Figure (22px, 800) à gauche, le pourcentage en cobalt 13px/800 à droite, alignés sur la ligne de base. Dessous, une barre de 14px cernée d'encre dont le fond est hachuré à -45° (Carton / Carton Creusé, pas de 4px) et le remplissage cobalt plein (transition de largeur 0.6s). Puis une ligne méta en 13px Encre Délavée : pixels à poser à gauche, charges et minuteur (en Encre, graisse 700) à droite. Une note facultative signale les tuiles pas encore vues. Le bloc se ferme par un trait de découpe.

### Pots de peinture (composant signature)
Un pot par couleur du template, dans une grille de 5 colonnes.
- **Bocal :** 44px de haut, fond Carton, contour d'encre de 2px, rayon 3px en haut et `pot-base` en bas, couvercle d'encre au-dessus (`pot-lid`).
- **Peinture :** remplit le bocal par le bas à hauteur de la part de la couleur qui reste à poser (`--bm-pot-level`), dans la couleur exacte de la palette (`--bm-pot-color`), fond arrondi en `pot-paint` ; au moins 4px tant qu'il reste un pixel. La hauteur change en 0.6s.
- **Étiquette :** numéro de couleur `#NN` en 13px/800, reste en Encre Délavée dessous, interligne 1.25.
- **Fini :** bocal en Carton Creusé, contour et couvercle en encre à 45 %, numéro barré, reste remplacé par « fini ». Les pots finis passent en fin de grille.
- **À effacer :** étiquette « Eff. », peinture remplacée par des hachures à 45° Effacé wplace / Carton (pas de 3px).
- **Interrupteur de couleur :** le pot entier est un bouton (`aria-pressed`) qui masque ou réaffiche sa couleur sur le calque. Sans fond ni contour, rayon 4px, survol en Carton Creusé. Masqué : peinture à 25 % d'opacité, œil barré d'encre (18px) au centre du bocal, reste en italique. Le nom français de la couleur et le détail « posés / total » sont dans l'infobulle.

### Sections repliables
Un `details` séparé du reste par un trait de découpe (10px au-dessus), titre en Heading (13px, 800, capitales, 0.06em) précédé d'un chevron dessiné au trait (2px) qui pivote de -45° à 45° à l'ouverture. La section Calque range ce qui n'est pas utile pendant qu'on peint ; elle s'ouvre d'elle-même tant qu'aucun calque n'est actif.

### Champs de la section Calque
- **Champ :** libellé en 13px/700 au-dessus (4px d'écart), puis la liste ou la rangée de saisie ; liste déroulante pleine largeur.
- **Pivot :** bouton repère, puis quatre champs de coordonnées égaux, leurs noms en Encre Délavée au-dessus.
- **Panneau de déplacement :** visible seulement quand le calque est déverrouillé. Cadre pointillé cobalt de 2px, rayon 4px, marge 8px ; à gauche une croix de quatre boutons icône (haut au centre, gauche-bas-droite dessous, écart 4px), à droite une consigne en Encre Délavée.

### Inputs / Fields
- **Style :** fond Carton, contour d'encre de 2px, rayon 4px, hauteur minimale 30px, 13px. Les champs de coordonnées n'ont pas de flèches d'incrément.
- **Focus :** anneau cobalt de 2px décalé de 2px.
- **Erreur :** contour Rouge Erreur sur un champ de coordonnées invalide déjà rempli.
- **Cases à cocher :** 16px, coche cobalt, libellé 13px à 8px.

### Ligne d'état
Un paragraphe (`role="status"`), fond Carton Creusé sans contour, rayon 4px, marge 6px 8px, 13px. Il n'existe à l'écran que tant qu'un message est frais : une confirmation s'efface après quelques secondes et la ligne disparaît. Une erreur reste jusqu'au message suivant, en Rouge Erreur graisse 600 sur Rose Erreur. C'est la voix de Calquyt.

### Cards / Containers
Les cartes de template (fenêtre Templates) reprennent la grammaire du bouton : fond Carton, contour d'encre de 2px, rayon 4px, marge intérieure 8px, survol et focus interne en Carton Creusé. L'image du template est une case de 44px cernée d'encre, sur Carton Creusé, avec l'icône image en attendant de vraies vignettes. Les groupes d'options (`fieldset`) sont cernés d'un pointillé de 2px en Trait de Découpe, rayon 4px, légende en Heading.

### État du stockage (fenêtre Templates)
Un mot d'état, jamais une couleur seule : « bon » en cobalt, « à mettre à jour » en Encre sur Jaune Étiquette, « obsolète » ou « illisible » en Rouge Erreur sur Rose Erreur (marge 0 4px, rayon 3px).

## Do's and Don'ts

### Do:
- **Do** cerner d'un trait d'encre de 2px (`#16130f`) tout élément interactif ou porteur de donnée : fenêtre, bouton, champ, pot, barre, carte.
- **Do** donner à chaque nouvelle fenêtre son bandeau cobalt avec le nom en capitales espacées et les commandes, et faire du bandeau la poignée de déplacement.
- **Do** réserver le Jaune Étiquette à l'action principale d'une fenêtre et à l'état « allumé ».
- **Do** écrire tout le texte à 13px et monter dans la hiérarchie par la graisse (600, 700, 800) puis par la capitale espacée.
- **Do** afficher tous les nombres en chiffres tabulaires et avec le séparateur de milliers français.
- **Do** séparer les zones par un trait pointillé de 2px en Trait de Découpe plutôt que par un fond ou une ombre.
- **Do** donner un anneau de focus visible à tout élément interactif : cobalt sur le carton, jaune dans le bandeau.
- **Do** n'afficher la ligne d'état que quand elle a quelque chose de frais à dire ; une erreur y reste jusqu'au message suivant.

### Don't:
- **Don't** revenir au verre sombre arrondi des autres scripts wplace, ni à l'habillage marine et monospace de Blue Marble.
- **Don't** ajouter de couleur décorative : en dehors des tokens, seules les couleurs de la palette du template ont droit de cité.
- **Don't** utiliser l'Effacé wplace (`#deface`) ailleurs que dans le pot « à effacer » : c'est une donnée du jeu, pas une couleur d'interface.
- **Don't** mettre d'ombre à l'intérieur d'une fenêtre ; seule la fenêtre flotte.
- **Don't** mettre deux boutons jaunes côte à côte.
- **Don't** introduire une deuxième taille de texte : en dehors du compteur d'avancement, tout est à 13px.
- **Don't** utiliser de police d'affichage ni de police à chasse fixe pour l'interface ; la chasse fixe n'existe que pour le logo ASCII des Crédits.
- **Don't** réutiliser les rayons du pot (`pot-base`, `pot-lid`, `pot-paint`) pour un autre composant.
- **Don't** élargir la fenêtre principale au-delà de 340px : la grille des pots et la carte en dépendent.
