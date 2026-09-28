-- ============================================================================
-- REVYU - CLEAN DATABASE SETUP
-- Supprime TOUT et crée un schéma propre pour faire tourner l'app
-- ============================================================================

-- Drop all tables if they exist
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS win_redemptions;
DROP TABLE IF EXISTS wins;
DROP TABLE IF EXISTS spins;
DROP TABLE IF EXISTS players;
DROP TABLE IF EXISTS phone_ops;
DROP TABLE IF EXISTS phone_otps;
DROP TABLE IF EXISTS prospect_imports;
DROP TABLE IF EXISTS org_billing_subscriptions;
DROP TABLE IF EXISTS prizes;
DROP TABLE IF EXISTS actions;
DROP TABLE IF EXISTS configs;
DROP TABLE IF EXISTS games;
DROP TABLE IF EXISTS profiles;
DROP TABLE IF EXISTS memberships;
DROP TABLE IF EXISTS orgs;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================================
-- USERS
-- ============================================================================
CREATE TABLE users (
  id CHAR(36) PRIMARY KEY COMMENT 'UUID',
  email VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL COMMENT 'bcrypt hashed',
  display_name VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- ORGANIZATIONS (Multi-tenant)
-- ============================================================================
CREATE TABLE orgs (
  id CHAR(36) PRIMARY KEY COMMENT 'UUID',
  name VARCHAR(255) NOT NULL,
  created_by CHAR(36),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_created_by (created_by)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- MEMBERSHIPS (Users -> Orgs with roles)
-- ============================================================================
CREATE TABLE memberships (
  id CHAR(36) PRIMARY KEY COMMENT 'UUID',
  org_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  role VARCHAR(50) NOT NULL DEFAULT 'member' COMMENT 'owner|admin|member',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_org_user (org_id, user_id),
  FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_id (user_id),
  INDEX idx_org_id (org_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- PROFILES (Extended user data)
-- ============================================================================
CREATE TABLE profiles (
  id CHAR(36) PRIMARY KEY COMMENT 'references users.id',
  role VARCHAR(50) NOT NULL DEFAULT 'user' COMMENT 'user|admin',
  default_org_id CHAR(36),
  onboarding_completed_at TIMESTAMP NULL,
  phone_number VARCHAR(20),
  phone_verified BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (default_org_id) REFERENCES orgs(id) ON DELETE SET NULL,
  INDEX idx_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- GAMES (Fortune wheel games)
-- ============================================================================
CREATE TABLE games (
  id CHAR(36) PRIMARY KEY COMMENT 'UUID',
  org_id CHAR(36) NOT NULL,
  name VARCHAR(255) NOT NULL,
  kind VARCHAR(50) NOT NULL DEFAULT 'fortune_wheel',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE,
  INDEX idx_org_id (org_id),
  INDEX idx_is_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- CONFIGS (Game configurations with versioning)
-- ============================================================================
CREATE TABLE configs (
  id CHAR(36) PRIMARY KEY COMMENT 'UUID',
  org_id CHAR(36) NOT NULL,
  game_id CHAR(36) NOT NULL,
  version INT NOT NULL DEFAULT 1,
  data JSON NOT NULL DEFAULT '{}' COMMENT 'theme, branding, wheel, display config',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE,
  FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
  INDEX idx_org_id (org_id),
  INDEX idx_game_version (game_id, version DESC),
  UNIQUE KEY uk_game_version (game_id, version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- PRIZES (Game prizes/gains)
-- ============================================================================
CREATE TABLE prizes (
  id CHAR(36) PRIMARY KEY COMMENT 'UUID',
  org_id CHAR(36) NOT NULL,
  game_id CHAR(36) NOT NULL,
  label VARCHAR(255) NOT NULL COMMENT 'Prize name (DESSERT, BOISSON, etc)',
  value VARCHAR(255) COMMENT 'Prize value (discount code, gift, etc)',
  emoji VARCHAR(10),
  probability DECIMAL(5, 4) COMMENT 'Probability 0-1',
  quantity INT COMMENT 'Stock (NULL = unlimited)',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE,
  FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
  INDEX idx_org_id (org_id),
  INDEX idx_game_id (game_id),
  INDEX idx_is_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- ACTIONS (Social integrations: Google, Instagram, TikTok, etc)
-- ============================================================================
CREATE TABLE actions (
  id CHAR(36) PRIMARY KEY COMMENT 'UUID',
  org_id CHAR(36) NOT NULL,
  `key` VARCHAR(50) NOT NULL COMMENT 'google|instagram|tiktok|facebook|youtube|tripadvisor',
  label VARCHAR(255) NOT NULL,
  url VARCHAR(500) COMMENT 'Target URL for the action',
  points INT NOT NULL DEFAULT 0,
  enabled BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_org_key (org_id, `key`),
  FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE,
  INDEX idx_org_id (org_id),
  INDEX idx_enabled (enabled)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- PLAYERS (Game players/participants)
-- ============================================================================
CREATE TABLE players (
  id CHAR(36) PRIMARY KEY COMMENT 'UUID',
  org_id CHAR(36) NOT NULL,
  external_id VARCHAR(255) COMMENT 'ID from external system',
  display_name VARCHAR(255),
  email VARCHAR(255),
  phone_number VARCHAR(20),
  metadata JSON DEFAULT '{}',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_org_external_id (org_id, external_id),
  FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE,
  INDEX idx_org_id (org_id),
  INDEX idx_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- SPINS (Spin history)
-- ============================================================================
CREATE TABLE spins (
  id CHAR(36) PRIMARY KEY COMMENT 'UUID',
  org_id CHAR(36) NOT NULL,
  game_id CHAR(36) NOT NULL,
  player_id CHAR(36) NOT NULL,
  prize_index INT COMMENT 'Which prize was won (0-7 for 8 segments)',
  metadata JSON DEFAULT '{}' COMMENT 'Additional spin data',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE,
  FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
  FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE,
  INDEX idx_org_id (org_id),
  INDEX idx_game_id (game_id),
  INDEX idx_player_id (player_id),
  INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- WINS (Win tracking and redemptions)
-- ============================================================================
CREATE TABLE wins (
  id CHAR(36) PRIMARY KEY COMMENT 'UUID',
  org_id CHAR(36) NOT NULL,
  spin_id CHAR(36) NOT NULL,
  prize_id CHAR(36) COMMENT 'Which prize was won',
  status VARCHAR(50) NOT NULL DEFAULT 'won' COMMENT 'won|redeemed|canceled',
  redemption_code VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  redeemed_at TIMESTAMP NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE,
  FOREIGN KEY (spin_id) REFERENCES spins(id) ON DELETE CASCADE,
  FOREIGN KEY (prize_id) REFERENCES prizes(id) ON DELETE SET NULL,
  INDEX idx_org_id (org_id),
  INDEX idx_spin_id (spin_id),
  INDEX idx_prize_id (prize_id),
  INDEX idx_status (status),
  INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- BILLING SUBSCRIPTIONS (For paid plans)
-- ============================================================================
CREATE TABLE org_billing_subscriptions (
  id CHAR(36) PRIMARY KEY COMMENT 'UUID',
  org_id CHAR(36) NOT NULL UNIQUE,
  stripe_customer_id VARCHAR(100),
  stripe_subscription_id VARCHAR(100),
  plan VARCHAR(50) COMMENT 'free|bronze|silver|gold',
  status VARCHAR(50) COMMENT 'active|canceled|ended',
  current_period_start TIMESTAMP NULL,
  current_period_end TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE,
  INDEX idx_stripe_customer (stripe_customer_id),
  INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- PHONE OTPs (For phone verification)
-- ============================================================================
CREATE TABLE phone_otps (
  id CHAR(36) PRIMARY KEY COMMENT 'UUID',
  phone_number VARCHAR(20) NOT NULL,
  code VARCHAR(6) NOT NULL,
  attempts INT DEFAULT 0,
  expires_at TIMESTAMP NOT NULL,
  verified_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_phone (phone_number),
  INDEX idx_expires_at (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- Verification (Email confirmation tokens)
-- ============================================================================
CREATE TABLE verification_tokens (
  id CHAR(36) PRIMARY KEY COMMENT 'UUID',
  user_id CHAR(36) NOT NULL,
  email VARCHAR(255) NOT NULL,
  token VARCHAR(255) UNIQUE NOT NULL,
  type VARCHAR(50) COMMENT 'email_confirmation|password_reset',
  expires_at TIMESTAMP NOT NULL,
  used_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_token (token),
  INDEX idx_user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- Done!
-- ============================================================================
COMMIT;
