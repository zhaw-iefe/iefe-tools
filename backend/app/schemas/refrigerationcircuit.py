from typing import Optional
from pydantic import BaseModel

#pydantic-schemas for automatic validation of input / output

class RefrigeratorCircuitRead(BaseModel):
    
    h1: float = 0
    p1: float = 0
    t1: float = 0
    roh1: float = 0
    
    h2: float = 0
    p2: float = 0
    t2: float = 0
    roh2: float = 0
    
    h3: float = 0
    p3: float = 0
    t3: float = 0
    roh3: float = 0
    
    h4: float = 0
    p4: float = 0
    t4: float = 0
    roh4: float = 0
