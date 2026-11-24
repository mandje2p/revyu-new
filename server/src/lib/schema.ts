import { query } from "./db.js";

/**
 * Met à niveau le schéma MySQL au démarrage (idempotent) : crée les tables et
 * colonnes attendues par le frontend qui manquent au schéma initial (001_init.sql).
 */

type ColumnSpec = [table: string, column: string, definition: string];

const TABLES: string[] = [
  `CREATE TABLE IF NOT EXISTS org_billing_subscriptions (
    id CHAR(36) PRIMARY KEY,
    org_id CHAR(36) NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS prospect_imports (
    id CHAR(36) PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    full_name VARCHAR(255),
    phone VARCHAR(50),
    company VARCHAR(255),
    notes TEXT,
    contacted BOOLEAN DEFAULT false,
    merged_user_id CHAR(36),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  )`,
];

TABLES.push(`CREATE TABLE IF NOT EXISTS win_redemptions (
    id CHAR(36) PRIMARY KEY,
    org_id CHAR(36) NOT NULL,
    win_id CHAR(36) NOT NULL,
    token VARCHAR(100) NOT NULL UNIQUE,
    issued_to_email VARCHAR(255) NULL,
    issued_to_full_name VARCHAR(255) NULL,
    issued_to_phone VARCHAR(50) NULL,
    issued_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    redeemed_at TIMESTAMP NULL,
    INDEX idx_win_id (win_id),
    FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE,
    FOREIGN KEY (win_id) REFERENCES wins(id) ON DELETE CASCADE
  )`);

TABLES.push(`CREATE TABLE IF NOT EXISTS auth_tokens (
    id CHAR(36) PRIMARY KEY,
    user_id CHAR(36) NOT NULL,
    type VARCHAR(20) NOT NULL,
    token_hash CHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMP NOT NULL,
    used_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_user_type (user_id, type),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`);

// Journal des messages WhatsApp envoyés depuis le CRM (traçabilité + anti double-envoi).
TABLES.push(`CREATE TABLE IF NOT EXISTS whatsapp_messages (
    id CHAR(36) PRIMARY KEY,
    org_id CHAR(36) NOT NULL,
    player_id CHAR(36) NOT NULL,
    sent_by CHAR(36) NULL,
    template VARCHAR(50) NOT NULL,
    wa_message_id VARCHAR(255) NULL,
    status VARCHAR(20) NOT NULL,
    error TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_wa_player_template (player_id, template, created_at),
    INDEX idx_wa_org (org_id),
    FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE,
    FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
  )`);

const COLUMNS: ColumnSpec[] = [
  ["users", "email_verified_at", "TIMESTAMP NULL"],
  ["users", "last_login_at", "TIMESTAMP NULL"],
  // Identifiant Google (sub) des comptes connectés via « Continuer avec Google ».
  ["users", "google_id", "VARCHAR(64) NULL"],
  ["configs", "key", "VARCHAR(100) NULL"],
  ["profiles", "phone", "VARCHAR(50) NULL"],
  ["profiles", "phone_verified_at", "TIMESTAMP NULL"],
  ["profiles", "full_name", "VARCHAR(255) NULL"],
  // Ordre d'affichage des gains (réinsérés en lot avec le même created_at).
  ["prizes", "position", "INT NULL"],
  ["players", "full_name", "VARCHAR(255) NULL"],
  ["players", "phone", "VARCHAR(50) NULL"],
  ["players", "tel", "VARCHAR(50) NULL"],
  ["players", "prenom", "VARCHAR(255) NULL"],
  ["players", "nom", "VARCHAR(255) NULL"],
  // Consentement WhatsApp : posé uniquement côté serveur (case à cocher de la roue).
  ["players", "whatsapp_consent_at", "TIMESTAMP NULL"],
  ["players", "whatsapp_consent_source", "VARCHAR(30) NULL"],
  ["org_billing_subscriptions", "stripe_customer_id", "VARCHAR(100) NULL"],
  ["org_billing_subscriptions", "stripe_subscription_id", "VARCHAR(100) NULL"],
  ["org_billing_subscriptions", "stripe_checkout_session_id", "VARCHAR(255) NULL"],
  ["org_billing_subscriptions", "stripe_price_id", "VARCHAR(100) NULL"],
  ["org_billing_subscriptions", "stripe_product_id", "VARCHAR(100) NULL"],
  ["org_billing_subscriptions", "plan_name", "VARCHAR(100) NULL"],
  ["org_billing_subscriptions", "subscription_status", "VARCHAR(50) NULL"],
  ["org_billing_subscriptions", "amount_cents", "INT NULL"],
  ["org_billing_subscriptions", "currency", "VARCHAR(10) NULL"],
  ["org_billing_subscriptions", "billing_interval", "VARCHAR(20) NULL"],
  ["org_billing_subscriptions", "cancel_at_period_end", "BOOLEAN DEFAULT false"],
  ["org_billing_subscriptions", "current_period_end", "TIMESTAMP NULL"],
  ["org_billing_subscriptions", "next_billing_at", "TIMESTAMP NULL"],
  ["org_billing_subscriptions", "checkout_completed_at", "TIMESTAMP NULL"],
  ["org_billing_subscriptions", "latest_invoice_status", "VARCHAR(50) NULL"],
  ["org_billing_subscriptions", "last_webhook_received_at", "TIMESTAMP NULL"],
  ["org_billing_subscriptions", "current_period_start", "TIMESTAMP NULL"],
  ["org_billing_subscriptions", "latest_invoice_id", "VARCHAR(100) NULL"],
  ["org_billing_subscriptions", "last_webhook_event_id", "VARCHAR(100) NULL"],
  ["org_billing_subscriptions", "last_webhook_event_type", "VARCHAR(100) NULL"],
];

// Leads récupérés par l'assistant de la landing (chatbot).
TABLES.push(`CREATE TABLE IF NOT EXISTS chat_leads (
    id CHAR(36) PRIMARY KEY,
    email VARCHAR(255) NOT NULL,
    name VARCHAR(255) NULL,
    business VARCHAR(255) NULL,
    phone VARCHAR(50) NULL,
    need VARCHAR(255) NULL,
    source VARCHAR(40) NOT NULL DEFAULT 'chatbot',
    transcript TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_email (email)
  )`);

// Commandes de supports physiques (flyers + support bois, plaques aluminium gravées).
TABLES.push(`CREATE TABLE IF NOT EXISTS flyer_orders (
    id CHAR(36) PRIMARY KEY,
    org_id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    support VARCHAR(20) NOT NULL,
    design VARCHAR(40) NOT NULL,
    quantity INT NOT NULL,
    free_quantity INT NOT NULL DEFAULT 0,
    delivery_address VARCHAR(500) NOT NULL,
    contact_phone VARCHAR(50) NULL,
    play_url VARCHAR(500) NULL,
    logo_data_url MEDIUMTEXT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_org (org_id)
  )`);
// Suivi des commandes côté super admin (nouvelle commande vue, date du dernier changement de statut).
COLUMNS.push(["flyer_orders", "seen_by_admin_at", "TIMESTAMP NULL"], ["flyer_orders", "status_updated_at", "TIMESTAMP NULL"]);

// Réponses validées aux avis Google (un avis = une réponse par organisation).
TABLES.push(`CREATE TABLE IF NOT EXISTS review_replies (
    id CHAR(36) PRIMARY KEY,
    org_id CHAR(36) NOT NULL,
    review_id VARCHAR(255) NOT NULL,
    reply TEXT NOT NULL,
    source VARCHAR(20) NOT NULL DEFAULT 'manual',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uniq_org_review (org_id, review_id)
  )`);

// Fiche Google Business Profile reliée par l'établissement (jeton de rafraîchissement chiffré).
TABLES.push(`CREATE TABLE IF NOT EXISTS google_business_connections (
    org_id CHAR(36) PRIMARY KEY,
    connected_by CHAR(36) NULL,
    google_email VARCHAR(255) NULL,
    refresh_token_enc TEXT NOT NULL,
    account_name VARCHAR(100) NULL,
    location_name VARCHAR(100) NULL,
    location_title VARCHAR(255) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE
  )`);

// Note et nombre d'avis Google relevés chaque semaine, pour calculer l'évolution dans le récap hebdo.
TABLES.push(`CREATE TABLE IF NOT EXISTS google_review_snapshots (
    id CHAR(36) PRIMARY KEY,
    org_id CHAR(36) NOT NULL,
    rating DECIMAL(3,2) NULL,
    total_count INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_org_created (org_id, created_at)
  )`);

// Relances envoyées par le super admin (anti-doublon et historique).
TABLES.push(`CREATE TABLE IF NOT EXISTS account_reminders (
    id CHAR(36) PRIMARY KEY,
    user_id CHAR(36) NOT NULL,
    kind VARCHAR(20) NOT NULL,
    sent_by VARCHAR(255) NULL,
    sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_user_sent (user_id, sent_at)
  )`);

// Nina Fidélité : un document JSON par compte (tableau de bord), l'index des programmes et des clients
// pour les pages publiques, et les iPhone qui ont ajouté une carte Apple Wallet.
TABLES.push(`CREATE TABLE IF NOT EXISTS fidelite_docs (
    org_id CHAR(36) PRIMARY KEY,
    rev INT NOT NULL,
    data LONGTEXT NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE
  )`);

TABLES.push(`CREATE TABLE IF NOT EXISTS fidelite_refs (
    ref VARCHAR(80) PRIMARY KEY,
    org_id CHAR(36) NOT NULL,
    INDEX idx_fidelite_refs_org (org_id)
  )`);

TABLES.push(`CREATE TABLE IF NOT EXISTS fidelite_wallet_devices (
    device_id VARCHAR(128) NOT NULL,
    serial VARCHAR(80) NOT NULL,
    org_id CHAR(36) NOT NULL,
    push_token VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (device_id, serial),
    INDEX idx_fidelite_devices_org (org_id)
  )`);

TABLES.push(`CREATE TABLE IF NOT EXISTS fidelite_wallet_passes (
    serial VARCHAR(80) PRIMARY KEY,
    org_id CHAR(36) NOT NULL,
    fingerprint TEXT NOT NULL,
    updated_ms BIGINT NOT NULL,
    INDEX idx_fidelite_passes_org (org_id)
  )`);

// Accès « serveur » de Nina Fidélité (QR code, lien d'invitation, e-mail et mot de passe) :
// seules les empreintes des secrets sont gardées ; un serveur peut être connecté sur plusieurs téléphones.
TABLES.push(`CREATE TABLE IF NOT EXISTS fidelite_staff (
    id VARCHAR(40) PRIMARY KEY,
    org_id CHAR(36) NOT NULL,
    name VARCHAR(60) NOT NULL,
    email VARCHAR(120) NULL UNIQUE,
    password_hash VARCHAR(100) NULL,
    code_hash CHAR(64) NULL,
    code_expires BIGINT NULL,
    invite_hash CHAR(64) NULL,
    invite_expires BIGINT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_fidelite_staff_org (org_id),
    INDEX idx_fidelite_staff_code (code_hash),
    INDEX idx_fidelite_staff_invite (invite_hash),
    FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE
  )`);

TABLES.push(`CREATE TABLE IF NOT EXISTS fidelite_staff_sessions (
    token_hash CHAR(64) PRIMARY KEY,
    staff_id VARCHAR(40) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_fidelite_staff_sessions_staff (staff_id),
    FOREIGN KEY (staff_id) REFERENCES fidelite_staff(id) ON DELETE CASCADE
  )`);

export async function ensureSchema(): Promise<void> {
  // Une seule requête de lecture : on ne modifie la base que si quelque chose manque.
  const existing = (await query(
    "SELECT TABLE_NAME AS t, COLUMN_NAME AS c, COLUMN_TYPE AS type, IS_NULLABLE AS nullable FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE()"
  )) as { t: string; c: string; type: string; nullable: string }[];
  const columns = new Map(existing.map((row) => [`${row.t}.${row.c}`, row]));
  const tables = new Set(existing.map((row) => row.t));

  for (const sql of TABLES) {
    const name = /CREATE TABLE IF NOT EXISTS (\w+)/.exec(sql)?.[1];
    if (name && tables.has(name)) continue;
    await query(sql);
    console.log(`🛠️  Created table ${name}`);
  }

  for (const [table, column, definition] of COLUMNS) {
    if (columns.has(`${table}.${column}`)) continue;
    await query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
    console.log(`🛠️  Added column ${table}.${column}`);
    if (table === "users" && column === "email_verified_at") {
      // Les comptes créés avant la confirmation par email restent accessibles.
      await query("UPDATE users SET email_verified_at = COALESCE(created_at, NOW())");
    }
  }

  // Les probabilités sont stockées en fraction (0..1) mais DECIMAL(5,4) est trop juste.
  if (columns.get("prizes.probability")?.type.toLowerCase() !== "decimal(7,4)") {
    await query("ALTER TABLE prizes MODIFY probability DECIMAL(7,4) NULL");
  }
  // Les configs d'organisation n'ont pas forcément de jeu associé.
  if (columns.get("configs.game_id")?.nullable !== "YES") {
    await query("ALTER TABLE configs MODIFY game_id CHAR(36) NULL");
  }
}
