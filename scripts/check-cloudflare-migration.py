from pathlib import Path
import sqlite3

migration = Path("cloudflare/migrations/0001_core.sql").read_text(encoding="utf-8")
db = sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys = ON")
db.executescript(migration)

expected = {
    "profiles", "admin_users", "artists", "events", "posts", "site_settings",
    "songs", "song_likes", "song_comments", "chat_messages",
    "private_conversations", "private_messages", "private_blocks",
    "admin_stories", "user_stories", "playlists", "playlist_songs",
    "post_likes", "post_comments", "saved_posts", "post_mentions",
    "chat_group_members", "app_installations", "user_presence",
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
assert len(actual) == 24, f"Esperadas 24 tabelas, encontradas {len(actual)}"
assert not list(db.execute("PRAGMA foreign_key_check")), "Falha de integridade referencial"
indexes = list(db.execute("SELECT name FROM sqlite_master WHERE type='index'"))
assert len(indexes) >= 20, f"Índices insuficientes: {len(indexes)}"
print("OK: migration D1 executada em SQLite limpo.")
print(f"OK: {len(actual)}/24 tabelas e {len(indexes)} índices criados.")
print("OK: nenhuma violação de chave estrangeira.")
