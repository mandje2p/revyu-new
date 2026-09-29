# Mission : ajouter la landing page Nina au projet

## Contexte
Tu travailles déjà sur la refonte UI de Nina (branche de refonte). On ajoute maintenant une **landing page publique**, déployée sur le même projet Vercel. Elle reprend exactement le langage visuel de la refonte (bordeaux, crème, sauge, or, Caprasimo + Figtree, cartes arrondies 28px, boutons pilule, flat, sans bordure ni ombre).

La maquette de référence est `Landing Page.dc.html` (avec `support.js` et `_ds/` à côté). Ouvre-la dans un navigateur : c'est la source de vérité pour le layout, les espacements, les couleurs et les animations. Tous les styles sont inline dans le fichier, les données (étapes, fonctionnalités, FAQ, funnel) sont dans la classe `Component` en bas du fichier.

## Où la placer
- Route publique `/` (racine du domaine). Si `/` est déjà occupée par l'app (dashboard ou login), déplace l'app derrière son chemin actuel ou `/app` **sans casser les routes existantes** ; en cas de doute, mets la landing sur `/` et propose-moi le plan avant de toucher au routing.
- La page doit être accessible sans authentification (vérifie le middleware / les guards).
- Rendu statique (SSG) si le framework le permet : pas de dépendance à l'API.
- Travaille sur une branche dédiée `feat/landing`, ouvre une PR, et laisse Vercel générer la preview pour que je valide avant merge.

## Implémentation
- Réécris la maquette en composants du projet (même stack, mêmes conventions que la refonte). Ne copie pas `support.js` ni le format `.dc.html` dans le repo.
- Réutilise les tokens de couleur / polices déjà mis en place pendant la refonte. Palette utilisée :
  - Bordeaux `#7B1F1F` (hover `#691A1A`), crème fond `#F3E7D7`, crème carte `#FBF4EB`, sable `#EBD9C2`, sable piste `#F0E2CF`
  - Sauge `#7a8a5e`, sauge claire `#E1E8D2`, sauge texte `#4A5636`
  - Or étoiles `#D99A2B`, texte `#201e1d`, texte secondaire `#5a4636` / `#6B5F55`
- Sections, dans l'ordre : nav sticky pilule → hero (texte + téléphone avec roue) → Fonctionnement (4 étapes) → Fonctionnalités (bloc actions bordeaux + 4 cartes) → Tableau de bord (funnel) → FAQ (accordéon) → CTA final bordeaux → footer.
- Icônes : Lucide, stroke-width 2.75.
- Responsive : la maquette est en flex-wrap / grid auto-fit ; vérifie 375px, 768px, 1280px. En mobile, la nav doit passer en menu compact (burger ou liens masqués, CTA gardé).

## Animations (à reproduire fidèlement)
Toutes coupées si `prefers-reduced-motion: reduce`.
- Apparition au scroll : `[data-anim]` → fade + translateY(18px), 560ms, décalage 70ms, easing `cubic-bezier(.2,.7,.2,1)` (IntersectionObserver, threshold 0.12, une seule fois).
- Barres du funnel : scaleX 0 → 1, 900ms, départ 300ms + 100ms par barre.
- Roue du téléphone : tourne automatiquement à 900ms, puis à chaque clic sur « Jouer » (1440° + aléatoire, 3400ms, `cubic-bezier(.15,.85,.2,1)`).
- Téléphone flottant (±12px, 4.2s en boucle), pastille sauge qui pulse (scale 1.12, 5s), carte « Nouvel avis Google » qui pop à 1.5s puis flotte.
- CTA principaux : petit « wiggle » toutes les 3.6s ; hover rebond `translateY(-3px) scale(1.04)` en `cubic-bezier(.34,1.56,.64,1)`, active `scale(.96)`.
- Pas de lib d'animation lourde : Web Animations API ou CSS suffisent.

## Liens à brancher
- « Connexion » → page de login existante.
- « Essayer gratuitement » / « Créer mon jeu » → inscription (ou login si pas d'inscription séparée).
- « Demander une démo » et « Écrivez-nous » → `mailto:` à me confirmer (laisse un TODO).
- Footer (Mentions légales, Confidentialité, CGV, Contact) → pages existantes sinon TODO.

## SEO / meta
- `<title>` et meta description en français, Open Graph (image OG : TODO), favicon de l'app, `lang="fr"`.
- Balises sémantiques (`nav`, `main`, `section`, un seul `h1`).

## À ne pas faire
- Ne modifie aucune logique métier, API ou page de l'app.
- Ne change pas les textes de la maquette (ils seront remplacés plus tard par la copy finale ; structure-les pour que ce soit simple, ex. un fichier de contenu).
- Le logo « N » est un placeholder : prévois un composant `Logo` unique pour que je le remplace par le vrai logo.

## Checkpoint
Arrête-toi après le premier déploiement preview Vercel et envoie-moi l'URL + une liste de ce qui reste en TODO.
