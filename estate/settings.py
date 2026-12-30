import os
import secrets
from pathlib import Path

from .cloud import postgres

BASE_DIR = Path(__file__).resolve().parent.parent
STATE = Path(os.environ.get("DEHIR_STATE", Path.home() / ".local/share/dehir-emlak"))
WSGI_APPLICATION = "estate.wsgi.application"
VERCEL = os.getenv("VERCEL") == "1"
SKIP_ARCHIVE = VERCEL or os.getenv("DEHIR_SKIP_ARCHIVE") == "1"
DATABASE_URL = os.getenv("DATABASE_URL") or os.getenv("POSTGRES_URL")
UNCONFIGURED = VERCEL and not (DATABASE_URL and os.getenv("DJANGO_SECRET_KEY"))
SECRET_KEY = os.getenv("DJANGO_SECRET_KEY") or (
    secrets.token_urlsafe(60)
    if UNCONFIGURED
    else (STATE / "secret").read_text().strip()
)
ALLOWED_HOSTS = [
    h.strip()
    for h in os.getenv(
        "DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1" if not VERCEL else ""
    ).split(",")
    if h.strip()
]
if VERCEL:
    ALLOWED_HOSTS.extend(
        os.environ[k]
        for k in ("VERCEL_URL", "VERCEL_BRANCH_URL", "VERCEL_PROJECT_PRODUCTION_URL")
        if os.getenv(k)
    )
    ALLOWED_HOSTS.append("dehir-emlak.vercel.app")
INSTALLED_APPS = [
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "rest_framework",
    "estate",
]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "estate.views.no_cache",
    "estate.cloud.require_configuration",
]
ROOT_URLCONF = "estate.urls"
if VERCEL:
    MIDDLEWARE.remove("whitenoise.middleware.WhiteNoiseMiddleware")
WHITENOISE_ROOT = BASE_DIR / "dist"
WHITENOISE_MAX_AGE = 0
TIME_ZONE = "Europe/Istanbul"
LANGUAGE_CODE = "tr"
USE_TZ = True
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": os.getenv("PGDATABASE", "dehir"),
        "HOST": os.getenv("PGHOST", str(STATE)),
        "USER": os.getenv("PGUSER", ""),
        "PASSWORD": os.getenv("PGPASSWORD", ""),
        "PORT": os.getenv("PGPORT", ""),
    }
}
if DATABASE_URL:
    DATABASES["default"] = postgres(DATABASE_URL, VERCEL)
elif UNCONFIGURED:
    DATABASES["default"] = {"ENGINE": "django.db.backends.dummy"}
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework.authentication.SessionAuthentication"
    ],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAdminUser"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_THROTTLE_RATES": {"login": "10/minute"},
}
SESSION_COOKIE_AGE = 8 * 3600
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Strict"
CSRF_COOKIE_SAMESITE = "Strict"
SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = VERCEL or os.getenv("DEHIR_HTTPS") == "1"
if SESSION_COOKIE_SECURE:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SECURE_SSL_REDIRECT = True
    SECURE_HSTS_SECONDS = 3600
    SECURE_REDIRECT_EXEMPT = [r"^api/health$"]
SECURE_REFERRER_POLICY = "same-origin"
DATA_UPLOAD_MAX_NUMBER_FILES = 20
DATA_UPLOAD_MAX_MEMORY_SIZE = 2 * 1024 * 1024

AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
        "OPTIONS": {"min_length": 12},
    },
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {
        "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"
    },
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]
