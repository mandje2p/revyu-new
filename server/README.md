# Revyu Backend - Express + MySQL

Migration from Supabase to self-hosted MySQL backend.

## Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Create .env file**
   ```bash
   cp .env.example .env
   # Edit .env with your MySQL credentials
   ```

3. **Setup MySQL Database**
   ```bash
   # Connect to MySQL and run the schema
   mysql -h srv1585.hstgr.io -u u443176900_nina -p u443176900_nina < migrations/001_init.sql
   ```

4. **Build & Start**
   ```bash
   npm run build
   npm start
   ```

   Or for development with hot reload:
   ```bash
   npm run dev
   ```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user

### Games (requires auth except public endpoint)
- `GET /api/games/public/:gameId` - Get public game payload (for game links)
- `GET /api/games` - List user's games
- `POST /api/games` - Create new game
- `GET /api/games/:id` - Get single game with config and prizes
- `DELETE /api/games/:id` - Delete game (owner only)

### Configs (requires auth)
- `POST /api/games/:gameId/config` - Save game config (creates new version)
- `GET /api/games/:gameId/config` - Get latest config for game

### Prizes (requires auth)
- `POST /api/games/:gameId/prizes` - Add prize to game
- `GET /api/games/:gameId/prizes` - List prizes for game
- `PUT /api/prizes/:prizeId` - Update prize
- `DELETE /api/prizes/:prizeId` - Delete prize

### Actions (requires auth)
- `POST /api/orgs/:orgId/actions` - Create action for org (admin/owner only)
- `GET /api/orgs/:orgId/actions` - List actions for org
- `PUT /api/actions/:actionId` - Update action

### Spins & Wins
- `POST /api/games/:gameId/spins` - Record a spin (public or auth)
- `GET /api/games/:gameId/spins` - List spins for game (requires auth)

## Authentication

All protected endpoints require a JWT token in the Authorization header:
```
Authorization: Bearer <token>
```

The token is returned from login/register endpoints and is valid for 7 days.

## Environment Variables

- `DB_HOST` - MySQL host (default: srv331.hstgr.io)
- `DB_PORT` - MySQL port (default: 3306)
- `DB_USER` - MySQL user
- `DB_PASSWORD` - MySQL password
- `DB_NAME` - Database name
- `JWT_SECRET` - Secret for JWT tokens
- `PORT` - Server port (default: 3001)

## Migration from Supabase

The schema is designed to match the Supabase structure:
- Multi-tenant with orgs
- User authentication with JWT
- Role-based access control
- Game configuration and pricing

Next steps:
1. Migrate frontend API calls from Supabase to this backend
2. Setup OAuth integrations (Google, etc.)
3. Deploy to production
