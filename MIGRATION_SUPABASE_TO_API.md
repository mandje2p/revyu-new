# Supabase to Express API Migration Guide

## Completed Changes

### 1. New API Client (`src/lib/apiClient.ts`)
- Created fetch-based API client with JWT token handling
- Stores token in localStorage under key `authToken`
- Implements authentication endpoints:
  - `POST /api/auth/register` - Create new user
  - `POST /api/auth/login` - Login with email/password
  - `POST /api/auth/logout` - Logout
  - `POST /api/auth/forgot-password` - Request password reset
  - `POST /api/auth/reset-password` - Complete password reset
- Implements games endpoints:
  - `GET /api/games/public/:gameId` - Get public game data (no auth)
  - `GET /api/games` - List user's games (requires auth)
  - `GET /api/games/:gameId` - Get game details
  - `POST /api/games` - Create game
  - `DELETE /api/games/:gameId` - Delete game
  - `POST /api/games/:gameId/config` - Save game config
  - `GET /api/games/:gameId/prizes` - Get prizes
  - `POST /api/games/:gameId/prizes` - Save prizes
- Automatic Authorization header injection on all authenticated requests
- Automatic token validation and refresh logic

### 2. Auth Hook (`src/hooks/useAuth.ts`)
- Updated to use API client instead of Supabase
- Removed Supabase dependencies:
  - No more `onAuthStateChange` subscription
  - No more PKCE flow
  - No more storage mode switching
- Simplified initialization:
  - Reads token from localStorage on mount
  - Validates token expiry
  - Decodes token to get user info
  - Calls `/api/auth/validate` to confirm token validity
- Updated methods:
  - `login()` - Uses API instead of Supabase auth
  - `signup()` - Creates account via API
  - `logout()` - Clears token from localStorage
  - `forgotPassword()` - Uses API endpoint
- Placeholder methods (not yet implemented):
  - `signInWithGoogle()` - Throws "not implemented" error
  - `exchangeCodeForSession()` - Throws "not implemented" error

### 3. Game Pages (`src/pages/FortuneWheelPlay.tsx`)
- Replaced Supabase RPC call with API call
- Removed `seedPublicSupabaseRuntime()` call
- Now fetches game config from `GET /api/games/public/:gameId`
- Passes PublicGameData directly to `seedPublicGameConfig()`

### 4. Game Bootstrap (`src/lib/gamesBootstrap.ts`)
- Updated `seedPublicGameConfig()` to accept either:
  - PublicGameData from API (new path)
  - SupabaseClient for RPC call (legacy path for backward compatibility)
- Maintains same storage output for game HTML

## Environment Variables

Add these to `.env` or `.env.local`:

```env
# API Configuration
VITE_API_URL=http://localhost:3001          # Development
# VITE_API_URL=https://api.revyu.co         # Production

# Keep Supabase URL for any remaining Supabase functionality
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_key
```

## Files Still Using Supabase

The following files still import or use Supabase and need migration:

### 1. **Organization & Games Management**
- `src/lib/org.ts` - `ensureDefaultOrgForUser()`, `ensureDefaultGameForOrg()`
- `src/lib/gamesBootstrap.ts` - Has fallback Supabase path in `seedPublicGameConfig()`
- `src/pages/LoyaltyCustomization.tsx` - Game config save
- `src/pages/Dashboard.tsx` - List games
- `src/pages/LoyaltyGameConfig.tsx` - Edit game config

### 2. **Admin/User Management**
- `src/lib/users.ts` - User profile operations
- `src/lib/superAdmin.ts` - Super admin operations
- `src/pages/Users.tsx` - User management
- `src/pages/Settings.tsx` - User settings

### 3. **Game Features**
- `src/pages/LoyaltyPreview.tsx` - Game preview
- `src/pages/LoyaltyPerformance.tsx` - Game analytics
- `src/pages/LoyaltyActions.tsx` - Game actions config
- `src/pages/Redeem.tsx` - Prize redemption
- `src/pages/LoyaltyGains.tsx` - Prize tracking
- `src/pages/GoogleReviews.tsx` - Google reviews integration
- `src/pages/Business.tsx` - Business configuration
- `src/pages/Onboarding.tsx` - Onboarding flow

### 4. **Admin Game Operations**
- `src/lib/adminGame.ts` - Game configuration functions
- `src/lib/orgConfigs.ts` - Organization configuration

### 5. **Billing & Features**
- `src/lib/billing.ts` - Billing operations

## Next Steps

### Priority 1: Core Game Operations
1. Create API endpoints in backend for:
   - `GET/POST /api/games/:gameId/config` - Game configuration
   - `GET/POST /api/games/:gameId/prizes` - Prize management
   - `GET/POST /api/games/:gameId/actions` - Action configuration
   
2. Update components:
   - `LoyaltyCustomization.tsx` - Save config via API
   - `LoyaltyGameConfig.tsx` - Edit game config
   - `Dashboard.tsx` - List games via API

3. Create API wrappers in `apiClient.ts`:
   - Game config CRUD operations
   - Prize management
   - Action management

### Priority 2: User & Organization Management
1. Create API endpoints for:
   - `GET/POST /api/profile` - User profile
   - `GET/POST /api/orgs` - Organization management
   - `GET/POST /api/memberships` - Organization members

2. Update `useAuth.ts`:
   - Implement `refreshProfile()` with API call
   - Handle organization/game initialization

### Priority 3: Advanced Features
1. Google OAuth integration
2. Analytics endpoints
3. Google Reviews integration
4. Billing operations
5. Admin operations

## Testing Checklist

- [ ] User registration via API
- [ ] User login via API
- [ ] User logout
- [ ] Password reset flow
- [ ] Public game access (no auth required)
- [ ] Game list for authenticated user
- [ ] Game creation
- [ ] Game config save
- [ ] Game deletion
- [ ] Profile refresh
- [ ] Token validation on app startup
- [ ] Token expiry handling
- [ ] Authorization header injection

## Production Deployment

1. Update `.env` with production API URL
2. Ensure CORS is properly configured in backend
3. Test token expiry and refresh
4. Monitor authentication failures
5. Gradual rollout with feature flags if possible

## Backward Compatibility Notes

- `seedPublicGameConfig()` still supports Supabase client for legacy code
- `normalizePublicGameId()` remains unchanged
- Game storage format remains unchanged
- All localStorage keys unchanged

## Known Limitations / TODO

1. Google OAuth not implemented with new API
2. OAuth callback handling not implemented
3. Profile endpoints not yet in backend
4. Organization endpoints not yet in backend
5. Admin/super-admin features not migrated
6. Billing operations not migrated
7. Analytics not migrated
