# Frontend Migration Guide: Supabase to Express API

## Overview

This guide helps you complete the migration from Supabase to the new Express backend API. The initial foundation has been laid, but many components still need updates.

## Architecture

### Request Flow

```
Frontend Component
    ↓
useAuth Hook or apiClient
    ↓
API Request (fetch + Authorization header)
    ↓
Express Server
    ↓
Authentication Middleware (verifies JWT)
    ↓
Route Handler
    ↓
Database
```

### Token Management

- **Storage**: JWT token stored in `localStorage` under key `authToken`
- **Injection**: Automatically added to all API requests via `Authorization: Bearer <token>`
- **Validation**: Token expiry checked on app startup and during API calls
- **Refresh**: Currently not implemented (tokens are 7 days)

## Completed Components

### 1. Authentication System
- ✅ Registration (`POST /api/auth/register`)
- ✅ Login (`POST /api/auth/login`)
- ✅ Logout (`POST /api/auth/logout`)
- ✅ Token validation (`GET /api/auth/validate`)
- ✅ Password reset (`POST /api/auth/forgot-password`, `POST /api/auth/reset-password`)
- ✅ useAuth hook integration

### 2. Game Operations (Basic)
- ✅ Get public game (`GET /api/games/public/:gameId`)
- ✅ List games (`GET /api/games`)
- ✅ Get game details (`GET /api/games/:gameId`)
- ✅ Create game (`POST /api/games`)
- ✅ Delete game (`DELETE /api/games/:gameId`)
- ✅ Save config (`POST /api/games/:gameId/config`)
- ✅ Get prizes (`GET /api/games/:gameId/prizes`)
- ✅ Save prizes (`POST /api/games/:gameId/prizes`)
- ✅ Get actions (`GET /api/games/:gameId/actions`)
- ✅ Save actions (`POST /api/games/:gameId/actions`)

### 3. Components Updated
- ✅ `src/hooks/useAuth.ts` - Full migration
- ✅ `src/lib/apiClient.ts` - New API client created
- ✅ `src/pages/FortuneWheelPlay.tsx` - Uses API for public games
- ✅ `src/lib/gamesBootstrap.ts` - Dual-path support

## Components That Need Updates

### Priority 1: Core Dashboard (Week 1)

#### `src/pages/Dashboard.tsx`
**Current**: Uses Supabase to list games
**Migration Path**:
```typescript
// OLD - Supabase
import { supabase } from '../lib/supabaseClient';
const { data } = await supabase.from('games').select('*');

// NEW - API
import { gamesAPI } from '../lib/apiClient';
const games = await gamesAPI.listGames();
```

#### `src/pages/LoyaltyGameConfig.tsx`
**Current**: Edits game config in Supabase
**Migration Path**:
```typescript
// OLD - Supabase
await supabase.from('configs').insert({ game_id, data });

// NEW - API
await gamesAPI.saveConfig(gameId, configData);
```

#### `src/pages/LoyaltyCustomization.tsx`
**Current**: Saves game configuration
**Migration Path**: Same as LoyaltyGameConfig.tsx

### Priority 2: User & Organization (Week 2)

#### `src/lib/org.ts`
**Needs**: Backend endpoints for organization management
```typescript
// TODO: Implement these endpoints
GET /api/orgs - List user's orgs
POST /api/orgs - Create org
GET /api/orgs/:orgId - Get org details
PUT /api/orgs/:orgId - Update org
POST /api/orgs/:orgId/members - Add member
```

#### `src/hooks/useAuth.ts` - refreshProfile()
**Current**: Calls Supabase for profile data
**Migration Path**:
```typescript
// Backend needs to implement:
GET /api/profile - Get current user's profile
POST /api/profile - Update profile

// Update refreshProfile to call API instead
```

### Priority 3: Game Features (Week 3)

#### `src/pages/LoyaltyPreview.tsx`
**Needs**: API endpoint for game preview data

#### `src/pages/LoyaltyPerformance.tsx`
**Needs**: API endpoint for analytics data
```typescript
// TODO: Implement
GET /api/games/:gameId/analytics
```

#### `src/pages/LoyaltyGains.tsx`
**Needs**: API endpoint for participant data

#### `src/pages/Redeem.tsx`
**Needs**: API endpoint for prize redemption

#### `src/pages/LoyaltyActions.tsx`
**Needs**: API endpoint for action configuration

### Priority 4: Admin & Business (Week 4)

#### `src/pages/Business.tsx`
**Needs**: Business configuration endpoints

#### `src/pages/GoogleReviews.tsx`
**Needs**: Google Reviews integration endpoints

#### `src/pages/Settings.tsx`
**Needs**: User settings endpoints

#### `src/pages/Users.tsx`
**Needs**: User management endpoints (admin only)

## Implementation Checklist

### For Each Component Migration:

- [ ] Identify Supabase calls (import supabase, .from(), .select(), etc.)
- [ ] Design corresponding API endpoints (if not already in backend)
- [ ] Implement backend endpoint
- [ ] Add method to apiClient.ts
- [ ] Update component to use apiClient
- [ ] Add error handling
- [ ] Test with real API
- [ ] Update tests if any

## Common Migration Patterns

### Pattern 1: List/Read Operation

```typescript
// BEFORE (Supabase)
const { data, error } = await supabase
  .from('games')
  .select('*')
  .eq('org_id', orgId);

// AFTER (API)
const games = await gamesAPI.listGames();
// or for specific org:
const orgGames = games.filter(g => g.orgId === orgId);
```

### Pattern 2: Create Operation

```typescript
// BEFORE (Supabase)
const { data, error } = await supabase
  .from('games')
  .insert({ name, org_id: orgId });

// AFTER (API)
const game = await gamesAPI.createGame(name, orgId);
```

### Pattern 3: Update Operation

```typescript
// BEFORE (Supabase)
const { error } = await supabase
  .from('configs')
  .update({ data: configData })
  .eq('game_id', gameId);

// AFTER (API)
await gamesAPI.saveConfig(gameId, configData);
```

### Pattern 4: Delete Operation

```typescript
// BEFORE (Supabase)
const { error } = await supabase
  .from('games')
  .delete()
  .eq('id', gameId);

// AFTER (API)
await gamesAPI.deleteGame(gameId);
```

## Error Handling

The API client throws errors with message strings. Handle them like this:

```typescript
try {
  await gamesAPI.createGame(name, orgId);
} catch (error) {
  const message = error instanceof Error 
    ? error.message 
    : 'Failed to create game';
  console.error(message);
  // Show to user
}
```

## Backend Endpoints to Implement

Create these endpoints in `server/src/routes/`:

### Profile Endpoints
```typescript
// Get authenticated user's profile
GET /api/profile
Response: { id, email, name, role, phone, phone_verified_at, onboarding_completed_at }

// Update authenticated user's profile
POST /api/profile
Body: { phone, fullName, ... }
```

### Organization Endpoints
```typescript
// List organizations user belongs to
GET /api/orgs

// Create new organization
POST /api/orgs
Body: { name }

// Get specific organization
GET /api/orgs/:orgId

// Update organization
PUT /api/orgs/:orgId
Body: { name, settings, ... }
```

### Analytics Endpoints
```typescript
// Get game analytics
GET /api/games/:gameId/analytics
Response: { plays, winners, prizes_distributed, ... }

// Get game participants
GET /api/games/:gameId/participants
```

## Testing

### Manual Testing Checklist

1. **Auth Flow**
   - [ ] Register new account
   - [ ] Verify token stored in localStorage
   - [ ] Login with email/password
   - [ ] Token refreshed on app reload
   - [ ] Logout clears token

2. **Game Operations**
   - [ ] Create new game
   - [ ] Edit game config
   - [ ] Save prizes
   - [ ] Save actions
   - [ ] View game details
   - [ ] Delete game

3. **Public Game**
   - [ ] Access public game link
   - [ ] Game config loads from API
   - [ ] Play game without auth

### API Testing

Use curl or Postman to test endpoints:

```bash
# Register
curl -X POST http://localhost:3001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test123!","name":"Test User"}'

# Login
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test123!"}'

# Get games (requires token)
curl -X GET http://localhost:3001/api/games \
  -H "Authorization: Bearer <token>"

# Create game
curl -X POST http://localhost:3001/api/games \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"name":"My Game","orgId":"<org-id>"}'

# Get public game (no token needed)
curl -X GET http://localhost:3001/api/games/public/<game-id>
```

## Debugging Tips

1. **Check token in localStorage**:
   ```javascript
   // In browser console
   localStorage.getItem('authToken')
   ```

2. **Decode JWT to check claims**:
   ```javascript
   const token = localStorage.getItem('authToken');
   const payload = JSON.parse(atob(token.split('.')[1]));
   console.log(payload);
   ```

3. **Monitor API requests**:
   - Open browser DevTools
   - Go to Network tab
   - Look for requests to `/api/...`
   - Check Authorization header
   - Check response status and body

4. **Backend logs**:
   ```bash
   # If running locally
   npm run dev:server
   # Watch for console.error() and request logs
   ```

## Environment Variables

Add to `.env` or `.env.local`:

```env
# Required for new API
VITE_API_URL=http://localhost:3001

# Optional - for backward compatibility during migration
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_key
```

## Rollback Plan

If you need to rollback a component:
1. Keep the old Supabase imports in place (they're still available)
2. Use git to revert changes: `git checkout src/pages/YourComponent.tsx`
3. The apiClient won't interfere with Supabase imports

## Performance Considerations

1. **Token Validation**: Currently happens on every app load - consider caching
2. **N+1 Queries**: Ensure backend joins related data to avoid multiple requests
3. **Caching**: Frontend should cache game config/prizes when possible
4. **Rate Limiting**: Backend has rate limiting - handle 429 responses gracefully

## Security Checklist

- [ ] Never log tokens to console in production
- [ ] Always use HTTPS in production
- [ ] Validate all user input on backend
- [ ] Check user authorization on every endpoint
- [ ] Refresh tokens before expiry (currently not implemented)
- [ ] Clear token on logout
- [ ] Set SameSite on cookies if using them

## Next Steps

1. Start with Dashboard.tsx (highest priority)
2. Move to game config pages
3. Implement missing backend endpoints as needed
4. Update remaining components
5. Remove Supabase imports once all migrations done

## Support & Questions

When stuck:
1. Check MIGRATION_SUPABASE_TO_API.md for overview
2. Look at existing apiClient methods for pattern
3. Check backend routes for what's available
4. Review error messages from API
5. Test endpoint with curl first before debugging frontend
