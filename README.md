# Revyu

Revyu est un SaaS (multi-tenant) orienté **fidélité & jeux** : roue de la fortune, capture de leads, envoi d'un QR code de gain par email, validation en caisse et back-office de configuration.

## Stack

- Front : React 18, TypeScript, Vite, Tailwind, React Router
- Backend : Express (`server/`) + MySQL (Hostinger)
- Déploiement : Vercel — le front est servi en statique, toutes les routes `/api/*` sont réécrites vers `api/server.ts`, qui exécute le backend Express
- Paiement : Stripe (Checkout, portail client, webhook)
- Emails : SMTP (IONOS)
- Tests : Vitest + Testing Library + JSDOM

## Démarrage en local

Deux terminaux :

```bash
# 1. Backend (http://localhost:3001)
cd server
cp .env.example .env   # puis renseigner MySQL, JWT, SMTP, Stripe…
npm install --include=dev
npm run dev

# 2. Frontend (http://localhost:5173)
cp .env.example .env.local   # VITE_API_URL=http://localhost:3001
npm install --include=dev
npm run dev
```

Au démarrage, le backend vérifie la connexion MySQL (`✅ MySQL connected`) et crée les tables / colonnes manquantes (`server/src/lib/schema.ts`). Le schéma initial est dans `server/migrations/001_init.sql`.

Santé : `GET /api/health` → `{"status":"ok","db":"connected"}`.

## Variables d'environnement

Toutes les variables serveur sont décrites dans `server/.env.example`. En local elles vont dans `server/.env` ; sur Vercel dans *Settings → Environment Variables*.

| Variable | Rôle |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Connexion MySQL |
| `JWT_SECRET` | Signature des sessions |
| `APP_ORIGIN`, `APP_ORIGINS`, `CORS_ORIGINS` | Domaines de l'appli (liens des emails, retours Stripe, CORS) |
| `IONOS_SMTP_HOST`, `IONOS_SMTP_PORT`, `IONOS_SMTP_USER`, `IONOS_SMTP_PASSWORD`, `IONOS_SMTP_FROM` | Emails de gain (l'expéditeur doit être la boîte authentifiée) |
| `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID_MONTHLY`, `STRIPE_PRICE_ID_YEARLY`, `STRIPE_WEBHOOK_SECRET` | Paiement |
| `GOOGLE_PLACES_API_KEY` | Recherche d'établissement Google |
| `SENDWO_API_KEY`, `SENDWO_PHONE_NUMBER_ID`, `SENDWO_TEMPLATE_ID_GAIN` | Envoi WhatsApp via Sendwo (clé API, identifiant du numéro, identifiant numérique du template `nina_livraison_gain_v3`) |
| `SENDWO_BASE_URL`, `SENDWO_DEFAULT_COUNTRY_CODE` | Facultatifs : URL de l'API (défaut `https://bot.sendwo.com`), indicatif des numéros nationaux (défaut `33`) |
| `NODEJS_HELPERS=0` | **Vercel uniquement** : laisse Express lire le corps brut (signature du webhook Stripe) |

Front : `VITE_API_URL` (inutile en production : le backend est servi sur le même domaine).

## WhatsApp (Sendwo)

Depuis la page Utilisateurs, le bouton WhatsApp renvoie à un contact le message de livraison de son gain (template approuvé `nina_livraison_gain_v3`, catégorie Utility, facturé par Meta à chaque message). Le même template sert à l'envoi automatique au tirage pour les comptes Pro qui ont choisi WhatsApp. Il n'apparaît que si le serveur est configuré (`GET /api/whatsapp/config`).

- Le serveur (`server/src/lib/sendwo.ts`, `server/src/routes/whatsapp.ts`) est seul à connaître la clé Sendwo ; l'envoi exige une session valide, le rôle owner/admin de l'organisation du contact et le **consentement WhatsApp** du contact (`players.whatsapp_consent_at`).
- Le consentement vient de la case à cocher facultative de la roue ; il n'est modifiable que côté serveur (colonne protégée dans `/api/db`) et se perd si le joueur revient avec un autre numéro sans recocher la case.
- Le template a 4 variables, envoyées dans cet ordre sous `templateVariable-<nom>-<rang>` : `prenom`, `commerce`, `gain`, `lien` (le lien `/redeem?token=…&view=1` affiche le QR code sans consommer le bon). Noms et rangs confirmés avec l'endpoint généré par la console Sendwo.
- Numéro : bot « Mandjé » (+33 6 59 40 45 14, `phone_number_id` 1016242828233520), template `nina_livraison_gain_v3` : ID Sendwo 463290. Il doit utiliser des variables **numérotées** (`{{1}}`…`{{4}}`) et être associé dans Sendwo (Message Templates → Map Variables) à des variables personnalisées nommées `prenom`, `commerce`, `gain`, `lien`, dans cet ordre. Avec des variables nommées, Meta refuse l'envoi (« Parameter name is missing or empty »).
- Chaque envoi est journalisé dans `whatsapp_messages` ; un second envoi du même template au même contact est bloqué pendant 60 s.
- Tests : `npx vitest run server/src src/pages/Users.whatsapp.test.tsx` (l'appel Sendwo est simulé, aucun message réel).

## Architecture

- `src/lib/dbClient.ts` : client de données du front (`db.from("games").select().eq()`, `db.rpc()`, `db.auth`) — il appelle `POST /api/db/query` et `/api/db/rpc/:fn`, qui n'exposent que les données de l'organisation de l'utilisateur connecté.
- `server/src/routes/` :
  - `auth.ts` : inscription, connexion, mise à jour email / mot de passe (JWT)
  - `db.ts` : accès générique borné par organisation
  - `play.ts` : jeu public (`/api/log-spin`, `/api/send-gain-email`, `/api/functions/redeem`, `/api/games/public/:id`)
  - `billing.ts`, `stripe.ts` : essai Bronze, Stripe Checkout / portail / webhook
- `public/fortune-wheel.html` : la roue jouée par les clients (servie via `/play?gameId=…`)

## Stripe en local

```bash
stripe listen --forward-to localhost:3001/api/stripe-webhook \
  --events checkout.session.completed,checkout.session.async_payment_failed,customer.subscription.created,customer.subscription.updated,customer.subscription.deleted,invoice.payment_succeeded,invoice.payment_failed
```

Copier le `whsec_…` affiché dans `STRIPE_WEBHOOK_SECRET`. En production, créer le webhook dans le dashboard Stripe vers `https://<domaine>/api/stripe-webhook`.

## Tests

```bash
npm test
```
