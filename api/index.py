"""Single Vercel WSGI entry point. Static files remain on the Vite CDN."""

from urllib.parse import parse_qs

from estate.wsgi import application


def app(environ, start_response):
    # Some Vercel runtimes pass the rewritten destination instead of the public path.
    if environ.get("PATH_INFO", "").rstrip("/") in {
        "",
        "/api",
        "/api/index",
        "/api/index.py",
    }:
        route = parse_qs(environ.get("QUERY_STRING", "")).get("__route", [""])[0]
        environ["PATH_INFO"] = "/api/" + route.lstrip("/")
    return application(environ, start_response)
