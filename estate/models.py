from uuid import uuid4

from django.db import models
from django.utils import timezone

CATEGORIES = ["Konut", "Zeytinlik", "Tarla", "Arsa", "İş Yeri"]
STATUS = [
    "Gizli",
    "Taslak",
    "Yayında",
    "Kapora alındı",
    "Satıldı",
    "Kiralandı",
    "Arşiv",
]
DEALS = ["Satılık", "Kiralık"]


def choices(items):
    return [(item, item) for item in items]


def money():
    return models.PositiveBigIntegerField(null=True, blank=True)


class Listing(models.Model):
    title = models.CharField(max_length=180)
    description = models.TextField(blank=True)
    category = models.CharField(max_length=20, choices=choices(CATEGORIES))
    deal = models.CharField(max_length=10, choices=choices(DEALS), default="Satılık")
    price = money()
    area = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    city = models.CharField(max_length=80, default="Manisa")
    district = models.CharField(max_length=80, default="Kırkağaç")
    neighborhood = models.CharField(max_length=120, blank=True)
    deed = models.CharField(max_length=100, blank=True)
    zoning = models.CharField(max_length=100, blank=True)
    features = models.JSONField(default=dict, blank=True)
    featured = models.BooleanField(default=False)
    status = models.CharField(max_length=20, choices=choices(STATUS), default="Gizli")
    expires = models.DateField(null=True, blank=True)
    block = models.CharField(max_length=30, blank=True)
    parcel = models.CharField(max_length=30, blank=True)
    address = models.TextField(blank=True)
    latitude = models.FloatField(blank=True, null=True)
    longitude = models.FloatField(blank=True, null=True)
    owner = models.CharField(max_length=120, blank=True)
    phone = models.CharField(max_length=40, blank=True)
    floor_price = money()
    commission = money()
    notes = models.TextField(blank=True)
    reminder = models.DateField(null=True, blank=True)
    created = models.DateTimeField(auto_now_add=True)
    updated = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated", "-id"]

    @classmethod
    def visible(cls):
        return cls.objects.filter(status="Yayında", expires__gte=timezone.localdate())

    @classmethod
    def expire(cls):
        cls.objects.filter(status="Yayında", expires__lt=timezone.localdate()).update(
            status="Gizli", featured=False
        )


class Photo(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid4, editable=False)
    listing = models.ForeignKey(
        Listing, on_delete=models.CASCADE, related_name="photos"
    )
    position = models.PositiveSmallIntegerField(default=0)
    data = models.BinaryField()

    class Meta:
        ordering = ["position", "id"]


class Event(models.Model):
    listing = models.ForeignKey(
        Listing, on_delete=models.CASCADE, related_name="events"
    )
    created = models.DateTimeField(auto_now_add=True)
    text = models.TextField()

    class Meta:
        ordering = ["-created"]


class Demand(models.Model):
    name = models.CharField(max_length=120)
    phone = models.CharField(max_length=40)
    category = models.CharField(max_length=20, choices=choices(CATEGORIES), blank=True)
    deal = models.CharField(max_length=10, choices=choices(DEALS), default="Satılık")
    district = models.CharField(max_length=80, blank=True)
    budget = money()
    min_area = models.PositiveIntegerField(null=True, blank=True)
    notes = models.TextField(blank=True)
    reminder = models.DateField(null=True, blank=True)

    class Meta:
        ordering = ["-id"]


class PendingPhoto(models.Model):
    """A compressed upload only its creator can attach during a save."""

    id = models.UUIDField(primary_key=True, default=uuid4, editable=False)
    user = models.ForeignKey("auth.User", on_delete=models.CASCADE)
    created = models.DateTimeField(auto_now_add=True, db_index=True)
    data = models.BinaryField()
