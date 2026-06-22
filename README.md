# Revyu

Revyu est un SaaS premium (multi-tenant) orienté **fidélité & jeux** avec une roue de la fortune, capture de leads, envoi d’un QR code de gain par email, et un back-office de configuration.

## Stack

- Front : React 18, TypeScript, Vite, Tailwind
- Routing : React Router
- Tests : Vitest + Testing Library + JSDOM
- Backend : Supabase (Postgres + RLS + Auth) + Supabase Edge Functions
- API Node : routes Vercel dans `api/` (ex: email gain)

## Démarrage rapide

### Prérequis

- Node.js (version récente)
- Supabase CLI (pour migrations / edge functions)

### Installation

```bash
npm install
```

### Lancer en local

```bash
npm run dev
```

Le projet est accessible sur http://localhost:5173

### Tests

```bash
npm test
```

Couverture :

```bash
npm run coverage
```

## Variables d’environnement

Le projet utilise des variables côté Vite (front) et côté serveur (Vercel / Supabase Functions).

### Front (Vite)

Configurer (local ou Vercel) :

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

### Vercel (API Node dans `api/`)

Variables requises :

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SERVICE_ROLE_KEY` (clé Supabase `service_role`)
- `INTERNAL_FUNCTIONS_SECRET` (optionnel, mais recommandé si utilisé côté Supabase)
- SMTP (Ionos) :
  - `IONOS_SMTP_HOST`
  - `IONOS_SMTP_PORT`
  - `IONOS_SMTP_USER`
  - `IONOS_SMTP_PASSWORD`
  - `IONOS_SMTP_FROM`
- Origine :
  - `APP_ORIGIN` (ex: `https://revyu-new.vercel.app`)

### Supabase Edge Functions

Secrets à configurer dans Supabase (Dashboard > Project Settings > Functions / Secrets, ou via CLI) :

- `SUPABASE_URL`
- `SERVICE_ROLE_KEY` (ou fallback `SUPABASE_SERVICE_ROLE_KEY`)
- `APP_ORIGIN` et/ou `APP_ORIGINS`
- `INTERNAL_FUNCTIONS_SECRET` (si vous utilisez l’appel interne par secret partagé)

Ne jamais mettre de secrets dans le front (pas de `VITE_*` pour les clés serveur).

## Architecture (résumé)

- `src/` : application React (admin + pages premium)
- `public/fortune-wheel.html` : roue publique (PWA / mobile friendly)
- `api/` : endpoints côté Vercel (Node) — ex: `send-gain-email`
- `supabase/migrations/` : schéma Postgres, RLS, grants, RPC
- `supabase/functions/` : Edge Functions Supabase

## Multi-tenant

Les données sont isolées par `org_id` (orgs/memberships/configs/games/players/spins/wins…).
La séparation est assurée par le schéma DB + RLS.

## Edge Functions (principales)

- `log-spin` : persiste un spin, upsert player, crée un win si applicable
- `issue` : émet un token + QR code (URL `redeem`)
- `redeem` : page/flow de récupération du gain via token

## Déploiement Supabase (migrations + functions)

Exemple (à exécuter depuis la racine) :

```bash
supabase db push --project-ref <project-ref>
supabase functions deploy log-spin --project-ref <project-ref>
supabase functions deploy issue --project-ref <project-ref>
supabase functions deploy redeem --project-ref <project-ref>
```

Configurer les secrets Supabase via CLI :

```bash
supabase secrets set \
SERVICE_ROLE_KEY="<service_role>" \
APP_ORIGIN="https://revyu-new.vercel.app" \
APP_ORIGINS="https://revyu-new.vercel.app" \
--project-ref <project-ref>
```

## Dépannage

### `send-gain-email` retourne 401 (issue -> 401)

Cela indique presque toujours un problème d’alignement de secrets :

- `SERVICE_ROLE_KEY` (Vercel) manquante / mauvaise / pas en “Production”
- `SERVICE_ROLE_KEY` (Supabase secrets) manquante / mauvaise
- `INTERNAL_FUNCTIONS_SECRET` différent entre Vercel et Supabase (si utilisé)
- function `issue` pas redéployée après modification

### `log-spin` retourne 500 “Failed to load game”

Le backend n’arrive pas à lire la table `games` :

- clé serveur Supabase invalide côté function (`SERVICE_ROLE_KEY`)
- secrets Supabase non appliqués / function non redéployée

## Licence

Projet privé Revyu (à adapter si vous publiez en open-source).
