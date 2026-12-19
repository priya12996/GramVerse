import logging
import time
import uuid

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.config.database import Base, SessionLocal, engine
from app.config.settings import (
    APP_VERSION,
    CORS_ORIGIN_REGEX,
    CORS_ORIGINS,
    DATABASE_URL,
    JWT_SECRET_IS_EPHEMERAL,
    SEED_DEMO_DATA,
    demo_mode_enabled,
)

# Import models so SQLAlchemy knows about all tables
from app.models import (  # noqa: F401
    announcement,
    community,
    complaint,
    infrastructure,
    outage,
    prediction,
    user,
    village,
    villager,
    villager2,
)
from app.routes import (
    admin as admin_routes,
    analytics,
    announcements,
    auth,
    community as community_routes,
    complaints,
    crop,
    electricity,
    infrastructure as infrastructure_routes,
    map_places,
    village as village_routes,
    village_info,
    villager as villager_routes,
    villager2 as villager2_routes,
    water,
)

logger = logging.getLogger("gramverse")

# Schema management: create_all is intentional for the free-tier demo (fresh
# Neon DB, no migration history to preserve). It creates missing tables but
# never alters existing ones — before real production data, adopt Alembic
# migrations instead of relying on this. See README "Database & migrations".
Base.metadata.create_all(bind=engine)

# Lightweight column migration for existing DBs (create_all never alters):
# adds new nullable columns if missing. Works on Postgres and SQLite.
def _ensure_columns():
    from sqlalchemy import inspect as _inspect
    wanted = {
        "complaints": {"latitude": "FLOAT", "longitude": "FLOAT",
                       "status_note": "TEXT", "updated_at": "TIMESTAMP",
                       "photo_data": "TEXT"},
        "users": {"reset_otp": "VARCHAR(128)", "reset_otp_expiry": "VARCHAR(50)",
                  "phone": "VARCHAR(20)", "village": "VARCHAR(100)",
                  "sms_otp": "VARCHAR(128)", "sms_otp_expiry": "VARCHAR(50)",
                  "phone_verified": "BOOLEAN DEFAULT FALSE"},
    }
    insp = _inspect(engine)
    with engine.begin() as conn:
        for table, cols in wanted.items():
            if not insp.has_table(table):
                continue
            existing = {c["name"] for c in insp.get_columns(table)}
            for name, ddl in cols.items():
                if name not in existing:
                    conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {name} {ddl}"))
                    logger.info("Added column %s.%s", table, name)

try:
    _ensure_columns()
except Exception:
    logger.exception("Column migration failed; continuing")

# Priya (19 Dec 2026): dummy/test complaints must not drive the live
# dashboard. Remove only explicit test/E2E rows and the exact seeded
# sample complaints; real user complaints are never touched. Idempotent.
try:
    from app.services.cleanup_service import cleanup_test_complaints

    _db = SessionLocal()
    try:
        cleanup_test_complaints(_db)
    finally:
        _db.close()
except Exception:
    logger.exception("Test complaint cleanup failed; continuing")

if SEED_DEMO_DATA:
    try:
        from app.services.seed_service import seed_demo_data

        _db = SessionLocal()
        try:
            if seed_demo_data(_db):
                logger.info("Seeded demo village data (sample records)")
        finally:
            _db.close()
    except Exception:  # seeding must never block startup
        logger.exception("Demo seed failed; continuing without it")

app = FastAPI(
    title="GramVerse API",
    description="AI Powered Digital Twin for Rural Development",
    version=APP_VERSION,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_origin_regex=CORS_ORIGIN_REGEX,  # https://*.vercel.app
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    start = time.monotonic()
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    response.headers["X-Request-ID"] = uuid.uuid4().hex[:16]
    # JSON API: deny everything by default. Swagger/ReDoc pages need their
    # CDN assets, so they are exempt.
    if request.url.path not in {"/docs", "/redoc", "/openapi.json"}:
        response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
    if request.url.scheme == "https":
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    logger.info(
        "%s %s -> %s (%.0f ms)",
        request.method,
        request.url.path,
        response.status_code,
        (time.monotonic() - start) * 1000,
    )
    return response


# --- Structured error responses ---------------------------------------------
# Every error: {"status": "error", "message": ..., "detail": ...} plus
# "errors": [...] for validation failures. "detail" is kept for the existing
# frontend, which reads data.detail / data.message.

@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "status": "error",
            "message": str(exc.detail),
            "detail": exc.detail,
        },
        headers=getattr(exc, "headers", None) or {},
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    errors = [
        {
            "field": ".".join(str(part) for part in err["loc"] if part != "body"),
            "message": err["msg"],
        }
        for err in exc.errors()
    ]
    first = errors[0] if errors else {"field": "", "message": "Invalid input"}
    message = f"{first['field']}: {first['message']}" if first["field"] else first["message"]
    return JSONResponse(
        status_code=422,
        content={
            "status": "error",
            "message": message,
            "detail": message,
            "errors": errors,
        },
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={
            "status": "error",
            "message": "Internal server error",
            "detail": "Internal server error",
        },
    )


app.include_router(admin_routes.router)
app.include_router(auth.router)
app.include_router(complaints.router)
app.include_router(village_routes.router)
app.include_router(crop.router)
app.include_router(water.router)
app.include_router(electricity.router)
app.include_router(analytics.router)
app.include_router(infrastructure_routes.router)
app.include_router(community_routes.router)
app.include_router(map_places.router)
app.include_router(announcements.router)
app.include_router(village_info.router)
app.include_router(villager_routes.router)
app.include_router(villager2_routes.router)


@app.get("/")
def home():
    return {"message": "GramVerse Backend Running", "status": "success"}


@app.get("/health")
def health_check():
    """Liveness only (no DB round-trip) — Render healthCheckPath points here,
    so a sleeping Neon DB cannot mark the service unhealthy."""
    return {
        "status": "healthy",
        "service": "GramVerse API",
        "version": APP_VERSION,
        "demo_mode": demo_mode_enabled(),
        "database": "postgresql" if DATABASE_URL.startswith("postgresql") else "sqlite",
    }


@app.get("/ready")
def readiness_check():
    """Readiness: verifies the database actually answers."""
    try:
        db = SessionLocal()
        try:
            db.execute(text("SELECT 1"))
        finally:
            db.close()
    except Exception:
        logger.exception("Readiness check failed: database unreachable")
        return JSONResponse(
            status_code=503,
            content={
                "status": "error",
                "message": "Database unreachable",
                "detail": "Database unreachable",
                "ready": False,
            },
        )
    return {
        "status": "success",
        "ready": True,
        "database": "postgresql" if DATABASE_URL.startswith("postgresql") else "sqlite",
        "demo_mode": demo_mode_enabled(),
        # True means JWT_SECRET env is missing and tokens reset on restart.
        "jwt_secret_ephemeral": JWT_SECRET_IS_EPHEMERAL,
    }
