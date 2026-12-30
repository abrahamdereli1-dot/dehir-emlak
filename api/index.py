"""Single Vercel WSGI entry point. Static files remain on the Vite CDN."""

from urllib.parse import parse_qs

from estate.wsgi import application as django_app


def app(environ, start_response):
    # Some Vercel runtimes pass the rewritten destination instead of the public path.
    if environ.get("PATH_INFO", "").rstrip("/") in {
        "",
        "/api",
        "/api/index",
        "/api/index.py",
    }:
        query = parse_qs(environ.get("QUERY_STRING", ""))
        detail = query.get("__detail", [""])[0]
        if detail.isdecimal() and len(detail) <= 18:
            environ["PATH_INFO"] = "/ilan/" + detail
        else:
            environ["PATH_INFO"] = "/api/" + query.get("__route", [""])[0].lstrip("/")
    return django_app(environ, start_response)
