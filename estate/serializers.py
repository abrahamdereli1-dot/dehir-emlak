from datetime import timedelta
from io import BytesIO
from uuid import UUID

from django.utils import timezone
from PIL import Image, ImageOps
from rest_framework import serializers

from .models import Demand, Event, Listing, PendingPhoto, Photo

FEATURES = {
    "Konut": ["Oda sayısı", "Bina yaşı", "Kat", "Isıtma", "Balkon"],
    "Zeytinlik": ["Ağaç sayısı", "Cins", "Ağaç yaşı", "Yıllık verim", "Sulama"],
    "Tarla": ["Su", "Elektrik", "Yol", "Toprak yapısı", "Ekim durumu"],
    "Arsa": ["Emsal", "Kat izni", "Cephe"],
    "İş Yeri": ["Tavan yüksekliği", "Araç girişi", "Kullanım amacı"],
}


def process_photo(file):
    if file.size > 12 * 1024**2:
        raise serializers.ValidationError(
            "Dosya başına en fazla 12 MB yükleyebilirsiniz."
        )
    try:
        with Image.open(file, formats=["JPEG", "PNG", "WEBP"]) as source:
            if source.width * source.height > 32_000_000:
                raise ValueError
            source.thumbnail((1920, 1920))
            image = ImageOps.exif_transpose(source).convert("RGB")
            output = BytesIO()
            image.save(output, "WEBP", quality=84, exif=b"", icc_profile=b"", xmp=b"")
            return output.getvalue()
    except (Image.DecompressionBombError, OSError, ValueError, SyntaxError):
        raise serializers.ValidationError(
            "Geçersiz fotoğraf. JPG, PNG veya WebP seçin (en çok 32 MP)."
        )


class PublicListing(serializers.ModelSerializer):
    photos = serializers.PrimaryKeyRelatedField(many=True, read_only=True)

    class Meta:
        model = Listing
        fields = (
            "id",
            "title",
            "description",
            "category",
            "deal",
            "price",
            "area",
            "city",
            "district",
            "neighborhood",
            "deed",
            "zoning",
            "features",
            "featured",
            "photos",
        )


class History(serializers.ModelSerializer):
    class Meta:
        model = Event
        fields = ("created", "text")


class AdminListing(PublicListing):
    events = History(many=True, read_only=True)
    features = serializers.DictField(
        child=serializers.CharField(max_length=150, allow_blank=True), required=False
    )
    latitude = serializers.FloatField(
        min_value=-90, max_value=90, allow_null=True, required=False
    )
    longitude = serializers.FloatField(
        min_value=-180, max_value=180, allow_null=True, required=False
    )

    class Meta(PublicListing.Meta):
        fields = PublicListing.Meta.fields + (
            "status",
            "expires",
            "address",
            "block",
            "parcel",
            "latitude",
            "longitude",
            "owner",
            "phone",
            "notes",
            "floor_price",
            "commission",
            "reminder",
            "created",
            "updated",
            "events",
        )
        extra_kwargs = {"area": {"min_value": 0}}

    def validate(self, attrs):
        def value(key):
            return attrs.get(key, getattr(self.instance, key, None))

        if (value("latitude") is None) != (value("longitude") is None):
            raise serializers.ValidationError("Enlem ve boylamı birlikte girin.")
        attrs["features"] = {
            key: v
            for key, v in (value("features") or {}).items()
            if key in FEATURES[value("category")] and v
        }
        if value("status") == "Yayında":
            if not value("expires") or value("expires") < timezone.localdate():
                raise serializers.ValidationError(
                    "Geçerli bir yetki bitiş tarihi girin."
                )
            if not all(
                value(k) for k in ["description", "price", "area", "neighborhood"]
            ):
                raise serializers.ValidationError(
                    "Yayın için açıklama, mahalle, fiyat ve alan gereklidir."
                )
            if not self.context["photo_count"]:
                raise serializers.ValidationError(
                    "Yayın için en az bir fotoğraf ekleyin."
                )
            if self.context.get("publish") is not True:
                raise serializers.ValidationError("Yayını ön izlemede onaylayın.")
        else:
            attrs["featured"] = False
        return attrs


class DemandSerializer(serializers.ModelSerializer):
    class Meta:
        model = Demand
        fields = "__all__"


def pending_since():
    return timezone.now() - timedelta(hours=1)


def photo_order(listing, order, uploads, user):
    existing = {str(p.id): p for p in listing.photos.defer("data")} if listing else {}
    if order is None:
        order = list(existing) + [f"new-{i}" for i in range(len(uploads))]
    if (
        not isinstance(order, list)
        or len(order) > 20
        or not all(isinstance(k, str) for k in order)
        or len(set(order)) != len(order)
        or len(uploads) > 20
    ):
        raise serializers.ValidationError(
            "Fotoğraf sırası geçersiz. En fazla 20 fotoğraf ekleyin."
        )
    new_keys = {f"new-{i}" for i in range(len(uploads))}
    if not new_keys.issubset(order):
        raise serializers.ValidationError("Yükleme sırası geçersiz.")
    staged = set(order) - set(existing) - new_keys
    photos = dict(existing)
    if staged:
        try:
            ids = [UUID(k) for k in staged]
        except ValueError:
            raise serializers.ValidationError("Fotoğraf bağlantısı geçersiz.")
        pending = PendingPhoto.objects.select_for_update().filter(
            pk__in=ids, user=user, created__gte=pending_since()
        )
        photos.update({str(p.id): Photo(data=p.data) for p in pending})
        if not staged.issubset(photos):
            raise serializers.ValidationError(
                "Fotoğraf yüklemesi geçersiz veya süresi doldu. Tekrar deneyin."
            )
        # Called inside the listing transaction, so validation errors roll this back.
        pending.delete()
    for i, upload in enumerate(uploads):
        photos[f"new-{i}"] = Photo(data=process_photo(upload))
    return [photos[k] for k in order]
