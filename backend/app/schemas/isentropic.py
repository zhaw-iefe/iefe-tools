from typing import Optional
from pydantic import BaseModel

#pydantic-schemas for automatic validation of input / output

class IsentropicBase(BaseModel):
    
    h_isentropic: list[float] = []
    p_isentropic: list[float] = []
        
    
class IsentropicRead(IsentropicBase):
    name: str = ''
