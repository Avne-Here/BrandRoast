
from fastapi import FastAPI

from app.database.connection import Base, engine
from app.database import models
from app.routers import businesses, matches


Base.metadata.create_all(bind=engine)


app = FastAPI(title="BrandRoast API")

app.include_router(businesses.router)
app.include_router(matches.router)


@app.get("/")
def home():
    return {"message": "Welcome to BrandRoast Backend!"}
