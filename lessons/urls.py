from django.urls import path

from .views import learn_view


urlpatterns = [
    path('learn/', learn_view, name='learn'),
    path('lessons/', learn_view, name='lessons'),
]
