from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.connection import get_db, lock_transaction
from app.database.models import Business as BusinessModel
from app.schemas.business import Business, BusinessResponse
from app.services.engagement import increment
from app.services.matchmaking import identity, normalize

router = APIRouter()


@router.post("/register-business", response_model=BusinessResponse)
def register_business(business: Business, request: Request, ref: str = Query("", pattern=r"^(?:[a-f0-9]{32})?$"),
                      db: Session = Depends(get_db)):
    key = identity(business)
    lock_transaction(db, "registration:" + repr(key))
    for existing in db.scalars(select(BusinessModel).order_by(BusinessModel.id)):
        if identity(existing) == key:
            if all(normalize(getattr(existing, field)) == normalize(value)
                   for field, value in business.model_dump().items()):
                return existing
            raise HTTPException(409, "A business with this name and location is already registered.")
    record = BusinessModel(**business.model_dump())
    db.add(record)
    if request.headers.get("DNT") != "1":
        increment(db, "business_registered", ref)
    db.commit()
    return record


@router.get("/businesses", response_model=list[BusinessResponse])
def get_businesses(db: Session = Depends(get_db)):
    return db.scalars(select(BusinessModel).order_by(BusinessModel.id)).all()
