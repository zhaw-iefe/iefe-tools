from typing import Annotated

from fastapi import APIRouter, HTTPException, Path
from schemas.refrigerationcircuit import RefrigeratorCircuitRead
from services.refrigerant_service import (
    ALLOWED_REFRIGERANTS,
    MAX_EFFICIENCY,
    MAX_EVAP_TEMP,
    MAX_SUBCOOL,
    MAX_SUPERHEAT,
    MIN_COND_TEMP,
    MIN_EFFICIENCY,
    MIN_SUBCOOL,
    MIN_SUPERHEAT,
    MAX_COND_TEMP_safety,
    MIN_EVAP_TEMP_safety,
    get_refrigeration_circuit,
)

router = APIRouter()


@router.get("/{ref_name}/{evap_temp}/{cond_temp}/{superheat}/{subcool}/{efficiency}", response_model=RefrigeratorCircuitRead)
def get_ref_circuit(
        ref_name: str,
        evap_temp: Annotated[float, Path(ge=MIN_EVAP_TEMP_safety, le=MAX_EVAP_TEMP)],
        cond_temp: Annotated[float,Path(ge=MIN_COND_TEMP, le=MAX_COND_TEMP_safety)],
        superheat: Annotated[float,Path(ge=MIN_SUPERHEAT, le=MAX_SUPERHEAT)],
        subcool: Annotated[float,Path(ge=MIN_SUBCOOL, le=MAX_SUBCOOL)],
        efficiency: Annotated[float,Path(ge=MIN_EFFICIENCY, le=MAX_EFFICIENCY)]
    ):
    
    if ref_name not in ALLOWED_REFRIGERANTS:
        raise HTTPException(
            status_code=404,
            detail="Refrigerant not found",
        )
        
    if evap_temp >= cond_temp:
        raise HTTPException(status_code=400, detail="Die Verdampfungstemperatur muss kleiner sein als die Kondensationstemperatur.")
     
    circuit = get_refrigeration_circuit(ref_name, evap_temp, cond_temp, superheat, subcool, efficiency)
    if circuit is None:
        raise HTTPException(status_code=400, detail="Das angegebene Kältemittel kann nicht berechnet werden. Bitte ein Kältemittel aus der Liste auswählen.")
    return circuit
