import os
import glob
import sqlite3
from datetime import datetime

from sqlalchemy import create_engine, event, inspect, text
from sqlalchemy.orm import sessionmaker, declarative_base

from app.config import BACKEND_DIR, BACKUP_DIR, BACKUP_KEEP

BASE_DIR = BACKEND_DIR
DB_PATH = os.path.join(BASE_DIR, "database.db")
DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{DB_PATH}")

# Always resolve the default relative SQLite path to the backend folder, so the
# SAME database file is used no matter which directory the server is started from.
if DATABASE_URL.startswith("sqlite:///./"):
    DATABASE_URL = f"sqlite:///{DB_PATH}"

IS_SQLITE = DATABASE_URL.startswith("sqlite")

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False} if IS_SQLITE else {},
    pool_pre_ping=True,
)

if IS_SQLITE:
    @event.listens_for(engine, "connect")
    def _sqlite_pragmas(dbapi_conn, _record):
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")      # referential integrity
        cur.execute("PRAGMA synchronous=FULL")     # durable commits (survive crashes/power loss)
        cur.execute("PRAGMA secure_delete=ON")     # overwrite deleted content
        if os.getenv("QP_SQLITE_MEMJOURNAL"):      # maintenance scripts on file systems that forbid deletes
            cur.execute("PRAGMA journal_mode=MEMORY")
        cur.close()

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def init_db():
    """
    Creates missing tables and adds any missing columns. NEVER drops or
    recreates anything, so existing data (papers, versions, history, users)
    is always preserved across restarts, upgrades and redeployments.
    """
    Base.metadata.create_all(bind=engine)
    _auto_add_missing_columns()


def _sql_default(column):
    default = column.default
    if default is None or not getattr(default, "is_scalar", False):
        return None
    value = default.arg
    if isinstance(value, bool):
        return "1" if value else "0"
    if isinstance(value, (int, float)):
        return str(value)
    if isinstance(value, str):
        return "'" + value.replace("'", "''") + "'"
    return None


def _auto_add_missing_columns():
    """Additive, idempotent schema migration (ALTER TABLE ... ADD COLUMN only)."""
    insp = inspect(engine)
    existing_tables = set(insp.get_table_names())
    with engine.begin() as conn:
        for table in Base.metadata.sorted_tables:
            if table.name not in existing_tables:
                continue
            existing_cols = {c["name"] for c in insp.get_columns(table.name)}
            for col in table.columns:
                if col.name in existing_cols:
                    continue
                col_type = col.type.compile(dialect=engine.dialect)
                ddl = f'ALTER TABLE "{table.name}" ADD COLUMN "{col.name}" {col_type}'
                default_sql = _sql_default(col)
                if default_sql is not None:
                    ddl += f" DEFAULT {default_sql}"
                    if not col.nullable:
                        ddl += " NOT NULL"
                conn.execute(text(ddl))  # identifiers come from our own models, not user input


def backup_database(reason: str = "startup") -> str:
    """
    Consistent online copy of the SQLite DB (sqlite3 backup API) into
    backend/backups/, keeping the newest BACKUP_KEEP copies. Returns path or "".
    """
    if not IS_SQLITE:
        return ""
    src_path = DATABASE_URL.replace("sqlite:///", "", 1)
    if not os.path.exists(src_path) or os.path.getsize(src_path) == 0:
        return ""
    os.makedirs(BACKUP_DIR, exist_ok=True)
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    dest_path = os.path.join(BACKUP_DIR, f"database_{stamp}_{reason}.db")
    src = sqlite3.connect(src_path)
    dst = sqlite3.connect(dest_path)
    try:
        src.backup(dst)
    finally:
        dst.close()
        src.close()
    try:
        os.chmod(dest_path, 0o600)
    except OSError:
        pass
    backups = sorted(glob.glob(os.path.join(BACKUP_DIR, "database_*.db")))
    for old in backups[:-BACKUP_KEEP] if BACKUP_KEEP > 0 else []:
        try:
            os.remove(old)
        except OSError:
            pass
    return dest_path
