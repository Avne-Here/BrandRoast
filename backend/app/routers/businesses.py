from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.database.models import Business as BusinessModel
from app.schemas.business import Business, BusinessResponse

router = APIRouter()


@router.post("/register-business", response_model=BusinessResponse)
def register_business(
    business: Business,
    db: Session = Depends(get_db)
):
    new_business = BusinessModel(**business.model_dump())

    db.add(new_business)
    db.commit()
    db.refresh(new_business)

    return new_business


@router.get("/businesses", response_model=list[BusinessResponse])
def get_businesses(db: Session = Depends(get_db)):
    return db.query(BusinessModel).all()