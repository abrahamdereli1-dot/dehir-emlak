import json

from django.conf import settings
from django.contrib.auth import authenticate, login, logout, update_session_auth_hash
from django.contrib.auth.forms import PasswordChangeForm
from django.db import DatabaseError, transaction
from django.db.models import Prefetch
from django.http import FileResponse, HttpResponse
from django.middleware.csrf import get_token
from django.shortcuts import get_object_or_404
from django.utils.cache import add_never_cache_headers
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.generics import ListCreateAPIView, RetrieveUpdateDestroyAPIView
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView

from .models import Demand, Listing, PendingPhoto, Photo
from .serializers import (
    FEATURES,
    AdminListing,
    DemandSerializer,
    PublicListing,
    pending_since,
    photo_order,
    process_photo,
)


def no_cache(get_response):
    def middleware(request):
        response = get_response(request)
        add_never_cache_headers(response)
        if request.path.startswith(("/api/", "/admin")):
            response["X-Robots-Tag"] = "noindex, nofollow"
        return response

    return middleware


def app(request, pk=None):
    if pk is not None and not Listing.visible().filter(pk=pk).exists():
        return HttpResponse(
            '<!doctype html><html lang="tr"><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width, initial-scale=1">'
            "<title>İlan bulunamadı | Dehir Emlak</title>"
            '<body style="padding:12vw;background:#f5f2eb;color:#183127;font-family:Georgia">'
            "<p>DEHİR EMLAK</p><h1>İlan bulunamadı.</h1>"
            '<a style="color:inherit" href="/ilanlar">Güncel ilanları inceleyin →</a></body></html>',
            status=404,
        )
    if settings.VERCEL:
        return HttpResponse(
            (settings.BASE_DIR / "estate/spa.html").read_bytes(),
            content_type="text/html; charset=utf-8",
        )
    return FileResponse(
        (settings.BASE_DIR / "dist/index.html").open("rb"), content_type="text/html"
    )


class LoginRate(AnonRateThrottle):
    scope = "login"


@method_decorator(csrf_protect, name="dispatch")
class Session(APIView):
    permission_classes = [AllowAny]

    def get_throttles(self):
        return [LoginRate()] if self.request.method == "POST" else []

    def get(self, request):
        return Response({"admin": request.user.is_staff, "csrf": get_token(request)})

    def post(self, request):
        if not isinstance(request.data, dict) or not all(
            isinstance(request.data.get(k), str) for k in ("username", "password")
        ):
            return Response({"detail": "Kullanıcı adı ve parolayı girin."}, status=400)
        user = authenticate(
            request,
            username=request.data.get("username"),
            password=request.data.get("password"),
        )
        if not user or not user.is_staff:
            return Response(
                {"detail": "Kullanıcı adı veya parola geçersiz."}, status=403
            )
        login(request, user)
        return self.get(request)

    def delete(self, request):
        logout(request)
        return self.get(request)


class Password(APIView):
    def post(self, request):
        form = PasswordChangeForm(request.user, request.data)
        if not form.is_valid():
            return Response(form.errors, status=400)
        user = form.save()
        update_session_auth_hash(request, user)
        return Response(status=204)


@api_view(["GET"])
@permission_classes([AllowAny])
def health(request):
    try:
        Listing.objects.exists()
        PendingPhoto.objects.exists()
    except DatabaseError:
        return Response({"status": "unavailable"}, status=503)
    return Response({"status": "ok"})


class Upload(APIView):
    def post(self, request):
        files = request.FILES.getlist("photo")
        if len(files) != 1 or files[0].size > 4_000_000:
            raise serializers.ValidationError(
                "Tek bir fotoğraf yükleyin (en çok 4 MB)."
            )
        PendingPhoto.objects.filter(created__lt=pending_since()).delete()
        pending = PendingPhoto.objects.create(
            user=request.user, data=process_photo(files[0])
        )
        return Response({"id": str(pending.id)}, status=201)


def with_photos(query):
    return query.prefetch_related(
        Prefetch("photos", queryset=Photo.objects.defer("data"))
    )


@api_view(["GET"])
@permission_classes([AllowAny])
def public(request, pk=None):
    query = with_photos(Listing.visible())
    if pk is not None:
        return Response(PublicListing(get_object_or_404(query, pk=pk)).data)
    if request.query_params.get("featured") == "1":
        query = query.order_by("-featured", "-updated", "-id")[:6]
    return Response(PublicListing(query, many=True).data)


@api_view(["GET"])
@permission_classes([AllowAny])
def photo(request, pk):
    query = Photo.objects.all()
    if not request.user.is_staff:
        query = query.filter(listing__in=Listing.visible())
    return HttpResponse(
        bytes(get_object_or_404(query, pk=pk).data), content_type="image/webp"
    )


def admin_query():
    return with_photos(Listing.objects.all()).prefetch_related("events")


class Portfolio(APIView):
    def get(self, request, pk=None):
        Listing.expire()
        if pk is not None:
            return Response(AdminListing(get_object_or_404(admin_query(), pk=pk)).data)
        return Response(
            {
                "listings": AdminListing(admin_query(), many=True).data,
                "features": FEATURES,
            }
        )

    def post(self, request, pk=None):
        if pk is not None:
            return Response(status=405)
        return self.save(request, None)

    def put(self, request, pk=None):
        if pk is None:
            return Response(status=405)
        return self.save(request, pk)

    @transaction.atomic
    def save(self, request, pk):
        item = (
            get_object_or_404(Listing.objects.select_for_update(), pk=pk)
            if pk is not None
            else None
        )
        data = request.data
        if (request.content_type or "").startswith("multipart/"):
            try:
                data = json.loads(request.data.get("payload", ""))
            except ValueError:
                raise serializers.ValidationError("Form okunamadı.")
        if not isinstance(data, dict):
            raise serializers.ValidationError("Form geçersiz.")
        if item and data.get("updated") != AdminListing(item).data["updated"]:
            return Response(
                {"detail": "Kayıt değişti. Sayfayı yenileyip tekrar deneyin."},
                status=409,
            )
        photos = photo_order(
            item, data.get("order"), request.FILES.getlist("photos"), request.user
        )
        serializer = AdminListing(
            item,
            data=data,
            context={"photo_count": len(photos), "publish": data.get("publish")},
        )
        serializer.is_valid(raise_exception=True)
        before = (item.price, item.status) if item else (None, None)
        item = serializer.save()
        item.photos.exclude(pk__in=[p.pk for p in photos]).delete()
        for i, p in enumerate(photos):
            if p._state.adding:
                p.listing, p.position = item, i
                p.save()
            elif p.position != i:
                p.position = i
                p.save(update_fields=["position"])
        if item.price != before[0]:
            price = (
                f"{item.price:,} TL".replace(",", ".") if item.price else "Belirtilmedi"
            )
            item.events.create(text=f"Fiyat · {price}")
        if item.status != before[1]:
            item.events.create(text=f"Durum · {item.status}")
        note = data.get("contact", "")
        if isinstance(note, str) and note.strip():
            item.events.create(text=note.strip())
        return Response(
            AdminListing(admin_query().get(pk=item.pk)).data, status=200 if pk else 201
        )


class Demands(ListCreateAPIView):
    queryset = Demand.objects.all()
    serializer_class = DemandSerializer


class DemandDetail(RetrieveUpdateDestroyAPIView):
    queryset = Demand.objects.all()
    serializer_class = DemandSerializer
