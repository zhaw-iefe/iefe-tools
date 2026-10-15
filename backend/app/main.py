from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from fastapi.staticfiles import StaticFiles

from api import refrigerant
from api import isotherm
from api import refrigeratorcircuit
from api import export

app = FastAPI(title="IEFE Tools")

# origins from which backend is called during development
origins = [
    "http://localhost",
    "http://localhost:4200",   # Angular dev server
    "http://127.0.0.1:4200",
]
frontend_folder = "static" # for deployment the built frontend is moved into the static folder. From there the app works out of one place


# api endpoints, where the data is loaded and calculated / data stored in the future
app.include_router(refrigerant.router, prefix="/api/refrigerants", tags=["Refrigerants"])
app.include_router(isotherm.router, prefix="/api/isotherms", tags=["Isotherms"])
app.include_router(refrigeratorcircuit.router, prefix="/api/refcircuit", tags=["Refcircuit"])
app.include_router(export.router, prefix="/api/export", tags=["Export"])


# in development the frontend and backend are on a different url. therefore it needs to be permitted, that the frontend can make calls to the api endpoints.
# When in production, this is not needed, since the frontend and backend are running from the same base url
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,  # Can also be ["*"] for all origins in dev
    allow_credentials=True,
    allow_methods=["*"],    # Allow all HTTP methods (GET, POST, etc.)
    allow_headers=["*"],    # Allow all headers
)


# add next 3 lines in production so that for final url wiht only / at the end the logph returns the route to logph
#@app.get("/", include_in_schema=False)
#def root():
#    return RedirectResponse(url="/logph")


# relevant for production, informs the api, that the frontend should be attached to the base url.
# app.mount needs to be active (not commented) for the production to work
#app.mount("/", StaticFiles(directory=frontend_folder, html=True), name="spa")


