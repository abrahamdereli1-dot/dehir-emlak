from django.conf import settings
from django.db import migrations


def import_listings(apps, schema_editor):
    if settings.SKIP_ARCHIVE:
        return
    Listing = apps.get_model("estate", "Listing")
    for title, category, price, neighborhood, area in [
        (
            "Bakır Mahallesi’nde kaçırılmayacak fırsat",
            "Konut",
            5100000,
            "Bakır Mahallesi",
            None,
        ),
        ("Müstakil tadında konut ve depolu", "Konut", 5500000, "", None),
        ("Satılık konut fırsatı", "Konut", None, "", None),
        ("Şehir merkezinde 420 m² depo", "İş Yeri", 4750000, "Merkez", 420),
        ("30 yaşında tirilya bahçesi", "Zeytinlik", None, "", None),
        ("Bakımlı satılık zeytinlik", "Zeytinlik", 1350000, "", None),
    ]:
        Listing.objects.create(
            title=title,
            category=category,
            price=price,
            neighborhood=neighborhood,
            area=area,
            status="Arşiv",
            notes="Eski vitrinden aktarıldı. Fiyat, güncellik ve yayın yetkisini kontrol edin.",
        )


class Migration(migrations.Migration):
    dependencies = [("estate", "0001_initial")]
    operations = [migrations.RunPython(import_listings)]
