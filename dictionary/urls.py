from django.urls import path

from . import views


urlpatterns = [
    path('submissions/', views.dictionary_submissions, name='dictionary_submissions'),
    path('entries/<str:course_iso>/', views.dictionary_entries, name='dictionary_entries'),
    path(
        'submissions/author-visibility/',
        views.dictionary_author_visibility,
        name='dictionary_author_visibility',
    ),
    path(
        'submissions/<int:submission_id>/',
        views.dictionary_submission_update,
        name='dictionary_submission_update',
    ),
    path(
        'submissions/<int:submission_id>/vote/',
        views.dictionary_submission_vote,
        name='dictionary_submission_vote',
    ),
]
