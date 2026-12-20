from __future__ import annotations

import logging
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.api.routes import router
from app.config import settings
from app.database.seed import seed_database
from app.database.session import Base, SessionLocal, engine
from app.services.document_service import cleanup_stale_uploads

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logging.getLogger("httpx").setLevel(logging.WARNING)
logging.getLogger("httpcore").setLevel(logging.WARNING)
logger = logging.getLogger("sahayak")


def _ensure_non_destructive_columns() -> None:
    """Safely adds new nullable columns to existing SQLite tables without touching stored rows."""
    if not settings.database_url.startswith("sqlite"):
        return
    with engine.begin() as conn:
        msg_cols = {
            row[1]
            for row in conn.execute(text("PRAGMA table_info(messages)")).fetchall()
        }
        if "sources_json" not in msg_cols:
            conn.execute(text("ALTER TABLE messages ADD COLUMN sources_json TEXT"))

        sch_cols = {
            row[1]
            for row in conn.execute(text("PRAGMA table_info(scholarships)")).fetchall()
        }
        if "source_url" not in sch_cols:
            conn.execute(text("ALTER TABLE scholarships ADD COLUMN source_url VARCHAR(500) NOT NULL DEFAULT ''"))

        saved_cols = {
            row[1]
            for row in conn.execute(text("PRAGMA table_info(saved_items)")).fetchall()
        }
        if "title" not in saved_cols:
            conn.execute(text("ALTER TABLE saved_items ADD COLUMN title VARCHAR(260)"))
        if "subtitle" not in saved_cols:
            conn.execute(text("ALTER TABLE saved_items ADD COLUMN subtitle VARCHAR(300)"))
        if "content" not in saved_cols:
            conn.execute(text("ALTER TABLE saved_items ADD COLUMN content TEXT"))
        if "url" not in saved_cols:
            conn.execute(text("ALTER TABLE saved_items ADD COLUMN url VARCHAR(500)"))


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    _ensure_non_destructive_columns()
    cleanup_stale_uploads()
    with SessionLocal() as db:
        seed_database(db)
    logger.info(
        "SAHAYAK AI backend started (gemini_configured=%s, model=%s)",
        settings.has_valid_gemini_key,
        settings.gemini_model,
    )
    yield


app = FastAPI(
    title="SAHAYAK AI API",
    description="Public assistance platform backend for Indian citizens.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_origin_regex=settings.cors_origin_regex.strip() or None,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def request_logging_middleware(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = (time.perf_counter() - start) * 1000
    # Log only method, path, status, and latency; never log headers, tokens, or payloads
    logger.info(
        "%s %s -> %s (%.1fms)",
        request.method,
        request.url.path,
        response.status_code,
        elapsed_ms,
    )
    return response


app.include_router(router)
