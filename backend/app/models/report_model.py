from pydantic import BaseModel, ConfigDict, Field, field_validator
from typing import Annotated, List
import base64
import binascii
from io import BytesIO
from PIL import Image, UnidentifiedImageError


MAX_IMAGE_PIXELS = 9_000_000
Image.MAX_IMAGE_PIXELS = MAX_IMAGE_PIXELS

MAX_IMAGE_WIDTH = 3000
MAX_IMAGE_HEIGHT = 3000

MAX_IMAGE_BYTES = 3 * 1024 * 1024
MAX_IMAGE_BASE64_LENGTH = 4 * ((MAX_IMAGE_BYTES + 2) // 3)
PNG_PREFIX = "data:image/png;base64,"
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"



def validate_png_data_url(value: str) -> str:
    if not value.startswith(PNG_PREFIX):
        raise ValueError("Image must be a PNG data URL")

    encoded = value[len(PNG_PREFIX):]

    try:
        image_data = base64.b64decode(encoded, validate=True)
    except (binascii.Error, ValueError):
        raise ValueError("Invalid base64 image")

    # Dateigröße begrenzen
    if len(image_data) > MAX_IMAGE_BYTES:
        raise ValueError("Image is too large")

    # PNG-Signatur prüfen
    if not image_data.startswith(PNG_SIGNATURE):
        raise ValueError("Invalid PNG image")

    # Tatsächliche Bilddimensionen prüfen
    try:
        with Image.open(BytesIO(image_data)) as image:
            width, height = image.size

            if width > MAX_IMAGE_WIDTH:
                raise ValueError(
                    f"Image width exceeds {MAX_IMAGE_WIDTH}px"
                )

            if height > MAX_IMAGE_HEIGHT:
                raise ValueError(
                    f"Image height exceeds {MAX_IMAGE_HEIGHT}px"
                )

            if image.format != "PNG":
                raise ValueError("Image is not a PNG")

    except UnidentifiedImageError:
        raise ValueError("Invalid PNG image")

    return value




class TableRow(BaseModel):
    model_config = ConfigDict(extra="forbid")
    
    label: str = Field(max_length=100)
    value: str = Field(max_length=100)
    



class ThreeTableRow(BaseModel):
    model_config = ConfigDict(extra="forbid")
    
    label: str = Field(max_length=100)
    values: Annotated[
        list[Annotated[str, Field(max_length=100)]],
        Field(min_length=3, max_length=3)
    ]


class Refrigerant_INFO(BaseModel):
    
    Refrigerant: str = Field(max_length=50)
    GWP: str = Field(max_length=10)
    PFOA: str = Field(max_length=10)
    
   

class PdfRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    
    refrigerant: Refrigerant_INFO
    
    userInputs: List[TableRow] = Field(max_length=50)
    energyBalance: List[TableRow] = Field(max_length=50)
    refrigerationCircuitPoints: List[ThreeTableRow] = Field(
        min_length=4,
        max_length=10
    )
    
    schemeImg: str = Field(max_length=MAX_IMAGE_BYTES) # base64 string
    logphChartImg: str = Field(max_length=MAX_IMAGE_BYTES) # base64 string
    
    @field_validator("schemeImg", "logphChartImg")
    @classmethod
    def validate_images(cls, value: str) -> str:
        return validate_png_data_url(value)