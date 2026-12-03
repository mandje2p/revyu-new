# Pastille « ★ Avis | 🎁 Fidélité » — à ajouter côté Nina

Côté Fidélité, c'est déjà en place : une pastille en haut du tableau de bord, « ★ Avis » (Nina) en **bordeaux** (#7b1f1f) et
« 🎁 Fidélité » en **prune** (#5b2a4e). Cliquer sur « Avis » fait grandir un cercle bordeaux, puis ouvre
`/dashboard?depuis=fidelite`. En arrivant depuis Nina, Fidélité joue l'animation inverse.

Pour que ça marche dans les deux sens, le propriétaire de Nina copie `NinaSpaceSwitch.tsx` dans l'app Nina, puis :

1. `<NinaSpaceSwitch />` dans l'en-tête de Nina, au même endroit que dans Fidélité (en haut à gauche sur ordinateur,
   centrée sous la barre sur téléphone). Elle remplace le lien actuel vers Fidélité.
2. `<NinaSpaceArrival />` une fois dans la mise en page de Nina : animation d'arrivée quand on revient de Fidélité.

Rien d'autre à changer : pas de dépendance, pas de route, pas de variable.
