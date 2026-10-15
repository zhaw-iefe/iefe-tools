import os
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, RedirectResponse


from api import refrigerant
from api import isotherm
from api import refrigeratorcircuit
from api import export


BASE_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = BASE_DIR / "static"

APP_ENV = os.getenv("APP_ENV", "development").lower()
IS_PRODUCTION = APP_ENV == "production"

app = FastAPI(title="IEFE Tools")


# api routes are active in both environments
app.include_router(refrigerant.router, prefix="/api/refrigerants", tags=["Refrigerants"])
app.include_router(isotherm.router, prefix="/api/isotherms", tags=["Isotherms"])
app.include_router(refrigeratorcircuit.router, prefix="/api/refcircuit", tags=["Refcircuit"])
app.include_router(export.router, prefix="/api/export", tags=["Export"])



if not IS_PRODUCTION:
    origins = [
        "http://localhost",
        "http://localhost:4200",
        "http://127.0.0.1:4200",
    ]
    
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"]
    )


if IS_PRODUCTION:
    
    INDEX_FILE = FRONTEND_DIR / "index.html"
    
    if not INDEX_FILE.is_file():
        raise RuntimeError(
            f"Angular build is missing: {INDEX_FILE}"
        )
    
    
    # redirect url with / at end to /logph
    @app.get("/", include_in_schema=False)
    async def root():
        return RedirectResponse(url="/logph")


    @app.get("/{full_path:path}", include_in_schema=False)
    async def serve_frontend(full_path: str):
        # Never return index.html for an unknown API endpoint.
        if full_path == "api" or full_path.startswith("api/"):
            raise HTTPException(status_code=404)

        requested_file = (FRONTEND_DIR / full_path).resolve()

        # Prevent paths outside the frontend directory.
        if not requested_file.is_relative_to(FRONTEND_DIR.resolve()):
            raise HTTPException(status_code=404)

        # Serve existing JS, CSS, images and other assets.
        if requested_file.is_file():
            return FileResponse(requested_file)

        # Angular client-side routes fall back to index.html.
        return FileResponse(INDEX_FILE)