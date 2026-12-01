from pathlib import Path
import sqlite3

migration_dir = Path("cloudflare/migrations")
migrations = sorted(migration_dir.glob("*.sql"))
assert len(migrations) == 2, f"Esperadas 2 migrations D1, encontradas {len(migrations)}"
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
assert not list(db.execute("PRAGMA foreign_key_check")), "Falha de integridade referencial"
indexes = list(db.execute("SELECT name FROM sqlite_master WHERE type='index'"))
assert len(indexes) >= 30, f"Índices insuficientes: {len(indexes)}"
print(f"OK: {len(actual)}/32 tabelas e {len(indexes)} índices criados.")
print("OK: nenhuma violação de chave estrangeira.")
