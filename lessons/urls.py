from django.urls import path
from django.views.generic import RedirectView

from .views import (
    learn_view,
    shughni_lesson_1_view,
    shughni_lesson_2_view,
    shughni_lesson_3_view,
    shughni_lesson_4_view,
    shughni_lesson_5_view,
    shughni_lesson_6_view,
    shughni_lesson_7_view,
    shughni_lesson_8_view,
    shughni_lesson_9_view,
    shughni_lesson_10_view,
    shughni_lesson_11_view,
    shughni_lesson_12_view,
)


urlpatterns = [
    path('learn/', learn_view, name='learn'),
    path('lessons/', RedirectView.as_view(url='/app/?tab=lessons'), name='lessons'),
    path('lessons/shughni/1/', shughni_lesson_1_view, name='shughni_lesson_1'),
    path('lessons/shughni/2/', shughni_lesson_2_view, name='shughni_lesson_2'),
    path('lessons/shughni/3/', shughni_lesson_3_view, name='shughni_lesson_3'),
    path('lessons/shughni/4/', shughni_lesson_4_view, name='shughni_lesson_4'),
    path('lessons/shughni/5/', shughni_lesson_5_view, name='shughni_lesson_5'),
    path('lessons/shughni/6/', shughni_lesson_6_view, name='shughni_lesson_6'),
    path('lessons/shughni/7/', shughni_lesson_7_view, name='shughni_lesson_7'),
    path('lessons/shughni/8/', shughni_lesson_8_view, name='shughni_lesson_8'),
    path('lessons/shughni/9/', shughni_lesson_9_view, name='shughni_lesson_9'),
    path('lessons/shughni/10/', shughni_lesson_10_view, name='shughni_lesson_10'),
    path('lessons/shughni/11/', shughni_lesson_11_view, name='shughni_lesson_11'),
    path('lessons/shughni/12/', shughni_lesson_12_view, name='shughni_lesson_12'),
]
