# Calquyt

Calque de template pour [wplace.live](https://wplace.live), en userscript. Fork de [Blue Marble](https://github.com/SwingTheVine/Wplace-BlueMarble) par SwingTheVine (MPL-2.0).

## Installation

Avec [Tampermonkey](https://www.tampermonkey.net/) : **[installer Calquyt](https://breakfasttt.github.io/wplace-helper/Calquyt.user.js)** (page d'accueil : <https://breakfasttt.github.io/wplace-helper/>).

Chaque push sur `main` recompile et republie le script (version `majeur.mineur.<numéro de run>`). Tampermonkey récupère la mise à jour à sa prochaine vérification.

## Différences avec Blue Marble

- Le pick color de wplace renvoie la couleur du template sous le curseur (au lieu d'une couleur au hasard). Avec la pipette instantanée (clic molette), ça fait un pinceau assisté sans aucun clic synthétique.
- Croix « + » de la couleur du template sur les pixels à remplir ; carré pour les pixels déjà justes.
- Anneaux de ciblage quand il reste 30 pixels ou moins sur une tuile.
- Calcul plus léger (tuile lue à 1x) et cache des tuiles rendues.
- Pas de télémétrie.

## Développement

```bash
npm ci
npm run build   # produit dist/Calquyt-Standalone.user.js (le seul à installer à la main)
```

Ne jamais simuler de clic ou d'événement dans la page : l'anti-triche de wplace signale les événements non « trusted ».
