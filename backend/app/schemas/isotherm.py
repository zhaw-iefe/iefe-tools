
from pydantic import BaseModel

#pydantic-schemas for automatic validation of input / output

class IsothermBase(BaseModel):
    
    h_isotherm: list[float] = []
    p_isotherm: list[float] = []
    
    # Siede- / Taupunkt
    h_boilingpoint: float | None = None
    p_boilingpoint: float | None = None
    h_dewpoint: float | None = None
    p_dewpoint: float | None = None
    
    
class IsothermRead(IsothermBase):
    temperature: int
