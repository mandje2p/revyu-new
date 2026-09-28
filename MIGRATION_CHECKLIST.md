# Migration Verification Checklist

## Pre-Migration Setup

- [ ] Clone/pull latest code
- [ ] Install dependencies: `npm install` in both root and server directories
- [ ] Copy `.env.example` to `.env` and `.env.local`
- [ ] Set `VITE_API_URL=http://localhost:3001` in `.env.local`
- [ ] Start backend: `cd server && npm run dev`
- [ ] Start frontend: `npm run dev`

## Backend Verification

### Server Startup
- [ ] Server starts without errors
- [ ] Server listens on port 3001
- [ ] CORS is properly configured
- [ ] Database connection successful

### API Endpoints - Authentication

```bash
# Test Register
curl -X POST http://localhost:3001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test123!","name":"Test"}'
# Expected: 200 OK with token and user data
- [ ] Register endpoint works
- [ ] Password is hashed (verify in DB)
- [ ] User created in database
- [ ] Token returned in response

# Test Login
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test123!"}'
# Expected: 200 OK with token and user data
- [ ] Login endpoint works
- [ ] Token returned matches format (JWT)
- [ ] Invalid credentials return 401

# Test Validate
TOKEN="<token_from_login>"
curl -X GET http://localhost:3001/api/auth/validate \
  -H "Authorization: Bearer $TOKEN"
# Expected: 200 OK with user data
- [ ] Validate endpoint works
- [ ] Invalid token returns 401
- [ ] Token expiry is checked
```

### API Endpoints - Games

```bash
TOKEN="<token_from_login>"

# Test Create Organization (if needed)
# This would need to be implemented

# Test Create Game
curl -X POST http://localhost:3001/api/games \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Game","orgId":"<org_id>"}'
# Expected: 201 Created
- [ ] Create game works
- [ ] Game stored in database
- [ ] User authorization checked

# Test List Games
curl -X GET http://localhost:3001/api/games \
  -H "Authorization: Bearer $TOKEN"
# Expected: 200 OK with games array
- [ ] List games works
- [ ] Returns only user's games
- [ ] Requires authentication

# Test Get Public Game
curl -X GET http://localhost:3001/api/games/public/<game_id>
# Expected: 200 OK with game data
- [ ] Public game accessible without auth
- [ ] Returns correct game structure

# Test Save Config
curl -X POST http://localhost:3001/api/games/<game_id>/config \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"data":{"theme":{"primaryColor":"#FF0000"}}}'
# Expected: 200 OK
- [ ] Save config works
- [ ] Config version incremented
- [ ] Config stored in database

# Test Save Prizes
curl -X POST http://localhost:3001/api/games/<game_id>/prizes \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"prizes":[{"label":"Prize1","value":"10","emoji":"🎉","probability":0.5,"quantity":100}]}'
# Expected: 200 OK
- [ ] Save prizes works
- [ ] Old prizes marked inactive
- [ ] New prizes created

# Test Get Prizes
curl -X GET http://localhost:3001/api/games/<game_id>/prizes \
  -H "Authorization: Bearer $TOKEN"
# Expected: 200 OK with prizes array
- [ ] Get prizes works
```

## Frontend Verification

### Environment Setup
- [ ] `.env.local` has `VITE_API_URL=http://localhost:3001`
- [ ] No TypeScript errors: `npm run type-check`
- [ ] No build errors: `npm run build`

### Authentication Flow
```
In browser DevTools Console:
```
- [ ] On app load, check token in localStorage:
  ```javascript
  localStorage.getItem('authToken')
  // Should be null if not logged in
  ```

- [ ] Register a new account
  - [ ] Form submits without errors
  - [ ] Request sent to `/api/auth/register`
  - [ ] Response contains token
  - [ ] Token stored in localStorage
  - [ ] User logged in automatically

- [ ] Check localStorage after login:
  ```javascript
  localStorage.getItem('authToken')
  // Should have JWT token
  ```

- [ ] Logout
  - [ ] Token cleared from localStorage
  - [ ] useAuth hook returns isAuthenticated=false
  - [ ] UI updates to show logged out state

- [ ] Login with email/password
  - [ ] Form submits successfully
  - [ ] Token stored in localStorage
  - [ ] User data available in useAuth

### Token Validation
- [ ] On page reload, user stays logged in
  - Token read from localStorage
  - Token validated with backend
  - User data restored

### Network Requests
In browser DevTools Network tab:
- [ ] All API requests have `Authorization: Bearer <token>` header
- [ ] Public game endpoint doesn't require token
- [ ] Protected endpoints reject requests without token (401)

### apiClient Usage
In React components:
```typescript
import { gamesAPI, authAPI } from '../lib/apiClient';

// These should work:
- [ ] authAPI.login(email, password)
- [ ] authAPI.logout()
- [ ] gamesAPI.listGames()
- [ ] gamesAPI.getPublicGame(gameId)
- [ ] gamesAPI.createGame(name, orgId)
- [ ] gamesAPI.saveConfig(gameId, config)
```

## Component Verification

### FortuneWheelPlay.tsx (Already Migrated)
- [ ] Public game loads correctly
- [ ] No Supabase imports
- [ ] Uses `gamesAPI.getPublicGame()`
- [ ] Game config displays properly

### Dashboard.tsx (Priority 1 - Still Uses Supabase)
- [ ] Games list loads from Supabase
- [ ] Status: ⏳ Needs migration to `gamesAPI.listGames()`

### LoyaltyGameConfig.tsx (Priority 1 - Still Uses Supabase)
- [ ] Game config loads from Supabase
- [ ] Saving config works
- [ ] Status: ⏳ Needs migration to `gamesAPI.saveConfig()`

## Error Handling Verification

- [ ] Invalid token shows login page
- [ ] Network errors show error message
- [ ] API errors are caught and displayed
- [ ] 401 errors trigger logout
- [ ] 403 errors show "not authorized" message
- [ ] 500 errors show "server error" message

## Performance Verification

```javascript
// In browser console:
performance.mark('api-call-start');
await gamesAPI.listGames();
performance.mark('api-call-end');
performance.measure('api-call', 'api-call-start', 'api-call-end');
```

- [ ] API calls complete in <500ms
- [ ] No memory leaks in useAuth hook
- [ ] Token validation doesn't block UI

## Database Verification

```sql
-- Verify tables exist:
SHOW TABLES;
-- Should show: users, orgs, memberships, games, configs, prizes, actions

-- Verify user was created:
SELECT * FROM users WHERE email = 'test@example.com';

-- Verify game was created:
SELECT * FROM games WHERE name = 'Test Game';

-- Verify config was saved:
SELECT * FROM configs WHERE game_id = '<game_id>' ORDER BY version DESC;
```

- [ ] Users table has test user
- [ ] Games table has test game
- [ ] Configs table has versions
- [ ] Prizes table has test prizes
- [ ] All timestamps are reasonable

## Documentation Verification

- [ ] API_REFERENCE.md exists and is complete
- [ ] FRONTEND_MIGRATION_GUIDE.md provides clear instructions
- [ ] MIGRATION_SUMMARY.md summarizes changes
- [ ] apiClient.ts has JSDoc comments
- [ ] Code is self-documented

## Integration Tests

### Full User Journey (Happy Path)
```
1. New user registers
   - [ ] Account created
   - [ ] Token stored
   - [ ] Auto-logged in
   
2. Create new game
   - [ ] Game created successfully
   - [ ] Appears in games list
   
3. Configure game
   - [ ] Save config works
   - [ ] Save prizes works
   - [ ] Save actions works
   
4. Access public game
   - [ ] Public link works
   - [ ] No token required
   - [ ] Game displays correctly
   
5. Logout
   - [ ] Token cleared
   - [ ] Redirected to login
```

### Error Cases
```
1. Invalid credentials
   - [ ] 401 error shown
   - [ ] Stays on login page
   
2. Unauthorized access
   - [ ] Can't access other user's games
   - [ ] 403 error returned
   
3. Network error
   - [ ] Error message shown
   - [ ] Can retry operation
```

## Production Readiness

- [ ] No console errors or warnings
- [ ] No commented-out code
- [ ] No console.log statements in production code
- [ ] Security: No tokens logged
- [ ] Security: HTTPS enforced in production
- [ ] Security: CORS properly configured
- [ ] Performance: Lazy loading implemented
- [ ] Performance: No N+1 queries
- [ ] Monitoring: Error tracking implemented
- [ ] Monitoring: Analytics working

## Sign-Off

- [ ] All tests passing
- [ ] No breaking changes
- [ ] Backward compatibility maintained (seedPublicGameConfig)
- [ ] Documentation complete
- [ ] Code reviewed
- [ ] Ready for production deployment

---

## Quick Start Commands

```bash
# Backend
cd server
npm install
npm run dev

# Frontend (new terminal)
npm install
npm run dev

# Run tests
npm run test
npm run type-check

# Build for production
npm run build

# Deploy
# (Add deployment commands here)
```

## Troubleshooting

### Token not persisting
```javascript
// Check if localStorage is available
typeof localStorage !== 'undefined'

// Check CORS settings in server/src/server.ts
```

### API requests failing with CORS error
- [ ] Verify VITE_API_URL is set correctly
- [ ] Check backend CORS configuration
- [ ] Ensure backend is running on port 3001

### Database connection failing
- [ ] Verify database is running
- [ ] Check connection string in backend
- [ ] Run migrations if needed

### TypeScript errors
```bash
npm run type-check
```
- [ ] Fix any remaining type errors

## Final Checklist

- [ ] Backend runs without errors
- [ ] Frontend runs without errors
- [ ] API endpoints respond correctly
- [ ] Authentication flow works
- [ ] Game operations work
- [ ] Public game access works
- [ ] All documentation complete
- [ ] Ready to migrate remaining components
