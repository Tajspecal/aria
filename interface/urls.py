from django.contrib.auth.views import LogoutView
from django.urls import path

from . import views


urlpatterns = [
    path('', views.welcome, name='welcome'),
    path('login/', views.login_view, name='login'),
    path('register/', views.register_view, name='register'),
    path('forgot/', views.forgot_view, name='forgot'),
    path('logout/', LogoutView.as_view(), name='logout'),
    path('learn/', views.learn_view, name='learn'),
    path('app/', views.app_view, name='app'),
    path(
        'app/dictionary/review/',
        views.app_view,
        {'dictionary_screen': 'review'},
        name='dictionary_review',
    ),
    path('app/dictionary/submissions/', views.dictionary_submissions, name='dictionary_submissions'),
    path(
        'app/dictionary/entries/<str:course_iso>/',
        views.dictionary_entries,
        name='dictionary_entries',
    ),
    path(
        'app/dictionary/submissions/author-visibility/',
        views.dictionary_author_visibility,
        name='dictionary_author_visibility',
    ),
    path(
        'app/dictionary/submissions/<int:submission_id>/',
        views.dictionary_submission_update,
        name='dictionary_submission_update',
    ),
    path(
        'app/dictionary/submissions/<int:submission_id>/vote/',
        views.dictionary_submission_vote,
        name='dictionary_submission_vote',
    ),
    path('profile/update/', views.profile_update_view, name='profile_update'),
    path('profile/password/', views.password_change_view, name='password_change'),
    path('profile/export/', views.profile_export_view, name='profile_export'),
    path('profile/follow/', views.profile_follow_toggle, name='profile_follow'),
    path('profile/block/', views.profile_block_toggle, name='profile_block'),
    path('profile/report/', views.profile_report_create, name='profile_report'),
    path('presence/ping/', views.presence_ping, name='presence_ping'),
]
