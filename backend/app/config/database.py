from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

from app.config.settings import DATABASE_URL

_is_sqlite = DATABASE_URL.startswith("sqlite")

if _is_sqlite:
    # Local/demo only. On Render the filesystem is ephemeral, so production
    # must set DATABASE_URL to Postgres (Neon) — see README deploy checklist.
    engine = create_engine(
        DATABASE_URL, connect_args={"check_same_thread": False}
    )
else:
    # Postgres (Neon/Supabase/Render). Small pool: free tiers allow few
    # connections, and Neon's pooled endpoint (PgBouncer) multiplexes anyway.
    # prepare_threshold=None disables psycopg prepared statements, which
    # PgBouncer transaction pooling does not support.
    engine = create_engine(
        DATABASE_URL,
        pool_size=5,
        max_overflow=5,
        pool_timeout=30,
        pool_recycle=1800,
        pool_pre_ping=True,
        connect_args={"connect_timeout": 10, "prepare_threshold": None},
    )

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
