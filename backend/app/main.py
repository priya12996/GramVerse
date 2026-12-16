import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config.database import Base, SessionLocal, engine
from app.config.settings import (
    CORS_ORIGIN_REGEX,
    CORS_ORIGINS,
    DATABASE_URL,
    SEED_DEMO_DATA,
    demo_mode_enabled,
)

# Import models so SQLAlchemy knows about all tables
from app.models import (  # noqa: F401
    community,
    complaint,
    infrastructure,
    outage,
    prediction,
    user,
    village,
)
from app.routes import (
    analytics,
    auth,
    community as community_routes,
    complaints,
    crop,
    electricity,
    infrastructure as infrastructure_routes,
    village as village_routes,
    water,
)

logger = logging.getLogger("gramverse")

Base.metadata.create_all(bind=engine)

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
    version="1.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_origin_regex=CORS_ORIGIN_REGEX,  # https://*.vercel.app
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(complaints.router)
app.include_router(village_routes.router)
app.include_router(crop.router)
app.include_router(water.router)
app.include_router(electricity.router)
app.include_router(analytics.router)
app.include_router(infrastructure_routes.router)
app.include_router(community_routes.router)


@app.get("/")
def home():
    return {"message": "GramVerse Backend Running", "status": "success"}


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "GramVerse API",
        "demo_mode": demo_mode_enabled(),
        "database": "postgresql" if DATABASE_URL.startswith("postgresql") else "sqlite",
    }
