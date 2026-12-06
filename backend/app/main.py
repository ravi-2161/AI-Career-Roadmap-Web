from fastapi import FastAPI
from backend.app.api.routes.auth import router as auth_router
from backend.app.api.routes.career_recommendations import router as career_recommendations_router
from backend.app.api.routes.documents import router as documents_router
from backend.app.api.routes.document_analysis import router as document_analysis_router
from backend.app.api.routes.health import router as health_router
from backend.app.api.routes.interviews import router as interviews_router
from backend.app.api.routes.placement import router as placement_router
from backend.app.api.routes.roadmaps import router as roadmaps_router
from backend.app.core.config import settings
from backend.app.core.cors import configure_cors

app = FastAPI(title=settings.app_name)
configure_cors(app, settings.cors_origins)

app.include_router(health_router)
app.include_router(auth_router)
app.include_router(documents_router)
app.include_router(document_analysis_router)
app.include_router(interviews_router)
app.include_router(career_recommendations_router)
app.include_router(roadmaps_router)
app.include_router(placement_router)
