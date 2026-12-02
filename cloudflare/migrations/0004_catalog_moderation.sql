-- Add audit metadata to the remaining admin-reviewed content queues.
ALTER TABLE artists ADD COLUMN moderated_at TEXT;
ALTER TABLE artists ADD COLUMN moderated_by TEXT;
ALTER TABLE artists ADD COLUMN moderation_note TEXT NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN moderated_at TEXT;
ALTER TABLE events ADD COLUMN moderated_by TEXT;
ALTER TABLE events ADD COLUMN moderation_note TEXT NOT NULL DEFAULT '';
