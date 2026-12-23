from django.urls import path

from .views import learn_view, shughni_lesson_1_view


urlpatterns = [
    path('learn/', learn_view, name='learn'),
    path('lessons/', learn_view, name='lessons'),
    path('lessons/shughni/1/', shughni_lesson_1_view, name='shughni_lesson_1'),
]
