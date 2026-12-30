import gzip
from pathlib import Path
from tempfile import NamedTemporaryFile

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand
from django.db import connection, transaction
from django.utils import timezone

from estate.models import Listing


class Command(BaseCommand):
    help = (
        "Portföy, fotoğraf, talep ve kullanıcıları tutarlı bir günlük yedeğe kaydeder."
    )

    def handle(self, **options):
        Listing.expire()
        directory = settings.STATE / "backups"
        directory.mkdir(mode=0o700, parents=True, exist_ok=True)
        destination = directory / f"dehir-{timezone.localdate()}.jsonl.gz"
        with NamedTemporaryFile(dir=directory, delete=False) as tmp:
            path = Path(tmp.name)
        try:
            with transaction.atomic(), connection.cursor() as cursor:
                cursor.execute(
                    "SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY"
                )
                with gzip.open(path, "wt", encoding="utf8") as out:
                    call_command(
                        "dumpdata",
                        "auth.user",
                        "estate",
                        exclude=["estate.pendingphoto"],
                        format="jsonl",
                        stdout=out,
                    )
            path.replace(destination)
        finally:
            path.unlink(missing_ok=True)
        self.stdout.write(str(destination))
