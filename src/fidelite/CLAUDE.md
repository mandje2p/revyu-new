# Nina Fidélité — consignes de développement

Module de fidélité de Nina (ninaapp.co), servi sous `/fidelite`. Tu travailles **uniquement** sur ce module.

## Périmètre : fichiers que tu peux modifier

| Partie | Fichiers |
| --- | --- |
| Écrans (React) | `src/fidelite/**` |
| Styles (Tailwind CSS v4) | `fidelite-css/globals.css` (compilé dans `public/fidelite/app.css`) |
| Images | `public/fidelite/**` |
| API (Express) | `server/src/routes/fidelite.ts`, `server/src/lib/fidelite/**` |
| Tables | les tables `fidelite_*` dans `server/src/lib/schema.ts` (ajouts seulement) |

**Ne modifie rien d'autre** dans le dépôt (l'app Nina, sa connexion, son abonnement, ses autres routes).
Si une tâche demande de toucher à un autre fichier, arrête-toi et explique ce qu'il faudrait changer :
le propriétaire de Nina s'en charge.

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

Avant de livrer : `npx tsc -p tsconfig.fidelite.json --noEmit`, `npx tsc -p server/tsconfig.json --noEmit`,
`cd server && npx vitest run src/lib/fidelite`, `npm run build`.

## Règles

- Interface en français. Garder les règles métier de `server/src/lib/fidelite/members.ts`
  (code carte, une récompense consomme une carte pleine) et la limite de 1 commerce (`src/fidelite/lib/features.ts`).
- Chaque compte ne voit que ses données : toute nouvelle route privée passe par `session()` de `server/src/routes/fidelite.ts`.
- Aucun secret (clé, mot de passe, certificat) dans le code ni dans la conversation : variables d'environnement Vercel.
- Travailler sur une branche et ouvrir une pull request vers `main` ; ne jamais pousser directement sur `main`.
