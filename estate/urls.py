from django.urls import path, re_path

from . import views

urlpatterns = [
    path("api/health", views.health),
    path("api/admin/uploads", views.Upload.as_view()),
    path("api/admin/password", views.Password.as_view()),
    path("api/session", views.Session.as_view()),
    path("api/listings", views.public),
    path("api/listings/<int:pk>", views.public),
    path("api/photos/<uuid:pk>", views.photo),
    path("api/admin/listings", views.Portfolio.as_view()),
    path("api/admin/listings/<int:pk>", views.Portfolio.as_view()),
    path("api/admin/demands", views.Demands.as_view()),
    path("api/admin/demands/<int:pk>", views.DemandDetail.as_view()),
    re_path(r"^(?:admin/?|ilanlar/?)?$", views.app),
    path("ilan/<int:pk>", views.app),
]
