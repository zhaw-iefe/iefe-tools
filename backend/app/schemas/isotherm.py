from typing import Optional
from pydantic import BaseModel

#pydantic-schemas for automatic validation of input / output

class IsothermBase(BaseModel):
    
    h_isotherm: list[float] = []
    p_isotherm: list[float] = []
    
    # Siede- / Taupunkt
    h_boilingpoint: Optional[float] = None
    p_boilingpoint: Optional[float] = None
    h_dewpoint: Optional[float] = None
    p_dewpoint: Optional[float] = None
    
    
class IsothermRead(IsothermBase):
    temperature: int
