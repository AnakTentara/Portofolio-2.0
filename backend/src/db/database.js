// Node.js v22.5+ ships with a built-in SQLite module — no native compilation needed.
const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs   = require('fs');

// Ensure data/ directory exists
const dataDir = path.join(__dirname, '../../data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = process.env.PORTFOLIO_DB_PATH || path.join(dataDir, 'portfolio.db');
const db     = new DatabaseSync(dbPath);

// Enable WAL mode for better performance
db.exec('PRAGMA journal_mode = WAL');

// Existing portfolio tables
db.exec(`
  CREATE TABLE IF NOT EXISTS download_stats (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    file_path      TEXT UNIQUE NOT NULL,
    file_name      TEXT NOT NULL,
    category       TEXT,
    download_count INTEGER DEFAULT 0,
    last_downloaded TIMESTAMP,
    created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS contacts (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT NOT NULL,
    email      TEXT NOT NULL,
    subject    TEXT NOT NULL,
    message    TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )
`);

// E-Haikal's! App Sync & Website Analytics Tables
db.exec(`
  CREATE TABLE IF NOT EXISTS savings_goals (
    id              TEXT PRIMARY KEY,
    title           TEXT NOT NULL,
    category        TEXT DEFAULT 'General',
    target_amount   INTEGER NOT NULL DEFAULT 0,
    current_amount  INTEGER NOT NULL DEFAULT 0,
    icon            TEXT DEFAULT 'wallet',
    color_hex       TEXT DEFAULT '#3B82F6',
    completed       INTEGER NOT NULL DEFAULT 0,
    completed_at    TEXT,
    completion_note TEXT DEFAULT '',
    updated_at      TEXT NOT NULL,
    deleted         INTEGER NOT NULL DEFAULT 0
  )
`);

for (const ddl of [
  'ALTER TABLE savings_goals ADD COLUMN completed INTEGER NOT NULL DEFAULT 0',
  'ALTER TABLE savings_goals ADD COLUMN completed_at TEXT',
  "ALTER TABLE savings_goals ADD COLUMN completion_note TEXT DEFAULT ''",
]) {
  try {
    db.exec(ddl);
  } catch {
    // Column already exists
  }
}

db.exec(`
  CREATE TABLE IF NOT EXISTS savings_transactions (
    id         TEXT PRIMARY KEY,
    goal_id    TEXT NOT NULL,
    amount     INTEGER NOT NULL,
    type       TEXT NOT NULL,
    note       TEXT DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted    INTEGER NOT NULL DEFAULT 0
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS debts (
    id          TEXT PRIMARY KEY,
    person_name TEXT NOT NULL,
    direction   TEXT NOT NULL,
    amount      INTEGER NOT NULL,
    paid_amount INTEGER NOT NULL DEFAULT 0,
    note        TEXT DEFAULT '',
    due_date    TEXT,
    settled     INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT NOT NULL,
    updated_at  TEXT NOT NULL,
    deleted     INTEGER NOT NULL DEFAULT 0
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS whiteboard_notes (
    id               TEXT PRIMARY KEY,
    title            TEXT NOT NULL,
    canvas_json      TEXT NOT NULL,
    background_style TEXT DEFAULT 'aurora',
    updated_at       TEXT NOT NULL,
    deleted          INTEGER NOT NULL DEFAULT 0
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS reminders (
    id            TEXT PRIMARY KEY,
    title         TEXT NOT NULL,
    note          TEXT DEFAULT '',
    kind          TEXT DEFAULT 'todo',
    due_at        TEXT,
    repeat_rule   TEXT DEFAULT 'none',
    priority      TEXT DEFAULT 'normal',
    completed     INTEGER NOT NULL DEFAULT 0,
    sound_enabled INTEGER NOT NULL DEFAULT 1,
    created_at    TEXT NOT NULL,
    updated_at    TEXT NOT NULL,
    deleted       INTEGER NOT NULL DEFAULT 0
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS app_preferences (
    key        TEXT PRIMARY KEY,
    value      TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS site_traffic_events (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    path         TEXT NOT NULL,
    visitor_hash TEXT,
    referrer     TEXT DEFAULT '',
    user_agent   TEXT DEFAULT '',
    created_at   TEXT NOT NULL
  )
`);

db.exec(`
  CREATE INDEX IF NOT EXISTS idx_traffic_created ON site_traffic_events(created_at)
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS uptime_checks (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    target_url  TEXT NOT NULL,
    status_code INTEGER DEFAULT 0,
    latency_ms  INTEGER DEFAULT 0,
    is_up       INTEGER NOT NULL DEFAULT 0,
    checked_at  TEXT NOT NULL
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS social_stats_cache (
    platform    TEXT PRIMARY KEY,
    handle      TEXT NOT NULL,
    followers   INTEGER NOT NULL DEFAULT 0,
    following   INTEGER NOT NULL DEFAULT 0,
    extra_label TEXT DEFAULT '',
    source      TEXT DEFAULT 'manual',
    updated_at  TEXT NOT NULL
  )
`);

// News daily cache keyed by Asia/Jakarta edition date (YYYY-MM-DD)
db.exec(`
  CREATE TABLE IF NOT EXISTS news_cache (
    edition_date TEXT PRIMARY KEY,
    payload_json TEXT NOT NULL,
    fetched_at   TEXT NOT NULL
  )
`);

// Haikaru Jarvis assistant sessions & context logs
// Kept separate from the relationship advisor so the assistant can evolve into
// the personal command center without mixing unrelated memories.
db.exec(`
  CREATE TABLE IF NOT EXISTS haikaru_sessions (
    id                TEXT PRIMARY KEY,
    channel           TEXT NOT NULL DEFAULT 'mobile',
    title             TEXT NOT NULL DEFAULT 'Sesi Baru',
    active_summary_id TEXT,
    total_messages    INTEGER NOT NULL DEFAULT 0,
    created_at        TEXT NOT NULL,
    updated_at        TEXT NOT NULL,
    deleted           INTEGER NOT NULL DEFAULT 0
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS haikaru_messages (
    id             TEXT PRIMARY KEY,
    session_id     TEXT NOT NULL,
    seq_num        INTEGER NOT NULL,
    role           TEXT NOT NULL,
    content        TEXT NOT NULL,
    source         TEXT NOT NULL DEFAULT 'text',
    metadata_json  TEXT NOT NULL DEFAULT '{}',
    token_estimate INTEGER NOT NULL DEFAULT 0,
    created_at     TEXT NOT NULL
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS haikaru_summaries (
    id              TEXT PRIMARY KEY,
    session_id      TEXT NOT NULL,
    covers_from_seq INTEGER NOT NULL,
    covers_to_seq   INTEGER NOT NULL,
    summary_text    TEXT NOT NULL,
    created_at      TEXT NOT NULL
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS haikaru_tool_logs (
    id               TEXT PRIMARY KEY,
    assistant_msg_id TEXT NOT NULL,
    tool_name        TEXT NOT NULL,
    args_json        TEXT NOT NULL DEFAULT '{}',
    result_summary   TEXT NOT NULL DEFAULT '',
    latency_ms       INTEGER NOT NULL DEFAULT 0,
    created_at       TEXT NOT NULL
  )
`);

db.exec(`CREATE INDEX IF NOT EXISTS idx_haikaru_messages_session ON haikaru_messages(session_id, seq_num)`);
db.exec(`CREATE INDEX IF NOT EXISTS idx_haikaru_sessions_updated ON haikaru_sessions(updated_at)`);

// Relationship Intelligence ("Ruang Kita") & Gemini Helium API-Rotator Tables
db.exec(`
  CREATE TABLE IF NOT EXISTS rel_profiles (
    id                 TEXT PRIMARY KEY,
    haikal_name        TEXT NOT NULL DEFAULT 'Haikal',
    haikal_style       TEXT NOT NULL DEFAULT 'Hangat, jujur, kadang langsung ke inti tapi penyayang',
    partner_name       TEXT NOT NULL DEFAULT 'Sayang',
    partner_notes      TEXT NOT NULL DEFAULT '',
    love_languages     TEXT NOT NULL DEFAULT 'Quality Time, Gifts, Words of Affirmation',
    red_lines          TEXT NOT NULL DEFAULT '',
    comfort_actions    TEXT NOT NULL DEFAULT '',
    updated_at         TEXT NOT NULL
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS rel_categories (
    id               TEXT PRIMARY KEY,
    parent_id        TEXT,
    name             TEXT NOT NULL,
    slug             TEXT NOT NULL,
    color_hex        TEXT NOT NULL DEFAULT '#2563EB',
    bg_color_hex     TEXT NOT NULL DEFAULT '',
    stroke_color_hex TEXT NOT NULL DEFAULT '',
    sort_order       INTEGER NOT NULL DEFAULT 0,
    updated_at       TEXT NOT NULL,
    deleted          INTEGER NOT NULL DEFAULT 0
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS rel_rules (
    id                TEXT PRIMARY KEY,
    category_id       TEXT NOT NULL,
    title             TEXT NOT NULL,
    trigger_condition TEXT NOT NULL DEFAULT '',
    mood_type         TEXT NOT NULL DEFAULT 'umum',
    polarity          TEXT NOT NULL DEFAULT 'MUST',
    required_action   TEXT NOT NULL DEFAULT '',
    forbidden_action  TEXT NOT NULL DEFAULT '',
    example_phrase    TEXT NOT NULL DEFAULT '',
    bg_color_hex      TEXT NOT NULL DEFAULT '',
    stroke_color_hex  TEXT NOT NULL DEFAULT '',
    severity          INTEGER NOT NULL DEFAULT 3,
    confidence        REAL NOT NULL DEFAULT 0.85,
    source_kind       TEXT NOT NULL DEFAULT 'manual',
    status            TEXT NOT NULL DEFAULT 'active',
    created_at        TEXT NOT NULL,
    updated_at        TEXT NOT NULL,
    deleted           INTEGER NOT NULL DEFAULT 0
  )
`);

for (const ddl of [
  "ALTER TABLE rel_categories ADD COLUMN bg_color_hex TEXT NOT NULL DEFAULT ''",
  "ALTER TABLE rel_categories ADD COLUMN stroke_color_hex TEXT NOT NULL DEFAULT ''",
  "ALTER TABLE rel_rules ADD COLUMN bg_color_hex TEXT NOT NULL DEFAULT ''",
  "ALTER TABLE rel_rules ADD COLUMN stroke_color_hex TEXT NOT NULL DEFAULT ''",
]) {
  try { db.exec(ddl); } catch {}
}

db.exec(`
  CREATE TABLE IF NOT EXISTS rel_wa_imports (
    id              TEXT PRIMARY KEY,
    batch_label     TEXT NOT NULL DEFAULT 'Batch Screenshot WA',
    image_count     INTEGER NOT NULL DEFAULT 0,
    extracted_msgs  INTEGER NOT NULL DEFAULT 0,
    extracted_rules INTEGER NOT NULL DEFAULT 0,
    status          TEXT NOT NULL DEFAULT 'processing',
    error_message   TEXT NOT NULL DEFAULT '',
    payload_json    TEXT NOT NULL DEFAULT '{}',
    created_at      TEXT NOT NULL,
    updated_at      TEXT NOT NULL
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS rel_wa_messages (
    id                TEXT PRIMARY KEY,
    import_id         TEXT NOT NULL,
    screenshot_index  INTEGER NOT NULL DEFAULT 0,
    sender            TEXT NOT NULL DEFAULT 'UNKNOWN',
    sender_confidence REAL NOT NULL DEFAULT 0.5,
    date_iso          TEXT NOT NULL DEFAULT '',
    time_text         TEXT NOT NULL DEFAULT '',
    media_type        TEXT NOT NULL DEFAULT 'text',
    quoted_text       TEXT NOT NULL DEFAULT '',
    body_text         TEXT NOT NULL DEFAULT '',
    seq_order         INTEGER NOT NULL DEFAULT 0,
    raw_signals_json  TEXT NOT NULL DEFAULT '{}'
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS rel_rule_evidence (
    id          TEXT PRIMARY KEY,
    rule_id     TEXT NOT NULL,
    wa_msg_id   TEXT,
    sender      TEXT NOT NULL DEFAULT '',
    quote_text  TEXT NOT NULL DEFAULT '',
    event_date  TEXT NOT NULL DEFAULT '',
    event_time  TEXT NOT NULL DEFAULT '',
    note        TEXT NOT NULL DEFAULT '',
    created_at  TEXT NOT NULL
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS rel_incidents (
    id             TEXT PRIMARY KEY,
    trigger_text   TEXT NOT NULL,
    mood_type      TEXT NOT NULL DEFAULT 'ngambek_ringan',
    severity       INTEGER NOT NULL DEFAULT 3,
    action_taken   TEXT NOT NULL DEFAULT '',
    outcome_worked INTEGER,
    created_at     TEXT NOT NULL,
    updated_at     TEXT NOT NULL
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS rel_chat_sessions (
    id                TEXT PRIMARY KEY,
    title             TEXT NOT NULL DEFAULT 'Sesi Baru',
    active_summary_id TEXT,
    total_messages    INTEGER NOT NULL DEFAULT 0,
    mood_tag          TEXT NOT NULL DEFAULT '',
    created_at        TEXT NOT NULL,
    updated_at        TEXT NOT NULL,
    deleted           INTEGER NOT NULL DEFAULT 0
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS rel_chat_messages (
    id                  TEXT PRIMARY KEY,
    session_id          TEXT NOT NULL,
    seq_num             INTEGER NOT NULL,
    role                TEXT NOT NULL,
    content             TEXT NOT NULL,
    mood_diagnosis_json TEXT NOT NULL DEFAULT '{}',
    citations_json      TEXT NOT NULL DEFAULT '[]',
    proposal_json       TEXT NOT NULL DEFAULT '{}',
    reorg_json          TEXT NOT NULL DEFAULT '{}',
    media_json          TEXT NOT NULL DEFAULT '[]',
    token_estimate      INTEGER NOT NULL DEFAULT 0,
    created_at          TEXT NOT NULL
  )
`);

try { db.exec("ALTER TABLE rel_chat_messages ADD COLUMN reorg_json TEXT NOT NULL DEFAULT '{}'"); } catch {}
try { db.exec("ALTER TABLE rel_chat_messages ADD COLUMN media_json TEXT NOT NULL DEFAULT '[]'"); } catch {}

db.exec(`
  CREATE TABLE IF NOT EXISTS rel_reorg_history (
    id           TEXT PRIMARY KEY,
    session_id   TEXT NOT NULL DEFAULT '',
    summary      TEXT NOT NULL DEFAULT '',
    changes_json TEXT NOT NULL DEFAULT '[]',
    before_json  TEXT NOT NULL DEFAULT '{}',
    reverted     INTEGER NOT NULL DEFAULT 0,
    created_at   TEXT NOT NULL
  )
`);

db.exec(`CREATE INDEX IF NOT EXISTS idx_rel_chat_msgs_sess ON rel_chat_messages(session_id, seq_num)`);

db.exec(`
  CREATE TABLE IF NOT EXISTS rel_chat_summaries (
    id              TEXT PRIMARY KEY,
    session_id      TEXT NOT NULL,
    covers_from_seq INTEGER NOT NULL,
    covers_to_seq   INTEGER NOT NULL,
    summary_json    TEXT NOT NULL DEFAULT '{}',
    summary_text    TEXT NOT NULL,
    created_at      TEXT NOT NULL
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS rel_tool_audit_logs (
    id               TEXT PRIMARY KEY,
    assistant_msg_id TEXT NOT NULL,
    tool_name        TEXT NOT NULL,
    args_json        TEXT NOT NULL DEFAULT '{}',
    result_summary   TEXT NOT NULL DEFAULT '',
    latency_ms       INTEGER NOT NULL DEFAULT 0,
    created_at       TEXT NOT NULL
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS ai_api_keys (
    id               TEXT PRIMARY KEY,
    label            TEXT NOT NULL,
    masked_key       TEXT NOT NULL,
    encrypted_secret TEXT NOT NULL,
    nonce_hex        TEXT NOT NULL,
    auth_tag_hex     TEXT NOT NULL,
    model_name       TEXT NOT NULL DEFAULT 'gemini-helium',
    rpm_limit        INTEGER NOT NULL DEFAULT 4,
    tpm_limit        INTEGER NOT NULL DEFAULT 245000,
    rpd_limit        INTEGER NOT NULL DEFAULT 19,
    status           TEXT NOT NULL DEFAULT 'ACTIVE',
    cooldown_until   INTEGER NOT NULL DEFAULT 0,
    last_error       TEXT NOT NULL DEFAULT '',
    enabled          INTEGER NOT NULL DEFAULT 1,
    last_used_at     TEXT NOT NULL DEFAULT '',
    created_at       TEXT NOT NULL
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS ai_key_usage_windows (
    id                   TEXT PRIMARY KEY,
    key_id               TEXT NOT NULL,
    pt_date              TEXT NOT NULL,
    rpd_used             INTEGER NOT NULL DEFAULT 0,
    total_tokens_today   INTEGER NOT NULL DEFAULT 0,
    rpm_timestamps_json  TEXT NOT NULL DEFAULT '[]',
    tpm_events_json      TEXT NOT NULL DEFAULT '[]',
    updated_at           TEXT NOT NULL
  )
`);

db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_ai_usage_key_pt ON ai_key_usage_windows(key_id, pt_date)`);

// Migrate the old internal alias to the official Gemini model ID.
try { db.exec("UPDATE ai_api_keys SET model_name = 'gemini-helium' WHERE model_name = 'gemini-3.8-flash'"); } catch {}

db.exec(`
  CREATE TABLE IF NOT EXISTS ai_request_ledger (
    id                   TEXT PRIMARY KEY,
    key_id               TEXT NOT NULL,
    task_type            TEXT NOT NULL,
    est_tokens           INTEGER NOT NULL DEFAULT 0,
    actual_input_tokens  INTEGER NOT NULL DEFAULT 0,
    actual_output_tokens INTEGER NOT NULL DEFAULT 0,
    total_tokens         INTEGER NOT NULL DEFAULT 0,
    latency_ms           INTEGER NOT NULL DEFAULT 0,
    http_status          INTEGER NOT NULL DEFAULT 0,
    error_code           TEXT NOT NULL DEFAULT '',
    created_at           TEXT NOT NULL
  )
`);

// Seed default social cache rows if empty
const seedSocial = db.prepare(`
  INSERT OR IGNORE INTO social_stats_cache (platform, handle, followers, following, extra_label, source, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?)
`);
const nowIso = new Date().toISOString();
seedSocial.run('tiktok', '@shakaru25', 0, 0, 'Followers', 'unverified', nowIso);
seedSocial.run('instagram', '@haikal_mabrur', 0, 0, 'Followers', 'unverified', nowIso);
seedSocial.run('youtube', '@AnakTentaraIDN', 0, 0, 'Subscribers', 'unverified', nowIso);

// Seed default remote app preferences managed via /dash
const seedPref = db.prepare(`
  INSERT OR IGNORE INTO app_preferences (key, value, updated_at)
  VALUES (?, ?, ?)
`);
seedPref.run('weather_city', 'Muara Enim', nowIso);
seedPref.run('weather_lat', '-3.6667', nowIso);
seedPref.run('weather_lon', '103.7500', nowIso);
seedPref.run('social_tiktok', '@shakaru25', nowIso);
seedPref.run('social_instagram', '@haikal_mabrur', nowIso);
seedPref.run('social_youtube', '@AnakTentaraIDN', nowIso);
seedPref.run('spotify_client_id', '', nowIso);
seedPref.run(
  'favorite_apps',
  JSON.stringify([
    'com.spotify.music',
    'com.whatsapp',
    'com.instagram.android',
    'com.google.android.youtube',
    'com.zhiliaoapp.musically',
  ]),
  nowIso,
);
seedPref.run(
  'news_categories',
  JSON.stringify(['Teknologi & AI', 'Coding & Dev', 'Finansial', 'Berita Indonesia']),
  nowIso,
);
seedPref.run('device_apps_catalog', '[]', nowIso);
seedPref.run('place_school', '', nowIso);
seedPref.run('app_theme_dark', 'true', nowIso);
seedPref.run('apk_version_name', '1.0.0', nowIso);
seedPref.run('apk_version_code', '3', nowIso);

/**
 * node:sqlite uses a slightly different prepared-statement API vs better-sqlite3.
 * We wrap it so the rest of the code (routes) can call .prepare(...).run(...)
 * and .prepare(...).get(...) / .prepare(...).all() — same surface as better-sqlite3.
 */
const originalPrepare = db.prepare.bind(db);
db.prepare = (sql) => {
  const stmt = originalPrepare(sql);
  return {
    run:  (...args) => stmt.run(...args),
    get:  (...args) => stmt.get(...args),
    all:  (...args) => stmt.all(...args),
  };
};

console.log(`[DB] SQLite database ready at: ${dbPath}`);

module.exports = db;
