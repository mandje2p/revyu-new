# Nina Fidélité — consignes de développement

Module de fidélité de Nina (ninaapp.co), servi sous `/fidelite`. Tu as accès à **tout le projet** :
la Fidélité et l'app Nina (avis Google, connexion, abonnement, autres routes, serveur).

## Où sont les choses

| Partie | Fichiers |
| --- | --- |
| Fidélité : écrans (React) | `src/fidelite/**` |
| Fidélité : styles (Tailwind CSS v4) | `fidelite-css/globals.css` (compilé dans `public/fidelite/app.css`) |
| Fidélité : API (Express) | `server/src/routes/fidelite.ts`, `server/src/lib/fidelite/**` |
| Nina : app (React, Tailwind v3) | `src/` hors `src/fidelite/` (pages, composants, mise en page) |
| Nina : serveur (Express + MySQL) | `server/src/` (routes, tâches planifiées, schéma `server/src/lib/schema.ts`) |

Prudence sur la connexion, l'abonnement Stripe et le schéma de la base : ce sont des parties sensibles,
une erreur bloque tous les clients. Les tables existantes ne se modifient qu'en ajoutant (pas de suppression).

## Comment c'est construit

- Projet d'origine en Next.js, porté dans l'app Vite de Nina comme une **seconde page** : `fidelite.html` → `src/fidelite/main.tsx`
  (routeur React Router sous `/fidelite`, mêmes adresses : `/dashboard`, `/scanner`, `/rejoindre/<passId>`…).
- Imports : `@/…` = `src/fidelite/…`. `next/link`, `next/navigation` et `next/image` sont de petits équivalents
  dans `src/fidelite/shims/` (pas de Next.js ici). React 18.
- Styles : Tailwind CSS **v4** à part de Nina (qui est en v3) ; pas de `@apply` ni de classes Tailwind v3 de Nina ici.
- Données : un document JSON par compte Nina (table `fidelite_docs`), chargé et enregistré par
  `src/fidelite/components/sites/dashboard/store.tsx` via `/api/fidelite/data` (révision + 409 en cas de conflit).
  Les écrans passent toujours par `useDashboard()`.
- Connexion : la session Nina (jeton `authToken` dans le navigateur, envoyé par `src/fidelite/lib/api.ts`).
  Essai expiré → 402 et écran « Version d'essai expirée ».
- Pages publiques (sans connexion) : `/rejoindre/<passId>` et `/api/fidelite/public/*`.
- Apple Wallet : `server/src/lib/fidelite/wallet.ts`, certificat dans les variables `APPLE_*` (jamais de fichier).

## Lancer et vérifier

```bash
npm install && (cd server && npm install)
npm run build:fidelite-css            # une fois, puis `npm --prefix fidelite-css run watch` pendant le dev
cd server && npm run dev              # API sur :3001 (MySQL : voir server/.env.example)
npm run dev                           # http://localhost:5173/fidelite/dashboard (se connecter d'abord sur /login)
```

Avant de livrer : `npx tsc -p tsconfig.fidelite.json --noEmit`, `npx tsc -p tsconfig.app.json --noEmit`,
`npx tsc -p server/tsconfig.json --noEmit`, `npx vitest run`, `cd server && npx vitest run`, `npm run build`.

## Règles

- Interface en français. Garder les règles métier de `server/src/lib/fidelite/members.ts`
  (code carte, une récompense consomme une carte pleine) et la limite de 1 commerce (`src/fidelite/lib/features.ts`).
- Chaque compte ne voit que ses données : toute nouvelle route privée passe par `session()` de `server/src/routes/fidelite.ts`.
- Aucun secret (clé, mot de passe, certificat) dans le code ni dans la conversation : variables d'environnement Vercel.
- Travailler sur une branche `fidelite/…` (Fidélité) ou `nina/…` (reste de l'app) : dès qu'elle est envoyée et que les
  vérifications passent (types, tests, build), elle est fusionnée dans `main` et mise en ligne automatiquement.
  Ne jamais pousser directement sur `main`.
