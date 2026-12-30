import json
from datetime import timedelta
from io import BytesIO

from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase
from django.utils import timezone
from PIL import Image

from .models import STATUS, Listing, Photo


def upload(color="red"):
    data = BytesIO()
    meta = Image.Exif()
    meta[270] = "private metadata"
    Image.new("RGB", (80, 60), color).save(data, "JPEG", exif=meta)
    return SimpleUploadedFile("photo.jpg", data.getvalue(), content_type="image/jpeg")


class PrivacyTests(TestCase):
    def setUp(self):
        self.staff = User.objects.create_user("office", is_staff=True)
        self.client.force_login(self.staff)
        self.visitor = Client()
        self.admin = "/api/admin/listings"
        self.post = {
            "category": "Konut",
            "title": "Özel kayıt",
            "phone": "secret",
            "notes": "secret",
            "owner": "secret",
            "address": "secret",
            "latitude": 39,
            "longitude": 27,
            "features": {"Oda sayısı": "3+1", "owner": "secret"},
            "price": 123456,
            "area": 110,
            "description": "Geniş bahçeli",
            "neighborhood": "Bakır",
            "floor_price": 112233,
            "commission": 22222,
            "expires": str(timezone.localdate()),
        }

    def create(self, **extra):
        response = self.client.post(
            self.admin,
            {
                "payload": json.dumps({**self.post, **extra}),
                "photos": [upload(), upload("blue")],
            },
        )
        self.assertEqual(response.status_code, 201, response.content)
        return response.json()

    def update_listing(self, data, **extra):
        return self.client.put(
            f"{self.admin}/{data['id']}",
            {**data, **extra},
            content_type="application/json",
        )

    def test_seed_is_archived_and_staff_only(self):
        self.assertEqual(Listing.objects.filter(status="Arşiv").count(), 6)
        self.assertEqual(self.visitor.get("/api/listings").json(), [])
        for client in [self.visitor, Client()]:
            if client != self.visitor:
                client.force_login(User.objects.create_user("visitor"))
            for path in [self.admin, "/api/admin/demands"]:
                self.assertEqual(client.get(path).status_code, 403)
                self.assertEqual(client.post(path, {}).status_code, 403)

    def test_every_private_status_denies_photo_and_listing(self):
        item = self.create()
        self.assertEqual(item["status"], "Gizli")
        for status in STATUS:
            if status == "Yayında":
                continue
            item = self.update_listing(item, status=status).json()
            self.assertEqual(item["status"], status)
            self.assertEqual(self.visitor.get("/api/listings?featured=1").json(), [])
            for path in [
                f"/api/photos/{item['photos'][0]}",
                f"/api/listings/{item['id']}",
                f"/ilan/{item['id']}",
            ]:
                self.assertEqual(self.visitor.get(path).status_code, 404)
        self.assertEqual(
            self.client.get(f"/api/photos/{item['photos'][0]}").status_code, 200
        )

    def test_publish_reorder_and_revoke(self):
        original = self.create()
        response = self.update_listing(original, status="Yayında")
        self.assertEqual(response.status_code, 400)
        updated = self.update_listing(
            original,
            status="Yayında",
            order=original["photos"][::-1],
            publish=True,
            featured=True,
        ).json()
        photo = f"/api/photos/{updated['photos'][0]}"
        for path in [
            "/api/listings",
            "/api/listings?featured=1",
            f"/api/listings/{updated['id']}",
        ]:
            resp = self.visitor.get(path)
            self.assertNotIn(b"secret", resp.content)
            self.assertNotIn(b"112233", resp.content)
            self.assertNotIn(b"latitude", resp.content)
            self.assertIn("no-store", resp["Cache-Control"])
        self.assertEqual(
            self.visitor.get("/api/listings").json()[0]["photos"],
            original["photos"][::-1],
        )
        image = self.visitor.get(photo)
        self.assertEqual(image.status_code, 200)
        self.assertFalse(Image.open(BytesIO(image.content)).getexif())
        self.assertIn("no-store", image["Cache-Control"])
        self.assertEqual(self.update_listing(original, status="Arşiv").status_code, 409)
        self.assertEqual(self.update_listing(updated, status="Gizli").status_code, 200)
        self.assertEqual(self.visitor.get(photo).status_code, 404)
        self.assertEqual(self.visitor.get("/api/listings").json(), [])

    def test_expiry_even_without_scheduler(self):
        item = self.create(status="Yayında", publish=True)
        Listing.objects.filter(id=item["id"]).update(
            expires=timezone.localdate() - timedelta(days=1)
        )
        self.assertEqual(self.visitor.get("/api/listings").json(), [])
        self.assertEqual(
            self.visitor.get(f"/api/photos/{item['photos'][0]}").status_code, 404
        )
        self.assertEqual(
            self.client.get(f"{self.admin}/{item['id']}").json()["status"], "Gizli"
        )

    def test_history_validation_and_photo_ownership(self):
        item = self.create()
        other = self.create()
        self.assertEqual(
            self.update_listing(item, order=other["photos"]).status_code, 400
        )
        invalid = SimpleUploadedFile("fake.png", b"invalid")
        response = self.client.post(
            self.admin, {"payload": json.dumps(self.post), "photos": invalid}
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(Photo.objects.count(), 4)
        response = self.update_listing(
            item, price=888000, contact="Telefonda görüşüldü", order=[]
        )
        self.assertEqual(response.status_code, 200)
        self.assertIn("888.000", str(response.json()["events"]))
        self.assertIn("Telefonda görüşüldü", str(response.json()["events"]))
        self.assertEqual(Photo.objects.count(), 2)
        self.assertEqual(
            self.update_listing(
                response.json(), status="Yayında", publish=True
            ).status_code,
            400,
        )

    def test_login_logout_csrf(self):
        self.staff.set_password("test-pass")
        self.staff.save()
        visitor = Client(enforce_csrf_checks=True)
        path = "/api/session"
        data = {"username": "office", "password": "test-pass"}
        self.assertEqual(visitor.post(path, data).status_code, 403)
        csrf = visitor.get(path).json()["csrf"]
        result = visitor.post(path, data, HTTP_X_CSRFTOKEN=csrf).json()
        self.assertTrue(result["admin"])
        self.assertEqual(visitor.get(self.admin).status_code, 200)
        self.assertEqual(visitor.post(self.admin, self.post).status_code, 403)
        self.assertEqual(
            visitor.delete(path, HTTP_X_CSRFTOKEN=result["csrf"]).status_code, 200
        )
        self.assertEqual(visitor.get(self.admin).status_code, 403)

    def test_demands_are_private(self):
        result = self.client.post(
            "/api/admin/demands", {"name": "Test", "phone": "123", "budget": 700000}
        )
        self.assertEqual(result.status_code, 201)
        path = "/api/admin/demands/" + str(result.json()["id"])
        self.assertEqual(self.visitor.get(path).status_code, 403)
        self.assertEqual(self.client.delete(path).status_code, 204)

    def test_change_password(self):
        self.staff.set_password("old-test-password")
        self.staff.save()
        self.client.force_login(self.staff)
        path = "/api/admin/password"
        data = {
            "new_password1": "new-test-password-890",
            "new_password2": "new-test-password-890",
        }
        self.assertEqual(
            self.client.post(path, {**data, "old_password": "wrong"}).status_code, 400
        )
        self.assertEqual(
            self.client.post(
                path, {**data, "old_password": "old-test-password"}
            ).status_code,
            204,
        )
        self.assertEqual(self.client.get(self.admin).status_code, 200)
        self.staff.refresh_from_db()
        self.assertTrue(self.staff.check_password(data["new_password1"]))

    def test_staged_upload_is_private_until_attached(self):
        from .models import PendingPhoto

        path = "/api/admin/uploads"
        self.assertEqual(self.visitor.post(path, {"photo": upload()}).status_code, 403)
        response = self.client.post(path, {"photo": upload()})
        self.assertEqual(response.status_code, 201)
        key = response.json()["id"]
        self.assertEqual(self.visitor.get("/api/photos/" + key).status_code, 404)
        data = {**self.post, "order": [key]}
        second = Client()
        second.force_login(User.objects.create_user("other", is_staff=True))
        self.assertEqual(
            second.post(self.admin, data, content_type="application/json").status_code,
            400,
        )
        self.assertEqual(
            self.client.post(
                self.admin, {**data, "title": ""}, content_type="application/json"
            ).status_code,
            400,
        )
        self.assertTrue(PendingPhoto.objects.filter(pk=key).exists())
        saved = self.client.post(self.admin, data, content_type="application/json")
        self.assertEqual(saved.status_code, 201, saved.content)
        self.assertEqual(len(saved.json()["photos"]), 1)
        self.assertFalse(PendingPhoto.objects.filter(pk=key).exists())
        self.assertEqual(
            self.client.post(
                self.admin, data, content_type="application/json"
            ).status_code,
            400,
        )

    def test_health_and_missing_config(self):
        self.assertEqual(self.visitor.get("/api/health").json(), {"status": "ok"})
        with self.settings(UNCONFIGURED=True):
            self.assertEqual(self.visitor.get("/api/health").status_code, 503)
            self.assertFalse(self.visitor.get("/api/session").json()["configured"])
            self.assertEqual(self.client.get(self.admin).status_code, 403)

    def test_database_url_and_routes(self):
        from unittest.mock import patch

        from api.index import app

        from .cloud import postgres

        cfg = postgres(
            "postgres://user:pass%2Fword@host.example:5000/mydb?sslmode=disable", True
        )
        self.assertEqual(cfg["PASSWORD"], "pass/word")
        self.assertEqual(cfg["OPTIONS"]["sslmode"], "require")
        for path in ["/api", "/api/health"]:
            env = {
                "PATH_INFO": path,
                "QUERY_STRING": "__route=health",
                "HTTP_HOST": "testserver",
            }
            with patch("api.index.django_app") as django_app:
                app(env, None)
                self.assertEqual(
                    django_app.call_args.args[0]["PATH_INFO"], "/api/health"
                )

        with patch("api.index.django_app") as django_app:
            app({"PATH_INFO": "/api", "QUERY_STRING": "__detail=32"}, None)
            self.assertEqual(django_app.call_args.args[0]["PATH_INFO"], "/ilan/32")
