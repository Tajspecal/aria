from django.contrib.auth.views import LogoutView
from django.urls import path

from dictionary import views as dictionary_views
from games import views as games_views
from lessons import views as lessons_views
from users import views as users_views

from . import views


urlpatterns = [
    path('', users_views.welcome, name='welcome'),
    path('login/', users_views.login_view, name='login'),
    path('register/', users_views.register_view, name='register'),
    path('forgot/', users_views.forgot_view, name='forgot'),
    path('logout/', LogoutView.as_view(), name='logout'),
    path('learn/', lessons_views.learn_view, name='learn'),
    path('app/', views.app_view, name='app'),
    path('lessons/', lessons_views.learn_view, name='lessons'),
    path('games/', games_views.games_view, name='games'),
    path(
        'app/dictionary/review/',
        views.app_view,
        {'dictionary_screen': 'review'},
        name='dictionary_review',
    ),
    path('app/dictionary/submissions/', dictionary_views.dictionary_submissions, name='dictionary_submissions'),
    path(
        'app/dictionary/entries/<str:course_iso>/',
        dictionary_views.dictionary_entries,
        name='dictionary_entries',
    ),
    path(
        'app/dictionary/submissions/author-visibility/',
        dictionary_views.dictionary_author_visibility,
        name='dictionary_author_visibility',
    ),
    path(
        'app/dictionary/submissions/<int:submission_id>/',
        dictionary_views.dictionary_submission_update,
        name='dictionary_submission_update',
    ),
    path(
        'app/dictionary/submissions/<int:submission_id>/vote/',
        dictionary_views.dictionary_submission_vote,
        name='dictionary_submission_vote',
    ),
    path('profile/update/', users_views.profile_update_view, name='profile_update'),
    path('profile/password/', users_views.password_change_view, name='password_change'),
    path('profile/export/', users_views.profile_export_view, name='profile_export'),
    path('profile/follow/', users_views.profile_follow_toggle, name='profile_follow'),
    path('profile/block/', users_views.profile_block_toggle, name='profile_block'),
    path('profile/report/', users_views.profile_report_create, name='profile_report'),
    path('presence/ping/', users_views.presence_ping, name='presence_ping'),
]
