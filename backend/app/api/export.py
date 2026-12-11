
import base64
import binascii
import logging
from datetime import datetime
from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import Response
from jinja2 import Environment, FileSystemLoader, select_autoescape
from models.report_model import PNG_PREFIX, PdfRequest
from weasyprint import HTML
from weasyprint.urls import URLFetcher, URLFetcherResponse

router = APIRouter()
logger = logging.getLogger(__name__)

BASE_DIR = Path(__file__).resolve().parent.parent
TEMPLATES_DIR = BASE_DIR / "templates"

env = Environment(
    loader=FileSystemLoader(str(TEMPLATES_DIR)),
    autoescape=select_autoescape(
        enabled_extensions=("html", "xml"),
        default_for_string=True,
    ),
)

PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"
MAX_URL_LENGTH = 5 * 1024 * 1024


class PNGOnlyURLFetcher(URLFetcher):
    """Allow only base64-encoded PNG data URLs."""

    def fetch(self, url: str, headers=None) -> URLFetcherResponse:
        if not isinstance(url, str) or not url.startswith(PNG_PREFIX):
            raise ValueError("Resource type not allowed")

        if len(url) > MAX_URL_LENGTH:
            raise ValueError("PNG data URL too large")

        try:
            header, encoded = url.split(",", 1)

            if header.lower() != "data:image/png;base64":
                raise ValueError("PNG must be base64 encoded")

            image_data = base64.b64decode(encoded, validate=True)

            if not image_data.startswith(PNG_SIGNATURE):
                raise ValueError("Invalid PNG image")

        except (ValueError, binascii.Error) as exc:
            raise ValueError("Invalid PNG data URL") from exc

        return URLFetcherResponse(
            url=url,
            body=image_data,
            headers={"Content-Type": "image/png"},
        )


@router.post("/")
def export_pdf(data: PdfRequest):
    today = datetime.now().strftime("%d.%m.%Y")
    template = env.get_template("report.html")
    logo_path = BASE_DIR / "static" / "zhaw_rgb_logo_zhaw_blau.png"

    try:
        with open(logo_path, "rb") as f:
            logo_base64 = base64.b64encode(f.read()).decode("utf-8")

        html_content = template.render(
            refrigerant=data.refrigerant.model_dump(),
            userInputs=data.userInputs,
            energyBalance=data.energyBalance,
            refrigerationCircuitPoints=data.refrigerationCircuitPoints,
            schemeImg=data.schemeImg,
            logphchartImg=data.logphChartImg,
            logoImg=f"data:image/png;base64,{logo_base64}",
            date=today,
        )

        pdf = HTML(
            string=html_content,
            url_fetcher=PNGOnlyURLFetcher(),
        ).write_pdf()

        return Response(
            content=pdf,
            media_type="application/pdf",
            headers={
                "Content-Disposition": 'attachment; filename="report.pdf"'
            },
        )

    except Exception as exc:
        logger.exception("PDF generation failed")
        raise HTTPException(
            status_code=500,
            detail="Could not generate PDF",
        ) from exc
