from pathlib import Path
import sqlite3

migration_dir = Path("cloudflare/migrations")
migrations = sorted(migration_dir.glob("*.sql"))
assert len(migrations) == 4, f"Esperadas 4 migrations D1, encontradas {len(migrations)}"
db = sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys = ON")
for migration_path in migrations:
    db.executescript(migration_path.read_text(encoding="utf-8"))
    print(f"OK: {migration_path.name} executada")

expected = {
    "profiles", "admin_users", "artists", "events", "posts", "site_settings",
    "songs", "song_likes", "song_comments", "chat_messages",
    "private_conversations", "private_messages", "private_blocks",
    "admin_stories", "user_stories", "playlists", "playlist_songs",
    "post_likes", "post_comments", "saved_posts", "post_mentions",
    "chat_group_members", "app_installations", "user_presence",
    "calls", "call_participants", "call_invites", "private_gallery_items",
    "supporter_media", "discussion_topics", "discussion_topic_members",
    "discussion_topic_messages",
}
actual = {
    row[0] for row in db.execute(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
    )
}
missing = expected - actual
unexpected = actual - expected
assert not missing, f"Tabelas ausentes: {sorted(missing)}"
assert not unexpected, f"Tabelas inesperadas: {sorted(unexpected)}"
assert len(actual) == 32, f"Esperadas 32 tabelas, encontradas {len(actual)}"
post_columns = {row[1] for row in db.execute("PRAGMA table_info(posts)")}
required_post_columns = {"moderated_at", "moderated_by", "moderation_note"}
assert required_post_columns <= post_columns, f"Campos de moderação ausentes: {sorted(required_post_columns - post_columns)}"
for table in ("artists", "events"):
    columns = {row[1] for row in db.execute(f"PRAGMA table_info({table})")}
    missing = required_post_columns - columns
    assert not missing, f"Campos de moderação ausentes em {table}: {sorted(missing)}"
# Execute the exact public catalog SELECTs against the migrated SQLite schema.
# This catches column drift that mocked Worker tests cannot detect.
catalog_sql = {
    "artists": "SELECT id, user_id, artist_name, style, city, instagram, youtube, bio, photo_url, created_at FROM artists WHERE status = 'published' ORDER BY created_at DESC, id DESC LIMIT ?",
    "events": "SELECT id, title, event_date, event_time, address, category, description, contact, poster_url, created_at FROM events WHERE status = 'published' ORDER BY event_date ASC, event_time ASC, id ASC LIMIT ?",
    "songs": "SELECT id, title, artist_name, producer_name, description, created_at FROM songs WHERE status = 'published' ORDER BY created_at DESC, id DESC LIMIT ?",
}
for table, sql in catalog_sql.items():
    db.execute(sql, (30,)).fetchall()
    print(f"OK: consulta pública de {table} compatível com o schema D1")

# Ensure pending catalog entries never leak into public listing queries.
db.execute(
    "INSERT INTO artists (id,user_id,artist_name,status) VALUES ('artist-pending','user-a','Artista Pendente','pending')"
)
db.execute(
    "INSERT INTO events (id,title,event_date,address,created_by,status) VALUES ('event-pending','Evento Pendente','2026-12-05','Centro','user-a','pending')"
)
db.execute(
    "INSERT INTO songs (id,user_id,title,artist_name,storage_path,mime_type,file_size,status) VALUES ('song-pending','user-a','Faixa Pendente','MC Teste','private/song.mp3','audio/mpeg',1024,'pending')"
)
db.execute(
    "INSERT INTO artists (id,user_id,artist_name,status) VALUES ('artist-published','user-b','Artista Publicado','published')"
)
db.execute(
    "INSERT INTO events (id,title,event_date,address,created_by,status) VALUES ('event-published','Evento Publicado','2026-12-05','Centro','user-b','published')"
)
db.execute(
    "INSERT INTO songs (id,user_id,title,artist_name,storage_path,mime_type,file_size,status) VALUES ('song-published','user-b','Faixa Publicada','MC Teste','private/published.mp3','audio/mpeg',1024,'published')"
)
for table, sql in catalog_sql.items():
    rows = db.execute(sql, (30,)).fetchall()
    expected_id = {"artists": "artist-published", "events": "event-published", "songs": "song-published"}[table]
    assert [row[0] for row in rows] == [expected_id], f"Catálogo {table} deve exibir apenas o registro publicado"
assert not list(db.execute("PRAGMA foreign_key_check")), "Falha de integridade referencial"
indexes = list(db.execute("SELECT name FROM sqlite_master WHERE type='index'"))
assert len(indexes) >= 30, f"Índices insuficientes: {len(indexes)}"
print(f"OK: {len(actual)}/32 tabelas e {len(indexes)} índices criados.")
print("OK: nenhuma violação de chave estrangeira.")
