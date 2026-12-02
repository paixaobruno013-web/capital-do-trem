-- CAPITAL DO TREM — additive post moderation metadata
-- Existing posts remain pending until an authorized admin reviews them.
ALTER TABLE posts ADD COLUMN moderated_at TEXT;
ALTER TABLE posts ADD COLUMN moderated_by TEXT;
ALTER TABLE posts ADD COLUMN moderation_note TEXT NOT NULL DEFAULT '';
