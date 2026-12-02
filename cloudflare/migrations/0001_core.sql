-- CAPITAL DO TREM — Cloudflare D1 foundation
-- Port of verified core entities from supabase/schema.sql and selected migrations.
-- D1 is private to the Worker. Never expose these tables directly to the browser.
-- User IDs are opaque strings issued by the future authentication provider.
-- This migration does NOT migrate existing Supabase data and is not yet deployed.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS profiles (
  user_id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL DEFAULT '' CHECK(length(display_name) <= 80),
  account_type TEXT NOT NULL DEFAULT 'user' CHECK(account_type IN ('user','artist')),
  bio TEXT NOT NULL DEFAULT '' CHECK(length(bio) <= 500),
  city TEXT NOT NULL DEFAULT '' CHECK(length(city) <= 100),
  is_public INTEGER NOT NULL DEFAULT 0 CHECK(is_public IN (0,1)),
  avatar_type TEXT NOT NULL DEFAULT 'default' CHECK(avatar_type IN ('default','photo','character')),
  avatar_url TEXT, avatar_path TEXT, avatar_data TEXT, cover_url TEXT, cover_path TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS admin_users (
  user_id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS artists (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL UNIQUE,
  artist_name TEXT NOT NULL CHECK(length(artist_name) BETWEEN 2 AND 100),
  style TEXT NOT NULL DEFAULT '' CHECK(length(style) <= 80),
  city TEXT NOT NULL DEFAULT '' CHECK(length(city) <= 100),
  instagram TEXT NOT NULL DEFAULT '' CHECK(length(instagram) <= 120),
  youtube TEXT NOT NULL DEFAULT '' CHECK(length(youtube) <= 240),
  bio TEXT NOT NULL DEFAULT '' CHECK(length(bio) <= 1500), photo_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','published','rejected')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS artists_status_created_idx ON artists(status,created_at DESC);
CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY, title TEXT NOT NULL CHECK(length(title) BETWEEN 2 AND 120),
  event_date TEXT NOT NULL, event_time TEXT,
  address TEXT NOT NULL CHECK(length(address) BETWEEN 3 AND 240),
  category TEXT NOT NULL DEFAULT 'show' CHECK(category IN ('show','evento','acao-social','outro')),
  description TEXT NOT NULL DEFAULT '' CHECK(length(description) <= 2000),
  contact TEXT NOT NULL DEFAULT '' CHECK(length(contact) <= 120), poster_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','published','rejected')),
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS events_status_date_idx ON events(status,event_date,event_time);
CREATE TABLE IF NOT EXISTS posts (
  id TEXT PRIMARY KEY, author_id TEXT NOT NULL,
  content TEXT NOT NULL CHECK(length(content) BETWEEN 1 AND 1500),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','published','rejected')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS posts_status_created_idx ON posts(status,created_at DESC);
CREATE INDEX IF NOT EXISTS posts_author_created_idx ON posts(author_id,created_at DESC);
CREATE TABLE IF NOT EXISTS site_settings (
  setting_key TEXT PRIMARY KEY, setting_value TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS songs (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL,
  title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 120),
  artist_name TEXT NOT NULL CHECK(length(artist_name) BETWEEN 1 AND 100),
  producer_name TEXT NOT NULL DEFAULT '' CHECK(length(producer_name) <= 100),
  description TEXT NOT NULL DEFAULT '' CHECK(length(description) <= 1000),
  storage_path TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL CHECK(mime_type IN ('audio/mpeg','audio/mp4','audio/aac','audio/wav','audio/ogg','audio/x-wav')),
  file_size INTEGER NOT NULL CHECK(file_size > 0 AND file_size <= 52428800),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','published','rejected')),
  rights_confirmed_at TEXT, moderated_at TEXT, moderated_by TEXT,
  moderation_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS songs_status_created_idx ON songs(status,created_at DESC);
CREATE INDEX IF NOT EXISTS songs_user_created_idx ON songs(user_id,created_at DESC);
CREATE TABLE IF NOT EXISTS song_likes (
  song_id TEXT NOT NULL REFERENCES songs(id) ON DELETE CASCADE, user_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY(song_id,user_id)
);
CREATE TABLE IF NOT EXISTS song_comments (
  id TEXT PRIMARY KEY, song_id TEXT NOT NULL REFERENCES songs(id) ON DELETE CASCADE, author_id TEXT NOT NULL,
  author_name TEXT NOT NULL DEFAULT 'Usuário Uai',
  content TEXT NOT NULL CHECK(length(content) BETWEEN 1 AND 1000),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS song_comments_song_created_idx ON song_comments(song_id,created_at);
CREATE TABLE IF NOT EXISTS chat_messages (
  id TEXT PRIMARY KEY, author_id TEXT NOT NULL,
  author_name TEXT NOT NULL DEFAULT 'Usuário Uai',
  content TEXT NOT NULL CHECK(length(content) BETWEEN 1 AND 1000),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  author_avatar_type TEXT NOT NULL DEFAULT 'default' CHECK(author_avatar_type IN ('default','photo','character')),
  author_avatar_url TEXT, author_avatar_data TEXT, edited_at TEXT
);
CREATE INDEX IF NOT EXISTS chat_messages_created_idx ON chat_messages(created_at DESC);
CREATE TABLE IF NOT EXISTS private_conversations (
  id TEXT PRIMARY KEY, participant_one TEXT NOT NULL, participant_two TEXT NOT NULL,
  initiated_by TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','declined')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK(participant_one <> participant_two), CHECK(participant_one < participant_two),
  CHECK(initiated_by IN (participant_one,participant_two)),
  UNIQUE(participant_one,participant_two)
);
CREATE INDEX IF NOT EXISTS private_conversations_one_idx ON private_conversations(participant_one,status,updated_at DESC);
CREATE INDEX IF NOT EXISTS private_conversations_two_idx ON private_conversations(participant_two,status,updated_at DESC);
CREATE TABLE IF NOT EXISTS private_messages (
  id TEXT PRIMARY KEY, conversation_id TEXT NOT NULL REFERENCES private_conversations(id) ON DELETE CASCADE, sender_id TEXT NOT NULL,
  content TEXT NOT NULL CHECK(length(content) BETWEEN 1 AND 2000),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS private_messages_conversation_created_idx ON private_messages(conversation_id,created_at);
CREATE TABLE IF NOT EXISTS private_blocks (
  blocker_id TEXT NOT NULL, blocked_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY(blocker_id,blocked_id), CHECK(blocker_id <> blocked_id)
);
CREATE INDEX IF NOT EXISTS private_blocks_blocked_idx ON private_blocks(blocked_id);
CREATE TABLE IF NOT EXISTS admin_stories (
  id TEXT PRIMARY KEY, created_by TEXT NOT NULL, media_path TEXT NOT NULL, media_url TEXT NOT NULL,
  media_type TEXT NOT NULL CHECK(media_type IN ('image','video')),
  caption TEXT NOT NULL DEFAULT '' CHECK(length(caption) <= 280),
  published INTEGER NOT NULL DEFAULT 1 CHECK(published IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS admin_stories_expiration_idx ON admin_stories(published,expires_at);
CREATE TABLE IF NOT EXISTS user_stories (
  id TEXT PRIMARY KEY, author_id TEXT NOT NULL,
  display_name TEXT NOT NULL DEFAULT 'Usuário Uai' CHECK(length(display_name) <= 80),
  username TEXT NOT NULL DEFAULT '' CHECK(length(username) <= 32), avatar_url TEXT,
  media_path TEXT NOT NULL, media_url TEXT NOT NULL,
  media_type TEXT NOT NULL CHECK(media_type IN ('image','video')),
  caption TEXT NOT NULL DEFAULT '' CHECK(length(caption) <= 280),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS user_stories_expiration_created_idx ON user_stories(expires_at,created_at);
CREATE TABLE IF NOT EXISTS playlists (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL,
  name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 60),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS playlists_owner_name_unique ON playlists(user_id,lower(name));
CREATE INDEX IF NOT EXISTS playlists_owner_updated_idx ON playlists(user_id,updated_at DESC);
CREATE TABLE IF NOT EXISTS playlist_songs (
  playlist_id TEXT NOT NULL REFERENCES playlists(id) ON DELETE CASCADE, song_id TEXT NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0 CHECK(position >= 0),
  added_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY(playlist_id,song_id)
);
CREATE INDEX IF NOT EXISTS playlist_songs_order_idx ON playlist_songs(playlist_id,position,added_at);
CREATE TABLE IF NOT EXISTS post_likes (
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE, user_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY(post_id,user_id)
);
CREATE TABLE IF NOT EXISTS post_comments (
  id TEXT PRIMARY KEY, post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE, author_id TEXT NOT NULL,
  author_name TEXT NOT NULL DEFAULT 'Usuário Uai',
  content TEXT NOT NULL CHECK(length(content) BETWEEN 1 AND 1000),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS post_comments_post_created_idx ON post_comments(post_id,created_at);
CREATE TABLE IF NOT EXISTS saved_posts (
  user_id TEXT NOT NULL, post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY(user_id,post_id)
);
CREATE TABLE IF NOT EXISTS post_mentions (
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE, mentioned_user_id TEXT NOT NULL, mentioned_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY(post_id,mentioned_user_id), CHECK(mentioned_user_id <> mentioned_by)
);
CREATE INDEX IF NOT EXISTS post_mentions_user_created_idx ON post_mentions(mentioned_user_id,created_at DESC);
CREATE TABLE IF NOT EXISTS chat_group_members (
  user_id TEXT PRIMARY KEY,
  joined_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')), left_at TEXT
);
CREATE INDEX IF NOT EXISTS chat_group_members_active_idx ON chat_group_members(user_id) WHERE left_at IS NULL;
CREATE TABLE IF NOT EXISTS app_installations (
  installation_id TEXT PRIMARY KEY,
  first_seen_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS user_presence (
  user_id TEXT PRIMARY KEY,
  last_seen_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
