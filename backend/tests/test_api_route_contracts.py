from datetime import datetime, timezone

from fastapi import FastAPI
from fastapi.testclient import TestClient
from fastapi.responses import Response

from backend.app.api.routes import career_recommendations, placement
from backend.app.core.cors import configure_cors
from backend.app.core import authorization
from backend.app.core.authorization import Principal, Role
from backend.app.models.recommendation import AIUsageEventResponse


def test_ai_usage_route_is_unique_and_returns_frontend_compatible_history(
    monkeypatch,
):
    event = AIUsageEventResponse(
        event_id="event-1",
        uid="student-1",
        feature="career_recommendation",
        model="gemini-test",
        status="succeeded",
        prompt_tokens=12,
        output_tokens=8,
        total_tokens=20,
        duration_ms=50,
        created_at=datetime.now(timezone.utc),
    )
    monkeypatch.setattr(career_recommendations, "list_ai_usage", lambda **_: [event])
    admin = Principal(uid="admin-1", role=Role.SUPER_ADMIN, auth_version=1)
    app = FastAPI()
    app.include_router(career_recommendations.router)
    app.include_router(placement.router)
    app.dependency_overrides[authorization.get_current_principal] = lambda: admin
    matching_routes = [
        route
        for router in (career_recommendations.router, placement.router)
        for route in router.routes
        if getattr(route, "path", None) == "/api/v1/admin/ai-usage"
        and "GET" in getattr(route, "methods", set())
    ]

    response = TestClient(app).get("/api/v1/admin/ai-usage")

    assert len(matching_routes) == 1
    assert response.status_code == 200
    assert response.json()["items"][0]["total_tokens"] == 20
    assert response.json()["items"][0]["created_at"]


def test_cors_exposes_content_disposition_for_report_downloads():
    app = FastAPI()
    configure_cors(app, ["https://frontend.example"])

    @app.get("/report")
    def report():
        return Response(
            content=b"report",
            headers={"Content-Disposition": 'attachment; filename="report.csv"'},
        )

    response = TestClient(app).get(
        "/report",
        headers={"Origin": "https://frontend.example"},
    )

    assert response.status_code == 200
    assert response.headers["content-disposition"] == 'attachment; filename="report.csv"'
    assert response.headers["access-control-expose-headers"] == "Content-Disposition"
