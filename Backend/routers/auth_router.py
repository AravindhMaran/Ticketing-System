from authlib.integrations.starlette_client import OAuth, OAuthError
from fastapi import APIRouter, Depends, Request, Response, status
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session

from config.settings import Settings, settings
from database.database import db_manager
from dependencies.auth_deps import AuthDependencies, auth_deps
from models.user import AccountStatus, User
from schemas.auth import (
    AccessDeniedReasonResponse,
    LogoutResponse,
    UserRegisterRequest,
    UserRegisterResponse,
)
from schemas.user import UserResponse
from services.auth_service import AuthService
from utils.exceptions import CustomAppException
from utils.logger import app_logger
from utils.security import CookieSigner

cookie_signer = CookieSigner(settings.SECRET_KEY)
# Short-lived cookie name holding the denied user's ID
ACCESS_DENIED_COOKIE_NAME = "access_denied_info"


class AuthRouter:

    def __init__(self, app_settings: Settings = settings) -> None:
        self.settings = app_settings
        self.router = APIRouter(prefix="/auth", tags=["Authentication"])

        self.oauth = OAuth()
        self.oauth.register(
            name="google",
            client_id=self.settings.GOOGLE_CLIENT_ID,
            client_secret=self.settings.GOOGLE_CLIENT_SECRET,
            authorize_url="https://accounts.google.com/o/oauth2/v2/auth",
            access_token_url="https://oauth2.googleapis.com/token",
            userinfo_endpoint="https://openidconnect.googleapis.com/v1/userinfo",
            jwks_uri="https://www.googleapis.com/oauth2/v3/certs",
            client_kwargs={"scope": "openid email profile"},
        )

        self._register_routes()

    def _register_routes(self) -> None:
        self.router.add_api_route(
            "/google/login",
            self.google_login,
            methods=["GET"],
        )
        self.router.add_api_route(
            "/google/callback",
            self.google_callback,
            methods=["GET"],
        )
        self.router.add_api_route(
            "/register",
            self.register,
            methods=["POST"],
            response_model=UserRegisterResponse,
            status_code=status.HTTP_201_CREATED,
        )
        self.router.add_api_route(
            "/me",
            self.get_me,
            methods=["GET"],
            response_model=UserResponse,
        )
        # Endpoint used by /access-denied to display the rejection reason from the signed cookie
        self.router.add_api_route(
            "/access-denied-reason",
            self.get_access_denied_reason,
            methods=["GET"],
            response_model=AccessDeniedReasonResponse,
        )
        self.router.add_api_route(
            "/logout",
            self.logout,
            methods=["POST"],
            response_model=LogoutResponse,
        )

    async def google_login(self, request: Request):
        app_logger.info("Initiating Google SSO login redirect.")
        return await self.oauth.google.authorize_redirect(
            request,
            self.settings.GOOGLE_REDIRECT_URI,
        )

    async def google_callback(
        self,
        request: Request,
        db: Session = Depends(db_manager.get_session),
    ) -> RedirectResponse:
        try:
            token = await self.oauth.google.authorize_access_token(request)
        except OAuthError as exc:
            app_logger.warning(f"Google OAuth callback error: {exc.error}")
            return RedirectResponse(
                url=f"{self.settings.FRONTEND_URL}/login?error=oauth_failed",
                status_code=status.HTTP_302_FOUND,
            )

        user_info = token.get("userinfo")
        if not user_info or not user_info.get("email"):
            app_logger.error("Google OAuth response missing userinfo or email.")
            return RedirectResponse(
                url=f"{self.settings.FRONTEND_URL}/login?error=missing_email",
                status_code=status.HTTP_302_FOUND,
            )

        google_email: str = user_info["email"].lower().strip()
        google_name: str = user_info.get("name") or google_email.split("@")[0]

        auth_service = AuthService(db)
        outcome, user = auth_service.evaluate_google_login(google_email)

        if outcome == "APPROVED" and user is not None:
            session_token = cookie_signer.sign_session({"user_id": user.user_id})
            response = RedirectResponse(
                url=f"{self.settings.FRONTEND_URL}/dashboard",
                status_code=status.HTTP_302_FOUND,
            )
            response.set_cookie(
                key=AuthDependencies.SESSION_COOKIE_NAME,
                value=session_token,
                httponly=True,
                secure=self.settings.COOKIE_SECURE,
                samesite="lax",
                max_age=CookieSigner.SESSION_MAX_AGE,
            )
            return response

        if outcome == "NEW":
            reg_token = cookie_signer.sign_pending_registration(
                {"name": google_name, "email": google_email}
            )
            response = RedirectResponse(
                url=f"{self.settings.FRONTEND_URL}/register",
                status_code=status.HTTP_302_FOUND,
            )
            response.set_cookie(
                key=AuthDependencies.REGISTRATION_COOKIE_NAME,
                value=reg_token,
                httponly=True,
                secure=self.settings.COOKIE_SECURE,
                samesite="lax",
                max_age=CookieSigner.REGISTRATION_MAX_AGE,
            )
            return response

        if outcome == "PENDING":
            return RedirectResponse(
                url=f"{self.settings.FRONTEND_URL}/pending-approval",
                status_code=status.HTTP_302_FOUND,
            )

        response = RedirectResponse(
            url=f"{self.settings.FRONTEND_URL}/access-denied",
            status_code=status.HTTP_302_FOUND,
        )
        # If the user was rejected, store their user_id in a short-lived cookie
        if (
            user is not None
            and user.account_status == AccountStatus.REJECTED.value
        ):
            denied_token = cookie_signer.sign_access_denied(
                {"user_id": user.user_id}
            )
            response.set_cookie(
                key=ACCESS_DENIED_COOKIE_NAME,
                value=denied_token,
                httponly=True,
                secure=self.settings.COOKIE_SECURE,
                samesite="lax",
                max_age=CookieSigner.ACCESS_DENIED_MAX_AGE,
            )
        else:
            # Clear any stale rejection cookie if the user was deleted
            response.delete_cookie(key=ACCESS_DENIED_COOKIE_NAME)

        return response

    def register(
        self,
        payload: UserRegisterRequest,
        response: Response,
        reg_data: dict[str, str] = Depends(
            auth_deps.get_pending_registration_data
        ),
        db: Session = Depends(db_manager.get_session),
    ) -> UserRegisterResponse:
        auth_service = AuthService(db)
        created_user = auth_service.register_new_user(
            google_name=reg_data["name"],
            google_email=reg_data["email"],
            payload=payload,
        )

        # Clear temporary registration cookie once saved
        response.delete_cookie(key=AuthDependencies.REGISTRATION_COOKIE_NAME)

        return UserRegisterResponse(
            message="Registration submitted. Waiting for admin approval.",
            user=UserResponse.model_validate(created_user),
        )

    def get_me(
        self,
        current_user: User = Depends(auth_deps.get_current_active_user),
    ) -> UserResponse:
        return UserResponse.model_validate(current_user)

    # Returns the rejection reason if a valid short-lived access_denied_info cookie is present
    def get_access_denied_reason(
        self,
        request: Request,
        db: Session = Depends(db_manager.get_session),
    ) -> AccessDeniedReasonResponse:
        token = request.cookies.get(ACCESS_DENIED_COOKIE_NAME)
        if not token:
            return AccessDeniedReasonResponse(status="OTHER", rejection_reason=None)

        payload = cookie_signer.verify_access_denied(token)
        if not payload or "user_id" not in payload:
            return AccessDeniedReasonResponse(status="OTHER", rejection_reason=None)

        auth_service = AuthService(db)
        reason = auth_service.get_rejection_reason_for_user(int(payload["user_id"]))
        if reason:
            return AccessDeniedReasonResponse(
                status="REJECTED",
                rejection_reason=reason,
            )

        return AccessDeniedReasonResponse(status="OTHER", rejection_reason=None)

    def logout(
        self,
        response: Response,
    ) -> LogoutResponse:
        app_logger.info("Session cookie cleared on logout.")
        response.delete_cookie(key=AuthDependencies.SESSION_COOKIE_NAME)
        return LogoutResponse(message="Logged out successfully.")
