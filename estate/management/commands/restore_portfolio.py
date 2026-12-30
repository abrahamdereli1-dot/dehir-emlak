import gzip
from pathlib import Path

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from estate.models import Demand, Listing, PendingPhoto


class Command(BaseCommand):
    help = "Güvenilir bir portföy yedeğini yalnızca boş bir veritabanına yükler."

    def add_arguments(self, parser):
        parser.add_argument("snapshot", type=Path)

    @transaction.atomic
    def handle(self, snapshot, **options):
        if any(
            model.objects.exists()
            for model in (get_user_model(), Listing, Demand, PendingPhoto)
        ):
            raise CommandError(
                "Hedef veritabanı boş olmalıdır. Mevcut kayıtlar değiştirilmedi."
            )
        source = snapshot.resolve(strict=True)
        if not source.name.endswith(".jsonl.gz"):
            raise CommandError("Bir .jsonl.gz yedeği seçin.")
        with gzip.open(source, "rt", encoding="utf-8") as stream:
            if not stream.readline().strip():
                raise CommandError("Yedek boş.")
        call_command("loaddata", str(source), verbosity=0)
        Listing.expire()
        self.stdout.write(
            f"{Listing.objects.count()} ilan ve {Demand.objects.count()} talep geri yüklendi."
        )
