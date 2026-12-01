-- CAPITAL DO TREM — D1 migration 0002
-- Completes the eight missing table definitions identified in the Supabase snapshot.
-- This adds data structures only; it does not enable calls, supporter features,
-- private media delivery, or discussion APIs. Worker authorization is still required.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS calls (
  id TEXT PRIMARY KEY,
  room_name TEXT NOT NULL UNIQUE,
  conversation_id TEXT REFERENCES private_conversations(id) ON DELETE SET NULL,
  initiator_id TEXT NOT NULL,
  call_type TEXT NOT NULL CHECK(call_type IN ('audio','video')),
  status TEXT NOT NULL DEFAULT 'ringing'
    CHECK(status IN ('ringing','active','ended','cancelled','failed')),
  max_participants INTEGER NOT NULL DEFAULT 4 CHECK(max_participants = 4),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  started_at TEXT,
  ended_at TEXT,
  ended_reason TEXT CHECK(ended_reason IS NULL OR length(ended_reason) <= 120)
);
CREATE INDEX IF NOT EXISTS calls_initiator_created_idx ON calls(initiator_id,created_at DESC);
CREATE INDEX IF NOT EXISTS calls_conversation_created_idx ON calls(conversation_id,created_at DESC) WHERE conversation_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS calls_status_created_idx ON calls(status,created_at DESC);

CREATE TABLE IF NOT EXISTS call_participants (
  id TEXT PRIMARY KEY,
  call_id TEXT NOT NULL REFERENCES calls(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'participant' CHECK(role IN ('host','participant')),
  state TEXT NOT NULL DEFAULT 'invited'
    CHECK(state IN ('invited','ringing','joined','declined','left','missed','failed')),
  invited_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  joined_at TEXT,
  left_at TEXT,
  outcome TEXT CHECK(outcome IS NULL OR length(outcome) <= 80),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(call_id,user_id)
);
CREATE INDEX IF NOT EXISTS call_participants_user_state_idx ON call_participants(user_id,state);
CREATE INDEX IF NOT EXISTS call_participants_call_state_idx ON call_participants(call_id,state);

CREATE TABLE IF NOT EXISTS call_invites (
  id TEXT PRIMARY KEY,
  call_id TEXT NOT NULL REFERENCES calls(id) ON DELETE CASCADE,
  invited_user_id TEXT,
  token_hash TEXT UNIQUE,
  created_by TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  approved_at TEXT,
  revoked_at TEXT,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK(invited_user_id IS NOT NULL OR token_hash IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS call_invites_call_expiry_idx ON call_invites(call_id,expires_at);

CREATE TABLE IF NOT EXISTS private_gallery_items (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  storage_path TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL CHECK(mime_type IN ('image/jpeg','image/png','image/webp','video/mp4','video/webm')),
  file_size INTEGER NOT NULL CHECK(file_size > 0 AND file_size <= 20971520),
  consent_confirmed INTEGER NOT NULL DEFAULT 0 CHECK(consent_confirmed = 1),
  sender_display_name TEXT NOT NULL DEFAULT 'Participante',
  sender_username TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  expires_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now','+48 hours'))
);
CREATE INDEX IF NOT EXISTS private_gallery_items_expiry_idx ON private_gallery_items(expires_at);
CREATE INDEX IF NOT EXISTS private_gallery_items_user_idx ON private_gallery_items(user_id,created_at DESC);

CREATE TABLE IF NOT EXISTS supporter_media (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  media_type TEXT NOT NULL CHECK(media_type IN ('image','video')),
  media_url TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1)),
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS supporter_media_created_by_idx ON supporter_media(created_by);

CREATE TABLE IF NOT EXISTS discussion_topics (
  id TEXT PRIMARY KEY,
  creator_id TEXT NOT NULL,
  title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 3 AND 80),
  description TEXT NOT NULL DEFAULT '' CHECK(length(description) <= 400),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS discussion_topics_created_idx ON discussion_topics(created_at DESC);

CREATE TABLE IF NOT EXISTS discussion_topic_members (
  topic_id TEXT NOT NULL REFERENCES discussion_topics(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  joined_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY(topic_id,user_id)
);
CREATE INDEX IF NOT EXISTS discussion_topic_members_user_idx ON discussion_topic_members(user_id,joined_at DESC);

CREATE TABLE IF NOT EXISTS discussion_topic_messages (
  id TEXT PRIMARY KEY,
  topic_id TEXT NOT NULL REFERENCES discussion_topics(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL,
  content TEXT NOT NULL CHECK(length(trim(content)) BETWEEN 1 AND 1000),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS discussion_topic_messages_topic_created_idx ON discussion_topic_messages(topic_id,created_at);
