# Refonte graphique de Nina (espace établissement)

## Contexte
L'application existe déjà et fonctionne. **Ne touche ni à la logique métier, ni aux appels API, ni aux routes, ni aux données.** Cette mission est une **refonte purement visuelle** (UI/UX) de toutes les pages de l'espace établissement, plus la page de connexion.

La maquette de référence est `Nina Redesign.dc.html`. Ouvre-la dans un navigateur : elle est cliquable, la sidebar permet de naviguer entre tous les écrans. Le paramètre `startScreen` (ou le bouton « Se déconnecter ») affiche la page de connexion. Reproduis fidèlement ce rendu dans le code existant, en réutilisant les composants de l'app quand c'est possible.

**Garde le logo existant (la fille + le wordmark « Nina »).** Dans la maquette, il est remplacé par un visuel provisoire (cercle « N » dans la sidebar, cadre en pointillés sur la page de connexion). Utilise le vrai fichier de logo de l'app à ces emplacements.

## Principes de la refonte
- **Flat** : plus de bordures bordeaux autour des cartes, pas d'ombres, pas de dégradés. On distingue les surfaces par des aplats de couleur.
- **Uniforme** : les mêmes rayons, espacements, tailles de texte et styles de boutons sur toutes les pages.
- **En-tête de page** : le gros bandeau bordeaux est supprimé. À la place : un petit libellé bordeaux (section), un titre en Caprasimo de 42 px, un sous-titre gris, et les actions de la page alignées à droite.
- **Animations d'apparition** : à chaque changement de page, les blocs apparaissent l'un après l'autre (fondu + translateY de 14 px vers 0, 480 ms, décalage de 50 ms entre blocs, easing `cubic-bezier(.2,.7,.2,1)`). Les barres de progression se remplissent (scaleX de 0 à 1, 800 ms). La modale apparaît avec un léger scale (0,97 → 1). Respecte `prefers-reduced-motion`.

## Design tokens
| Rôle | Valeur |
|---|---|
| Fond de page | `#F3E7D7` |
| Carte (surface) | `#FBF4EB` |
| Surface imbriquée, champ, ligne de liste | `#F3E7D7` |
| Surface sable (encarts, boutons secondaires) | `#EBD9C2` (survol `#E3CCB0`) |
| Piste / segmented control | `#F0E2CF` |
| Primaire bordeaux | `#7B1F1F` (survol `#691A1A`, texte foncé `#5F1717`) |
| Teinte bordeaux (alerte légère) | `#F6E4DF` |
| Texte | `#201e1d` · secondaire `#6B5F55` |
| Succès (sauge) | fond `#E1E8D2`, texte `#4A5636`, plein `#7a8a5e` |
| Premium (or) | fond `#E8C98F`, texte `#5F1717` · étoiles `#D99A2B` |
| Bordure en pointillés (« Ajouter… ») | `2px dashed #DDC6A8` |

- **Typographie** : Caprasimo (400) pour les titres et les grands chiffres. Figtree (400/600/700/800) pour le reste. Import Google Fonts.
- **Rayons** : cartes 28 px · lignes de liste et encarts 20–22 px · boutons, champs, tags et selects en pilule (999 px) · modale 32 px.
- **Espacements** : 16 px entre les cartes, 28 px de padding dans les cartes, 8 px entre les lignes d'une liste.
- **Boutons** (hauteur 44 px, pilule, Figtree 14 px/700) : primaire bordeaux sur crème · secondaire sable sur bordeaux · bouton icône rond de 38 px, transparent, qui se remplit de crème au survol.
- **Icônes** : Lucide, trait 2,5–2,75.
- **Focus clavier** : `outline 2px solid #7B1F1F`, offset 2 px.

## Sidebar (à garder telle quelle dans la maquette)
- Aplat bordeaux, marge de 16 px, rayon 28 px, sticky, défile si l'écran est trop petit (`flex: none` sur les enfants).
- Élément actif : pilule crème avec texte bordeaux. Survol : voile blanc à 7 %.
- Le groupe « Performance » se replie, avec des sous-éléments indentés et un trait vertical à gauche.
- Bas de la sidebar : carte utilisateur (avatar, e-mail, tag PREMIUM) et **icône engrenage (Lucide `settings`) qui ouvre Paramètres du compte**. En dessous : le sélecteur de langue et le bouton de déconnexion.

## Pages
1. **Connexion** : deux colonnes. À gauche, aplat bordeaux avec le logo existant et une accroche en Caprasimo. À droite, sur crème : titre « Connectez-vous », lien « Créer un compte », champs e-mail et mot de passe en pilule (œil pour afficher le mot de passe), case « Rester connecté » personnalisée, lien « Mot de passe oublié ? », bouton « Se connecter », séparateur « ou », bouton « Continuer avec Google ».
2. **Tableau de bord** : 4 KPI (le premier, Participants, en aplat bordeaux), une carte « Parcours client » avec des barres horizontales (contacts, parties, gains, cadeaux), et « Actions rapides » en **liste cliquable** à la place de l'ancien carrousel.
3. **Performance / Vue d'ensemble** : 4 KPI et une grille de plateformes (tag « Actif » vert sauge, ou bouton « Activer »).
4. **Actions à réaliser** : liste numérotée qu'on peut réordonner (poignée), avec un compteur « x / 3 » et un encart « Ce que vit votre client ».
   - **Nouveau : une modale « Ajouter une action »** : choix de la plateforme parmi celles pas encore utilisées, URL cible préremplie depuis Entreprise (sinon un message invite à la saisir), boutons Annuler / Ajouter. Elle se ferme avec Échap ou un clic sur le fond.
   - À 3 actions, le bouton est désactivé et un message de limite s'affiche. **Corriger le bug d'affichage de `{max}`** dans ce message.
5. **Jeu & personnalisation** : aperçu de la roue qui reflète les gains en direct, bouton « Faire tourner », segmented control pour le type de jeu (**« Carte à gratter » désactivée, avec une étiquette « Bientôt »**), gestion du logo. **Pas de choix de couleur pour la roue.**
6. **Gains & conditions** : barre empilée de la répartition des probabilités, avec un badge Total (vert à 100 %, rouge sinon). Lignes de gain éditables et « Ajouter un gain » en pointillés. Carte « Jeu 100 % gagnant » avec interrupteur et champ « Probabilité Perdu ».
7. **Aperçu & test** : bandeau « Votre jeu est prêt », lien du jeu avec bouton Copier (retour « Copié »), QR code avec téléchargement PNG/PDF, maquette téléphone et bouton « Tester mon jeu ».
8. **Avis & réputation** : bloc note (5.0, étoiles, nombre d'avis), liste des avis (avatar avec initiale, nom, étoiles, date, texte), encart sticky « Réponse automatique · Bientôt disponible ». Les boutons « Ouvrir Business » et « Synchroniser » sont dans l'en-tête.
9. **Utilisateurs** : 3 KPI, barre de recherche en pilule et 2 selects en pilule. Tableau en lignes arrondies : Nom + date d'inscription, Contact (e-mail + téléphone groupés), Dernier gain + date, Statut (tag « Récupéré » + date), Supprimer. Afficher un état vide quand aucun résultat. Boutons « Actualiser » et « Exporter CSV » dans l'en-tête.
10. **Entreprise** : **moins de défilement**. Identité (4 champs en grille) et Réputation Google côte à côte, puis Réseaux sociaux en grille de 4 champs compacts avec un rond de plateforme et un compteur « x connecté(s) ». Mode lecture/édition via « Modifier » → « Enregistrer / Annuler ».
11. **FAQ & tutoriels** : segmented control « FAQ / Tutoriels vidéo ». Accordéon (une seule question ouverte à la fois, ouverture animée via `grid-template-rows`). Grille de cartes vidéo. **Garder les vraies réponses existantes** : celles de la maquette sont provisoires.
12. **Paramètres du compte** : tags « Plan Premium annuel » et « Abonnement actif » au-dessus du titre. Carte Profil (avatar, Téléverser/Retirer, nom complet, e-mail en lecture seule, changement d'adresse e-mail). À droite : carte Abonnement Stripe en aplat bordeaux avec « Gérer l'abonnement », et carte Mot de passe.

## Contenus
Les sous-titres « techniques » ont été reformulés dans la maquette (par exemple « sans perdre la persistance locale ni la synchro temps réel »). Reprends les textes de la maquette. Les données affichées doivent rester celles de l'API.

## Livrable attendu
Applique la refonte page par page, sans régression fonctionnelle. Factorise les éléments répétés en composants partagés : `PageHeader`, `Card`, `Button`, `Pill/Tag`, `Field`, `ListRow`, `SegmentedControl`, `Toggle`, `Modal`, `EmptyState`, et un hook `useStaggeredReveal`.
