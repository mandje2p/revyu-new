/**
 * API Client for the Express backend at http://localhost:3001 (or production URL)
 * Handles authentication with JWT tokens and API requests with automatic token injection
 */

// En production (Vercel), le backend est servi sur le même domaine (/api/* → api/server.ts).
export const API_BASE_URL: string = import.meta.env.VITE_API_URL ?? (import.meta.env.PROD ? "" : "http://localhost:3001");
const AUTH_TOKEN_KEY = "authToken";

export interface User {
  id: string;
  email: string;
  name: string;
  /** `false` tant que l'adresse n'a pas été confirmée via le lien reçu par e-mail. */
  emailVerified?: boolean;
  /** Compte administrateur de la plateforme (profiles.role = 'admin'). */
  isSuperAdmin?: boolean;
  /** E-mail du super admin quand la session est une prise en main de ce compte. */
  impersonatedBy?: string | null;
  /** Métadonnées héritées (nom, téléphone) : facultatives, l'API ne les renvoie pas toujours. */
  user_metadata?: Record<string, unknown>;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface Game {
  id: string;
  name: string;
  orgId: string;
  kind: string;
  is_active: boolean;
  created_at: string;
  config?: any;
  prizes?: any[];
}

export interface PublicGameData {
  gameId: string;
  name: string;
  theme: any;
  branding: any;
  display: any;
  wheel: any;
  prizes: any[];
  actions: any[];
}

export interface ApiError {
  error: string;
  message?: string;
}

/**
 * Get the stored JWT token from localStorage
 */
export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

/**
 * Store JWT token in localStorage
 */
export function storeToken(token: string): void {
  try {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
  } catch (error) {
    console.error("Failed to store token:", error);
  }
}

/**
 * Clear stored JWT token from localStorage
 */
export function clearToken(): void {
  try {
    localStorage.removeItem(AUTH_TOKEN_KEY);
  } catch (error) {
    console.error("Failed to clear token:", error);
  }
}

/**
 * Make an authenticated API request with automatic token injection
 */
async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  const token = getStoredToken();

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((options.headers as Record<string, string>) || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let errorData: ApiError;
    try {
      errorData = await response.json();
    } catch {
      errorData = { error: `HTTP ${response.status}` };
    }
    throw new Error(errorData.error || `HTTP ${response.status}`);
  }

  return response.json();
}

/** URL de départ de « Continuer avec Google » (l'API renvoie ensuite vers `<origin>/auth/callback`). */
export function buildGoogleAuthUrl(origin: string): string {
  return `${API_BASE_URL}/api/auth/google/start?origin=${encodeURIComponent(origin)}`;
}

/**
 * Authentication API
 */
export const authAPI = {
  /**
   * Register a new user
   */
  register: async (email: string, password: string, name?: string, phone?: string): Promise<AuthResponse> => {
    const response = await apiRequest<AuthResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, name, phone }),
    });
    storeToken(response.token);
    return response;
  },

  /**
   * Login with email and password
   */
  login: async (email: string, password: string): Promise<AuthResponse> => {
    const response = await apiRequest<AuthResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    storeToken(response.token);
    return response;
  },

  /**
   * Logout (clear token from client)
   */
  logout: async (): Promise<void> => {
    clearToken();
  },

  /**
   * Validate current token
   */
  validateToken: async (): Promise<User> => {
    return apiRequest<User>("/api/auth/validate");
  },

  /**
   * Forgot password - send reset email
   */
  forgotPassword: async (email: string): Promise<void> => {
    await apiRequest("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  },

  /**
   * Reset password with token
   */
  resetPassword: async (token: string, newPassword: string): Promise<AuthResponse> => {
    const response = await apiRequest<AuthResponse>("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, newPassword }),
    });
    storeToken(response.token);
    return response;
  },

  verifyEmail: async (token: string): Promise<AuthResponse> => {
    const response = await apiRequest<AuthResponse>("/api/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ token }),
    });
    storeToken(response.token);
    return response;
  },

  resendVerification: async (): Promise<void> => {
    await apiRequest("/api/auth/resend-verification", { method: "POST", body: "{}" });
  },
};

/**
 * Games API
 */
export const gamesAPI = {
  /**
   * Get public game data (no authentication required)
   */
  getPublicGame: async (gameId: string): Promise<PublicGameData> => {
    return apiRequest<PublicGameData>(`/api/games/public/${gameId}`);
  },

  /**
   * Get all games for authenticated user's org
   */
  listGames: async (): Promise<Game[]> => {
    return apiRequest<Game[]>("/api/games");
  },

  /**
   * Get single game details
   */
  getGame: async (gameId: string): Promise<Game> => {
    return apiRequest<Game>(`/api/games/${gameId}`);
  },

  /**
   * Create a new game
   */
  createGame: async (name: string, orgId: string): Promise<Game> => {
    return apiRequest<Game>("/api/games", {
      method: "POST",
      body: JSON.stringify({ name, orgId }),
    });
  },

  /**
   * Delete a game
   */
  deleteGame: async (gameId: string): Promise<any> => {
    return apiRequest(`/api/games/${gameId}`, {
      method: "DELETE",
    });
  },

  /**
   * Save game configuration
   */
  saveConfig: async (gameId: string, config: any): Promise<any> => {
    return apiRequest(`/api/games/${gameId}/config`, {
      method: "POST",
      body: JSON.stringify({ data: config }),
    });
  },

  /**
   * Get game prizes
   */
  getPrizes: async (gameId: string): Promise<any[]> => {
    return apiRequest<any[]>(`/api/games/${gameId}/prizes`);
  },

  /**
   * Save game prizes
   */
  savePrizes: async (gameId: string, prizes: any[]): Promise<any> => {
    return apiRequest(`/api/games/${gameId}/prizes`, {
      method: "POST",
      body: JSON.stringify({ prizes }),
    });
  },

  /**
   * Get game actions
   */
  getActions: async (gameId: string): Promise<any[]> => {
    return apiRequest<any[]>(`/api/games/${gameId}/actions`);
  },

  /**
   * Save game actions
   */
  saveActions: async (gameId: string, actions: any[]): Promise<any> => {
    return apiRequest(`/api/games/${gameId}/actions`, {
      method: "POST",
      body: JSON.stringify({ actions }),
    });
  },
};

/**
 * Extract user data from JWT token (for offline use before validation)
 */
export function decodeToken(token: string): { id: string; email: string } | null {
  try {
    // JWT format: header.payload.signature
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    // Decode payload
    const payload = JSON.parse(atob(parts[1]));
    return { id: payload.id, email: payload.email };
  } catch {
    return null;
  }
}

/**
 * Check if token is likely expired
 */
export function isTokenExpired(token: string): boolean {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return true;

    const payload = JSON.parse(atob(parts[1]));
    const expiresAt = (payload.exp || 0) * 1000;
    return Date.now() > expiresAt;
  } catch {
    return true;
  }
}
