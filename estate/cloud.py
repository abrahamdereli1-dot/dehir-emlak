"""Hosted PostgreSQL configuration and a fail-closed state before provisioning."""

from urllib.parse import parse_qsl, unquote, urlsplit

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from django.http import JsonResponse


def postgres(url, require_tls):
    parts = urlsplit(url)
    if (
        parts.scheme not in ("postgres", "postgresql")
        or not parts.hostname
        or not parts.path.strip("/")
    ):
        raise ImproperlyConfigured("PostgreSQL bağlantı adresi geçersiz.")
    options = dict(parse_qsl(parts.query))
    if require_tls and options.get("sslmode") not in {
        "require",
        "verify-ca",
        "verify-full",
    }:
        options["sslmode"] = "require"
    options.setdefault("connect_timeout", 6)
    return {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": unquote(parts.path.lstrip("/")),
        "HOST": parts.hostname,
        "PORT": parts.port or 5432,
        "USER": unquote(parts.username or ""),
        "PASSWORD": unquote(parts.password or ""),
        "OPTIONS": options,
        "DISABLE_SERVER_SIDE_CURSORS": True,
        "CONN_MAX_AGE": 0,
    }


def require_configuration(get_response):
    def middleware(request):
        if not settings.UNCONFIGURED:
            return get_response(request)
        if request.path == "/api/session" and request.method == "GET":
            return JsonResponse({"admin": False, "configured": False})
        if request.path.startswith("/api/admin/"):
            return JsonResponse({"detail": "Yönetici girişi gerekli."}, status=403)
        if request.path.startswith(("/api/photos/", "/api/listings/")):
            return JsonResponse({"detail": "İlan bulunamadı."}, status=404)
        return JsonResponse(
            {"detail": "Proje veritabanı henüz bağlı değil."}, status=503
        )

    return middleware
