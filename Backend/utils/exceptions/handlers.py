from datetime import datetime, timezone
from uuid import uuid4
from fastapi import FastAPI, Request, status
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from utils.exceptions.custom_app_exception import CustomAppException
from utils.logger.logger import app_logger


class GlobalExceptionHandler:
    @staticmethod
    def _build_error_payload(
        request: Request,
        status_code: int,
        error_code: str,
        message: str,
        data: dict | list | None = None,
    ) -> dict:
        request_id = getattr(request.state, "request_id", str(uuid4()))
        return {
            "request_id": request_id,
            "timestamp": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "code": status_code,
            "error_code": error_code,
            "message": message,
            "data": data,
        }

    @classmethod
    async def handle_custom_app_exception(
        cls, request: Request, exc: CustomAppException
    ) -> JSONResponse:
        app_logger.warning(
            f"Business error [{exc.error_code}]: {exc.message} | Path: {request.url.path}"
        )
        payload = cls._build_error_payload(
            request=request,
            status_code=exc.status_code,
            error_code=exc.error_code,
            message=exc.message,
            data=exc.data,
        )
        return JSONResponse(status_code=exc.status_code, content=payload)

    @classmethod
    async def handle_validation_exception(
        cls, request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        app_logger.warning(
            f"Validation error on {request.url.path}: {exc.errors()}"
        )
        payload = cls._build_error_payload(
            request=request,
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            error_code="VALIDATION_ERROR",
            message="Invalid request data provided.",
            data={"details": jsonable_encoder(exc.errors())},
        )
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content=payload,
        )

    @classmethod
    async def handle_unhandled_exception(
        cls, request: Request, exc: Exception
    ) -> JSONResponse:
        request_id = getattr(request.state, "request_id", str(uuid4()))
        request.state.request_id = request_id

        app_logger.exception(
            f"Unhandled server error [request_id={request_id}] on {request.url.path}: {exc}"
        )
        payload = cls._build_error_payload(
            request=request,
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            error_code="INTERNAL_SERVER_ERROR",
            message="An unexpected error occurred. Please try again later.",
            data=None,
        )
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content=payload,
        )

    @classmethod
    def register(cls, app: FastAPI) -> None:
        app.add_exception_handler(CustomAppException, cls.handle_custom_app_exception)
        app.add_exception_handler(RequestValidationError, cls.handle_validation_exception)
        app.add_exception_handler(Exception, cls.handle_unhandled_exception)
