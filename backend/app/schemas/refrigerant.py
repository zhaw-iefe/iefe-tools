from typing import Optional
from pydantic import BaseModel

from schemas.isentropic import IsentropicRead
from schemas.isotherm import IsothermRead
from schemas.isovapor import IsovaporRead

#pydantic-schemas for automatic validation of input / output

class RefrigerantBase(BaseModel):
    name: str
    suffix: str = ""
    
    # min Temp
    T_min: float
    
    # kritischer Punkt
    T_crit: Optional[float] = None
    p_crit: Optional[float] = None
    h_crit: Optional[float] = None
    
    # Angabe von Druckbereich nach Kältemittel
    p_diagram_start: float
    p_diagram_end: float
    
    
    # Isothermen
    isotherms: list[IsothermRead] = []
    
    # Isovaporen
    isovapors: list[IsovaporRead] = []
    
    # Isentropen
    isentropics: list[IsentropicRead] = []    
    
    # Siede- / Taulinie
    p_boilingline: list = []
    h_boilingline: list = []
    p_dewline: list = []
    h_dewline: list = []


class RefrigerantRead(RefrigerantBase):
    id: int
    min_evap_temp: int
    max_cond_temp: int
    natural: bool
    
    GWP: str # global warming potential
    PFOA: str # typical pfoa content in parts per billion
    
#Pydantic configure that models can work with ORM-objects (for database at later time)
#class Config:
#    orm_mode = True