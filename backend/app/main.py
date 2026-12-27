import asyncio
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from backend.app.auth.routes import router as auth_router
from backend.app.core.config import get_settings
from backend.app.core.exceptions import install_exception_handlers
from backend.app.core.logging import configure_logging
from backend.app.health.routes import router as health_router
from backend.app.logistics.api.routes import router as logistics_router
from backend.app.passenger_safety.api.routes import router as safety_router


settings = get_settings()
configure_logging(settings.environment)
if settings.local_development_auth_bypass and settings.environment.casefold() == "development":
    authentication_description = (
        "**Local development:** Swagger requests from this computer use the configured "
        "database operator automatically. You can use **Try it out** without selecting Authorize."
    )
else:
    authentication_description = (
        "**Authentication required:** select **Authorize** above, enter a MaritimeX "
        "database username/password, leave `client_id` and `client_secret` empty, then "
        "select **Authorize** and close the dialog. Swagger will add the bearer token "
        "to every protected request."
    )
app = FastAPI(
    title=settings.project_name,
    version=settings.app_version,
    description=(
        "Separated Maritime Logistics and Passenger Safety APIs.\n\n"
        + authentication_description
    ),
    swagger_ui_parameters={"persistAuthorization": True},
)
app.add_middleware(
    CORSMiddleware, allow_origins=settings.frontend_origins, allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
    allow_private_network=settings.environment == "development",
)
install_exception_handlers(app)
app.include_router(health_router)
app.include_router(auth_router, prefix=settings.api_v1_prefix)
app.include_router(logistics_router, prefix=f"{settings.api_v1_prefix}/logistics")
app.include_router(safety_router, prefix=f"{settings.api_v1_prefix}/safety")
# Compatibility surface requested by the Passenger Safety implementation brief.
# The established React client continues to use /api/v1/safety.
app.include_router(safety_router, prefix="/api/passenger-safety", include_in_schema=False)


@app.get("/", include_in_schema=False)
def root() -> dict[str, str]:
    return {"name": settings.project_name, "version": settings.app_version, "docs": "/docs"}


@app.websocket("/api/v1/ws/logistics")
@app.websocket("/ws/logistics")
async def websocket_logistics_stream(websocket: WebSocket) -> None:
    await websocket.accept()
    try:
        while True:
            await websocket.send_json({
                "metrics": {
                    "ais_messages_per_min": 1284,
                    "active_vessels": 128,
                    "moving_vessels": 96,
                    "delayed_vessels": 18,
                    "at_risk_vessels": 7,
                }
            })
            await asyncio.sleep(5)
    except (WebSocketDisconnect, Exception):
        pass
