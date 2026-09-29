# Revyu — backend Express + MySQL

Voir le README principal pour le démarrage, les variables d'environnement et l'architecture.

```bash
cp .env.example .env
npm install --include=dev
npm run dev        # http://localhost:3001, rechargement automatique
npm run build && npm start
```

- `src/app.ts` : application Express (utilisée en local par `src/server.ts` et sur Vercel par `api/server.ts`)
- `src/lib/schema.ts` : mise à niveau automatique du schéma MySQL au démarrage
- `migrations/001_init.sql` : schéma initial (à importer une fois via phpMyAdmin si la base est vide)
