from app.database import models
from app.database.connection import engine, SessionLocal, lock_transaction


def initialize():
    # Add missing tables only. Existing rows, pair constraints and IDs stay intact.
    with SessionLocal.begin() as db:
        lock_transaction(db, "brandroast:schema")
        models.Base.metadata.create_all(bind=db.connection())


if __name__ == "__main__":
    initialize()
