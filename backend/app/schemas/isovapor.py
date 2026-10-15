from typing import Optional
from pydantic import BaseModel

#pydantic-schemas for automatic validation of input / output

class IsovaporBase(BaseModel):
    h_isovapor: list[float] = []
    p_isovapor: list[float] = []
        
    
class IsovaporRead(IsovaporBase):
    name: str = ''