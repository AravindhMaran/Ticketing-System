import warnings
from authlib.deprecate import AuthlibDeprecationWarning
warnings.filterwarnings("ignore", category=AuthlibDeprecationWarning)

import asyncio
from contextlib import asynccontextmanager, suppress
from uuid import uuid4

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.sessions import SessionMiddleware

from config.settings import Settings, settings
from database.database import db_manager
from database.seed import DatabaseSeeder
from routers import (
    AdminRouter,
    AuthRouter,
    CategoryRouter,
    NotificationRouter,
    RoleRouter,
    TicketRouter,
)
from services.ticket_service import TicketService
from utils.exceptions import GlobalExceptionHandler
from utils.logger import app_logger


class ApplicationFactory:
    def __init__(self, app_settings: Settings = settings) -> None:
        self.settings = app_settings

    async def _sla_monitor_loop(self) -> None:
        while True:
            try:
                with db_manager.session_factory() as db:
                    TicketService(db).mark_overdue_tickets_and_notify()
            except Exception as exc:
                app_logger.exception(f"SLA overdue monitor error: {exc}")
            await asyncio.sleep(60)

    @asynccontextmanager
    async def _lifespan(self, app: FastAPI):
        app_logger.info("Application startup: initializing and seeding database...")
        seeder = DatabaseSeeder(manager=db_manager, app_settings=self.settings)
        seeder.run()

        sla_task = asyncio.create_task(self._sla_monitor_loop())
        app_logger.info("Started 60-second SLA overdue background monitor.")
        try:
            yield
        finally:
            sla_task.cancel()
            with suppress(asyncio.CancelledError):
                await sla_task
            app_logger.info("Application shutdown complete.")

    def create_app(self) -> FastAPI:
        app = FastAPI(
            title=self.settings.APP_NAME,
            version="1.0.0",
            lifespan=self._lifespan,
        )

        # 1. Middleware
        app.add_middleware(
            CORSMiddleware,
            allow_origins=[self.settings.FRONTEND_URL],
            allow_credentials=True,
            allow_methods=["*"],
            allow_headers=["*"],
        )
        app.add_middleware(
            SessionMiddleware,
            secret_key=self.settings.SECRET_KEY,
            https_only=self.settings.COOKIE_SECURE,
        )

        @app.middleware("http")
        async def attach_request_id(request: Request, call_next):
            request.state.request_id = str(uuid4())
            response = await call_next(request)
            response.headers["X-Request-ID"] = request.state.request_id
            return response

        # 2. Global Exception Handlers
        GlobalExceptionHandler.register(app)

        # 3. API Routers (/api/v1)
        auth_router = AuthRouter(self.settings)
        role_router = RoleRouter()
        admin_router = AdminRouter()
        notification_router = NotificationRouter()
        category_router = CategoryRouter()
        ticket_router = TicketRouter()

        app.include_router(auth_router.router, prefix=self.settings.API_V1_PREFIX)
        app.include_router(role_router.router, prefix=self.settings.API_V1_PREFIX)
        app.include_router(admin_router.router, prefix=self.settings.API_V1_PREFIX)
        app.include_router(notification_router.router, prefix=self.settings.API_V1_PREFIX)
        app.include_router(category_router.router, prefix=self.settings.API_V1_PREFIX)
        app.include_router(ticket_router.router, prefix=self.settings.API_V1_PREFIX)

        @app.get("/health", tags=["Health"])
        def health_check() -> dict[str, str]:
            return {"status": "ok"}

        return app


app = ApplicationFactory().create_app()
