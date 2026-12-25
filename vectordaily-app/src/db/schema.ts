export const SCHEMA_VERSION = 1;

export const CREATE_TABLES_SQL = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS user_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  current_level INTEGER NOT NULL DEFAULT 0,
  xp INTEGER NOT NULL DEFAULT 0,
  streak INTEGER NOT NULL DEFAULT 0,
  best_streak INTEGER NOT NULL DEFAULT 0,
  freezes INTEGER NOT NULL DEFAULT 1,
  last_daily_date TEXT,
  daily_reminder_time TEXT NOT NULL DEFAULT '20:00',
  content_version TEXT NOT NULL DEFAULT '0.0.0'
);

CREATE TABLE IF NOT EXISTS level_mastery (
  level_id INTEGER PRIMARY KEY,
  mastery_points INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'locked' CHECK (status IN ('locked', 'in_progress', 'completed', 'skipped')),
  exam_attempts INTEGER NOT NULL DEFAULT 0,
  ascension_remediation_needed INTEGER NOT NULL DEFAULT 0,
  skip_cooldown_until TEXT,
  skip_practice_since_fail INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS subtopic_progress (
  level_id INTEGER NOT NULL,
  subtopic_id TEXT NOT NULL,
  agile_solved INTEGER NOT NULL DEFAULT 0,
  notebook_solved INTEGER NOT NULL DEFAULT 0,
  deep_solved INTEGER NOT NULL DEFAULT 0,
  last_practiced_at TEXT,
  PRIMARY KEY (level_id, subtopic_id)
);

CREATE TABLE IF NOT EXISTS error_vault (
  id TEXT PRIMARY KEY,
  exercise_id TEXT NOT NULL,
  level_id INTEGER NOT NULL,
  subtopic_id TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('github', 'parametric')),
  next_review_at TEXT NOT NULL,
  times_failed INTEGER NOT NULL DEFAULT 1,
  resolved INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS activity_log (
  date_iso TEXT PRIMARY KEY,
  daily_completed INTEGER NOT NULL DEFAULT 0,
  problems_solved INTEGER NOT NULL DEFAULT 0,
  xp_earned INTEGER NOT NULL DEFAULT 0,
  freeze_used INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS cached_exercises (
  id TEXT PRIMARY KEY,
  level_id INTEGER NOT NULL,
  subtopic_id TEXT NOT NULL,
  difficulty TEXT NOT NULL CHECK (difficulty IN ('agile', 'notebook', 'deep')),
  type TEXT NOT NULL,
  json_payload TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cached_notes (
  level_id INTEGER PRIMARY KEY,
  markdown_content TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cached_curriculum (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  version TEXT NOT NULL,
  json_payload TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cached_exams (
  level_id INTEGER PRIMARY KEY,
  json_payload TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
`;
