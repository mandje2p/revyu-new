# Express API Reference

## Base URL

- Development: `http://localhost:3001`
- Production: `https://api.revyu.co` (update as needed)

## Authentication

All endpoints except `/api/auth/register`, `/api/auth/login`, `/api/auth/forgot-password`, `/api/auth/reset-password`, and `/api/games/public/*` require authentication.

### Authorization Header

```
Authorization: Bearer <JWT_TOKEN>
```

## Response Format

### Success Response (2xx)

```json
{
  "field": "value",
  ...
}
```

### Error Response (4xx, 5xx)

```json
{
  "error": "Error message describing what went wrong"
}
```

## Endpoints

### Authentication

#### Register User

Creates a new user account.

```
POST /api/auth/register
```

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePassword123!",
  "name": "John Doe"  // optional
}
```

**Response (201 Created):**
```json
{
  "token": "eyJhbGc...",
  "user": {
    "id": "user-uuid",
    "email": "user@example.com",
    "name": "John Doe"
  }
}
```

**Errors:**
- `400`: Email and password required
- `400`: Email already exists
- `500`: Registration failed

---

#### Login

Authenticates user and returns JWT token.

```
POST /api/auth/login
```

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePassword123!"
}
```

**Response (200 OK):**
```json
{
  "token": "eyJhbGc...",
  "user": {
    "id": "user-uuid",
    "email": "user@example.com",
    "name": "John Doe"
  }
}
```

**Errors:**
- `400`: Email and password required
- `401`: Invalid credentials
- `500`: Login failed

---

#### Validate Token

Validates the current JWT token and returns user info.

```
GET /api/auth/validate
```

**Headers:**
```
Authorization: Bearer <TOKEN>
```

**Response (200 OK):**
```json
{
  "id": "user-uuid",
  "email": "user@example.com",
  "name": "John Doe"
}
```

**Errors:**
- `401`: No token provided
- `401`: Invalid token
- `401`: User not found
- `500`: Validation failed

---

#### Forgot Password

Sends password reset email. Returns success regardless of whether email exists (for security).

```
POST /api/auth/forgot-password
```

**Request Body:**
```json
{
  "email": "user@example.com"
}
```

**Response (200 OK):**
```json
{
  "message": "If an account exists, a reset link has been sent"
}
```

**Note:** Implementation required in backend

---

#### Reset Password

Completes password reset using token from email.

```
POST /api/auth/reset-password
```

**Request Body:**
```json
{
  "token": "reset-token-from-email",
  "newPassword": "NewSecurePassword123!"
}
```

**Response (200 OK):**
```json
{
  "message": "Password reset successfully"
}
```

**Errors:**
- `400`: Invalid or expired reset token
- `400`: New password not strong enough
- `500`: Reset failed

**Note:** Implementation required in backend

---

### Games

#### Get Public Game

Retrieves public game data without authentication. Used for public game links.

```
GET /api/games/public/:gameId
```

**URL Parameters:**
- `gameId` (string, required): Game UUID or public ID

**Response (200 OK):**
```json
{
  "gameId": "game-uuid",
  "name": "Spin to Win",
  "theme": {
    "colors": {...},
    "fonts": {...}
  },
  "branding": {
    "logo": "...",
    "companyName": "..."
  },
  "display": {
    "gameTitle": "Prize Wheel",
    "gameSubtitle": "Try your luck!"
  },
  "wheel": {
    "segments": 8,
    "rotation": 45
  },
  "prizes": [
    {
      "id": "prize-1",
      "name": "Free Coffee",
      "value": "50",
      "probability": 0.25,
      "stockInitial": 100
    }
  ],
  "actions": [
    {
      "id": "action-1",
      "source": "google",
      "target": "https://..."
    }
  ]
}
```

**Errors:**
- `404`: Game not found
- `500`: Failed to load game

---

#### List Games

Lists all games for the authenticated user's organization.

```
GET /api/games
```

**Headers:**
```
Authorization: Bearer <TOKEN>
```

**Response (200 OK):**
```json
[
  {
    "id": "game-uuid-1",
    "name": "Spin to Win",
    "orgId": "org-uuid",
    "kind": "fortune_wheel",
    "is_active": true,
    "created_at": "2024-01-15T10:30:00Z"
  },
  {
    "id": "game-uuid-2",
    "name": "Lucky Draw",
    "orgId": "org-uuid",
    "kind": "fortune_wheel",
    "is_active": true,
    "created_at": "2024-01-20T14:45:00Z"
  }
]
```

**Errors:**
- `401`: No token provided / Invalid token
- `500`: Failed to load games

---

#### Get Game Details

Retrieves full details of a specific game including config and prizes.

```
GET /api/games/:id
```

**URL Parameters:**
- `id` (string, required): Game UUID

**Headers:**
```
Authorization: Bearer <TOKEN>
```

**Response (200 OK):**
```json
{
  "id": "game-uuid",
  "name": "Spin to Win",
  "orgId": "org-uuid",
  "kind": "fortune_wheel",
  "is_active": true,
  "created_at": "2024-01-15T10:30:00Z",
  "config": {
    "theme": {...},
    "branding": {...},
    "display": {...},
    "wheel": {...}
  },
  "prizes": [
    {
      "id": "prize-1",
      "label": "Free Coffee",
      "value": "50",
      "emoji": "☕",
      "probability": 0.25,
      "quantity": 100
    }
  ]
}
```

**Errors:**
- `401`: No token / Invalid token
- `403`: Not authorized to view this game
- `404`: Game not found
- `500`: Failed to load game

---

#### Create Game

Creates a new game for the user's organization.

```
POST /api/games
```

**Headers:**
```
Authorization: Bearer <TOKEN>
Content-Type: application/json
```

**Request Body:**
```json
{
  "name": "My New Game",
  "orgId": "org-uuid"
}
```

**Response (201 Created):**
```json
{
  "id": "game-uuid",
  "name": "My New Game",
  "orgId": "org-uuid"
}
```

**Errors:**
- `400`: orgId is required
- `401`: No token / Invalid token
- `403`: Not authorized to create game in this org
- `500`: Failed to create game

---

#### Delete Game

Soft-deletes a game (marks as inactive).

```
DELETE /api/games/:id
```

**URL Parameters:**
- `id` (string, required): Game UUID

**Headers:**
```
Authorization: Bearer <TOKEN>
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Game deleted"
}
```

**Errors:**
- `401`: No token / Invalid token
- `403`: Not authorized to delete this game (must be org owner)
- `404`: Game not found
- `500`: Failed to delete game

---

#### Save Game Configuration

Saves or updates game configuration (theme, branding, display, wheel settings).

```
POST /api/games/:id/config
```

**URL Parameters:**
- `id` (string, required): Game UUID

**Headers:**
```
Authorization: Bearer <TOKEN>
Content-Type: application/json
```

**Request Body:**
```json
{
  "data": {
    "theme": {
      "primaryColor": "#FF6B00",
      "secondaryColor": "#FFFFFF"
    },
    "branding": {
      "logo": "https://...",
      "companyName": "My Company"
    },
    "display": {
      "gameTitle": "Spin to Win",
      "gameSubtitle": "Try your luck!"
    },
    "wheel": {
      "segments": 8,
      "rotation": 45
    }
  }
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "version": 2
}
```

**Errors:**
- `400`: config data is required
- `401`: No token / Invalid token
- `403`: Not authorized
- `500`: Failed to save config

---

#### Get Game Prizes

Retrieves all active prizes for a game.

```
GET /api/games/:id/prizes
```

**URL Parameters:**
- `id` (string, required): Game UUID

**Headers:**
```
Authorization: Bearer <TOKEN>
```

**Response (200 OK):**
```json
[
  {
    "id": "prize-1",
    "label": "Free Coffee",
    "value": "50",
    "emoji": "☕",
    "probability": 0.25,
    "quantity": 100
  },
  {
    "id": "prize-2",
    "label": "10% Discount",
    "value": "10",
    "emoji": "🎉",
    "probability": 0.50,
    "quantity": 200
  }
]
```

**Errors:**
- `401`: No token / Invalid token
- `403`: Not authorized
- `500`: Failed to load prizes

---

#### Save Game Prizes

Creates or replaces all prizes for a game. Deactivates existing prizes.

```
POST /api/games/:id/prizes
```

**URL Parameters:**
- `id` (string, required): Game UUID

**Headers:**
```
Authorization: Bearer <TOKEN>
Content-Type: application/json
```

**Request Body:**
```json
{
  "prizes": [
    {
      "label": "Free Coffee",
      "value": "50",
      "emoji": "☕",
      "probability": 0.25,
      "quantity": 100
    },
    {
      "label": "10% Discount",
      "value": "10",
      "emoji": "🎉",
      "probability": 0.50,
      "quantity": 200
    }
  ]
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "count": 2
}
```

**Errors:**
- `400`: prizes must be an array
- `401`: No token / Invalid token
- `403`: Not authorized
- `500`: Failed to save prizes

---

#### Get Game Actions

Retrieves social media sharing actions configured for the organization.

```
GET /api/games/:id/actions
```

**URL Parameters:**
- `id` (string, required): Game UUID

**Headers:**
```
Authorization: Bearer <TOKEN>
```

**Response (200 OK):**
```json
[
  {
    "id": "action-1",
    "source": "google",
    "target": "https://..."
  },
  {
    "id": "action-2",
    "source": "instagram",
    "target": "https://..."
  }
]
```

**Errors:**
- `401`: No token / Invalid token
- `403`: Not authorized
- `500`: Failed to load actions

---

#### Save Game Actions

Creates or updates social media sharing actions for the organization.

```
POST /api/games/:id/actions
```

**URL Parameters:**
- `id` (string, required): Game UUID

**Headers:**
```
Authorization: Bearer <TOKEN>
Content-Type: application/json
```

**Request Body:**
```json
{
  "actions": [
    {
      "source": "google",
      "target": "https://..."
    },
    {
      "source": "instagram",
      "target": "https://..."
    },
    {
      "source": "tiktok",
      "target": "https://..."
    }
  ]
}
```

**Valid Sources:**
- `google`
- `instagram`
- `tiktok`
- `facebook`
- `tripadvisor`

**Response (200 OK):**
```json
{
  "success": true,
  "count": 3
}
```

**Errors:**
- `400`: actions must be an array
- `401`: No token / Invalid token
- `403`: Not authorized
- `500`: Failed to save actions

---

## Common Response Codes

| Code | Meaning |
|------|---------|
| 200 | OK - Request successful |
| 201 | Created - Resource created successfully |
| 400 | Bad Request - Missing or invalid parameters |
| 401 | Unauthorized - Missing or invalid token |
| 403 | Forbidden - User doesn't have permission |
| 404 | Not Found - Resource doesn't exist |
| 500 | Server Error - Internal server error |

## Rate Limiting

Currently no rate limiting on most endpoints. This should be added before production.

## CORS

The server allows requests from:
- `http://localhost:3000`
- `http://localhost:5173`
- `https://app.revyu.co`

Add your domain to `server/src/server.ts` if needed.

## Frontend Integration

Use the `apiClient` from `src/lib/apiClient.ts`:

```typescript
import { authAPI, gamesAPI } from '../lib/apiClient';

// Auth
const { token, user } = await authAPI.login(email, password);
await authAPI.logout();

// Games
const games = await gamesAPI.listGames();
const game = await gamesAPI.getGame(gameId);
const publicGame = await gamesAPI.getPublicGame(gameId);
await gamesAPI.createGame(name, orgId);
await gamesAPI.saveConfig(gameId, configData);
```

## Planned Endpoints

These endpoints need to be implemented:

```
GET /api/profile - Get user profile
POST /api/profile - Update profile
GET /api/orgs - List organizations
POST /api/orgs - Create organization
GET /api/orgs/:orgId - Get organization details
PUT /api/orgs/:orgId - Update organization
GET /api/games/:gameId/analytics - Get game analytics
GET /api/games/:gameId/participants - List game participants
```

## Error Handling Best Practices

```typescript
try {
  await gamesAPI.createGame(name, orgId);
} catch (error) {
  if (error instanceof Error) {
    if (error.message.includes('403')) {
      // Handle authorization error
    } else if (error.message.includes('400')) {
      // Handle validation error
    } else {
      // Handle other errors
    }
  }
}
```
