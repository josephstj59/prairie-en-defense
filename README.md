# Prairie en Défense

Tower defense 3D low-poly et cosy, écrit en HTML, CSS et JavaScript avec Three.js (chargé par CDN).

## Lancer le jeu

Servez le dossier avec un petit serveur HTTP, puis ouvrez la page :

```bash
python3 -m http.server 8000
```

Puis ouvrir <http://localhost:8000>.

Ne pas ouvrir `index.html` par un double-clic : les modules JavaScript ne fonctionnent pas en `file://`.

## Le jeu

- Huit tours : ruche, étal de marché, tour de guet, moulin à vent, four à pain, baril de givre, poste sur pilotis et feu de camp.
- Cinq ennemis : poule, renard, ours, sapeur et corbeau volant.
- Pas de chemin fixe : les barrières forment un labyrinthe qui allonge la route. Le jeu interdit de bloquer totalement le passage.
- Quatre niveaux enchaînés, or, vies, pause, vitesse ×2 et commandes souris ou tactiles.
- Chrono de 2 heures, conservé entre deux ouvertures. Finir les 4 niveaux avant la fin déclenche la question « Voulez-vous être remboursé ? ».

## Fichiers

- `index.html` — page et interface en français.
- `style.css` — habillage médiéval et mise en page.
- `game.js` — logique du jeu, rendu 3D et commentaires en français.
