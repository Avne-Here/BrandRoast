from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.config import CORS_ORIGINS, PRODUCTION
from app.database.connection import get_db
from app.database.models import Business, CampaignCache, SharedCampaign, EngagementCount
from app.database.migrate import initialize
from app.limits import TrafficLimits
from app.routers import businesses, matches, sharing, instagram_roast


@asynccontextmanager
async def lifespan(app):
    if not PRODUCTION:
        initialize()
    yield


app = FastAPI(title="BrandRoast API", lifespan=lifespan)
app.middleware("http")(TrafficLimits().dispatch)
app.add_middleware(CORSMiddleware, allow_origins=CORS_ORIGINS, allow_methods=["GET", "POST"],
                   allow_headers=["Content-Type"], expose_headers=["X-Total-Count", "Retry-After"])
app.include_router(businesses.router)
app.include_router(matches.router)
app.include_router(sharing.router)
app.include_router(instagram_roast.router)


@app.exception_handler(SQLAlchemyError)
async def database_error(request: Request, error: SQLAlchemyError):
    return JSONResponse({"detail": "The database is unavailable. Please try again."}, status_code=503)


@app.get("/")
def home():
    return {"message": "Welcome to BrandRoast Backend!"}


@app.get("/health/ready")
def ready(db: Session = Depends(get_db)):
    # Readiness includes the schema the deployed application actually needs.
    for model in (Business, CampaignCache, SharedCampaign, EngagementCount):
        db.execute(select(model).limit(0))
    return {"status": "ready"}
