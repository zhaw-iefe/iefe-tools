from fastapi import APIRouter, HTTPException
from schemas.refrigerant import RefrigerantRead
from services.refrigerant_service import (
    ALLOWED_REFRIGERANT_IDS,
    get_refrigerant_by_id,
    list_refrigerants,
)

router = APIRouter()


@router.get("/{refrigerant_id}", response_model=RefrigerantRead)
def get_refrigerant(refrigerant_id: int):
    
    if refrigerant_id not in ALLOWED_REFRIGERANT_IDS:
        raise HTTPException(status_code=404, detail="Refrigerant not found")
    
    refrigerant = get_refrigerant_by_id(refrigerant_id)
    
    if refrigerant is None:
        raise HTTPException(status_code=404, detail="Refrigerant not found")
    
    return refrigerant


@router.get("/", response_model=list[RefrigerantRead])
def get_all_refrigerants():    
    return list_refrigerants()