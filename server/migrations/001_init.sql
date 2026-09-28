-- Revyu MySQL Schema - Multi-tenant

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id CHAR(36) PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  display_name VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_email (email)
);

-- Organizations
CREATE TABLE IF NOT EXISTS orgs (
  id CHAR(36) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  created_by CHAR(36),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_created_by (created_by)
);

-- Memberships
CREATE TABLE IF NOT EXISTS memberships (
  id CHAR(36) PRIMARY KEY,
  org_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  role VARCHAR(50) NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member')),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_org_user (org_id, user_id),
  FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_id (user_id),
  INDEX idx_org_id (org_id)
);

-- Profiles
CREATE TABLE IF NOT EXISTS profiles (
  id CHAR(36) PRIMARY KEY,
  role VARCHAR(50) NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  default_org_id CHAR(36),
  onboarding_completed_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (default_org_id) REFERENCES orgs(id) ON DELETE SET NULL
);

-- Games
CREATE TABLE IF NOT EXISTS games (
  id CHAR(36) PRIMARY KEY,
  org_id CHAR(36) NOT NULL,
  name VARCHAR(255) NOT NULL,
  kind VARCHAR(50) NOT NULL DEFAULT 'fortune_wheel',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE,
  INDEX idx_org_id (org_id)
);

-- Game Configurations
CREATE TABLE IF NOT EXISTS configs (
  id CHAR(36) PRIMARY KEY,
  org_id CHAR(36) NOT NULL,
  game_id CHAR(36) NOT NULL,
  version INT NOT NULL DEFAULT 1,
  data JSON NOT NULL DEFAULT '{}',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE,
  FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
  INDEX idx_org_id (org_id),
  INDEX idx_game_id (game_id),
  INDEX idx_game_version (game_id, version DESC)
);

-- Prizes
CREATE TABLE IF NOT EXISTS prizes (
  id CHAR(36) PRIMARY KEY,
  org_id CHAR(36) NOT NULL,
  game_id CHAR(36) NOT NULL,
  label VARCHAR(255) NOT NULL,
  value VARCHAR(255),
  probability DECIMAL(5, 4),
  quantity INT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE,
  FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
  INDEX idx_org_id (org_id),
  INDEX idx_game_id (game_id)
);

-- Actions (Social integrations)
CREATE TABLE IF NOT EXISTS actions (
  id CHAR(36) PRIMARY KEY,
  org_id CHAR(36) NOT NULL,
  `key` VARCHAR(50) NOT NULL,
  label VARCHAR(255) NOT NULL,
  points INT NOT NULL DEFAULT 0,
  enabled BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_org_key (org_id, `key`),
  FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE,
  INDEX idx_org_id (org_id)
);

-- Players
CREATE TABLE IF NOT EXISTS players (
  id CHAR(36) PRIMARY KEY,
  org_id CHAR(36) NOT NULL,
  external_id VARCHAR(255),
  display_name VARCHAR(255),
  email VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_org_external_id (org_id, external_id),
  FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE,
  INDEX idx_org_id (org_id)
);

-- Spins (Game history)
CREATE TABLE IF NOT EXISTS spins (
  id CHAR(36) PRIMARY KEY,
  org_id CHAR(36) NOT NULL,
  game_id CHAR(36) NOT NULL,
  player_id CHAR(36) NOT NULL,
  metadata JSON DEFAULT '{}',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE,
  FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
  FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE,
  INDEX idx_org_id (org_id),
  INDEX idx_game_id (game_id),
  INDEX idx_player_id (player_id)
);

-- Wins
CREATE TABLE IF NOT EXISTS wins (
  id CHAR(36) PRIMARY KEY,
  org_id CHAR(36) NOT NULL,
  spin_id CHAR(36) NOT NULL,
  prize_id CHAR(36),
  status VARCHAR(50) NOT NULL DEFAULT 'won' CHECK (status IN ('won', 'redeemed', 'canceled')),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  redeemed_at TIMESTAMP NULL,
  FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE,
  FOREIGN KEY (spin_id) REFERENCES spins(id) ON DELETE CASCADE,
  FOREIGN KEY (prize_id) REFERENCES prizes(id) ON DELETE SET NULL,
  INDEX idx_org_id (org_id),
  INDEX idx_spin_id (spin_id),
  INDEX idx_prize_id (prize_id)
);
