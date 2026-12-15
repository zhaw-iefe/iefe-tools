from typing import Annotated

from fastapi import APIRouter, HTTPException, Path
from schemas.isotherm import IsothermRead
from services.refrigerant_service import (
    ALLOWED_REFRIGERANTS,
    MAX_AMB_TEMP,
    MIN_AMB_TEMP,
    get_amb_iso,
)

router = APIRouter()


@router.get(
    "/{ref_name}/{amb_temp}",
    response_model=IsothermRead,
)
def get_amb_isotherm(
    ref_name: str,
    amb_temp: Annotated[
        float,Path(ge=MIN_AMB_TEMP,le=MAX_AMB_TEMP,multiple_of=0.1,),
    ],
):
    if ref_name not in ALLOWED_REFRIGERANTS:
        raise HTTPException(
            status_code=404,
            detail="Refrigerant not found",
        )

    isotherm = get_amb_iso(ref_name, amb_temp)

    if isotherm is None:
        raise HTTPException(
            status_code=404,
            detail="Ambient Isotherm not found",
        )

    return isotherm
