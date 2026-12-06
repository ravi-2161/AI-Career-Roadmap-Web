import asyncio

import httpx

from backend.app.core.config import settings
from backend.app.main import app


def test_health_endpoint_returns_service_status() -> None:
    async def request_health() -> httpx.Response:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(
            transport=transport,
            base_url="http://test",
        ) as client:
            return await client.get("/health")

    response = asyncio.run(request_health())

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": settings.app_name}


def test_firebase_endpoints_require_a_bearer_token() -> None:
    async def request_protected_endpoints() -> list[httpx.Response]:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(
            transport=transport,
            base_url="http://test",
        ) as client:
            responses = await asyncio.gather(
                client.get("/api/v1/auth/me"),
                client.post("/api/v1/auth/provision"),
                client.get("/api/v1/resumes"),
            )
            return list(responses)

    responses = asyncio.run(request_protected_endpoints())

    assert [response.status_code for response in responses] == [401, 401, 401]
